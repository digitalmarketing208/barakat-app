// Barakat Spin (دولاب البركات): free, server-authoritative prize wheel for Barakat Rewards members.
// The phone never decides, stores or caches a prize: it asks the Rewards Worker (POST /me/spin, one idem_key per
// attempt, reused on retry) and animates the wheel onto the segment the server returns.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Animated, { Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootParams } from '../types';
import { colors, font, radius, shadow } from '../theme';
import { useI18n, useIsOffline } from '../i18n';
import { Skeleton, T } from '../ui';
import { ScreenHeader, tintRed } from '../account/kit';
import { callHotline } from '../links';
import { fmtDate } from '../rewards/strings';
import { SpinAttempt, SpinError, SpinErrorCode, SpinResult, SpinStatus, isRetryable, segmentIndexFor } from './api';
import { SPIN_API, copyText, readAcceptedTerms, useSpinApi, writeAcceptedTerms } from './client';
import { Confetti } from './Confetti';
import { PrizeSheet, SheetButton, prizeIcon, prizeTitle } from './PrizeSheet';
import { GOLD, GOLD_LIGHT } from './palette';
import { errorText, fmt, spinStrings } from './strings';
import { Wheel, WheelHandle } from './Wheel';
import { cosmeticJitter, formatCountdown, msUntil } from './wheel';
import { isOffline } from '../net/status';
import { hasBranches } from '../branches';

type Phase = 'loading' | 'signin' | 'notmember' | 'off' | 'offline' | 'error' | 'ready';
type Nav = NativeStackNavigationProp<RootParams>;
type Loaded = { phase: Phase; status?: SpinStatus; accepted?: string };

export interface SpinScreenProps {
  apiBase?: string;
  /** Applies a won discount code to the cart (prize carries min_order_sar). Default: copy the code and open the Cart. */
  onApplyCode?: (code: string, prize: SpinResult | null) => void;
}

const MIN_SPIN_MS = 1100;
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const codeOf = (e: unknown): SpinErrorCode => (e instanceof SpinError ? e.code : 'server');

/** Ticks once a second while `active`. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const first = setTimeout(() => setNow(Date.now()), 0);
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => { clearTimeout(first); clearInterval(id); };
  }, [active]);
  return now;
}

const APressable = Animated.createAnimatedComponent(Pressable);

function SpinButton({ label, hint, onPress, disabled, busy, glow }: { label: string; hint: string; onPress: () => void; disabled: boolean; busy: boolean; glow: boolean }) {
  const reduce = useReducedMotion();
  const pulse = useSharedValue(0);
  const press = useSharedValue(1);
  useEffect(() => {
    if (!glow || reduce) { cancelAnimation(pulse); pulse.set(0); return; }
    pulse.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, true));
    return () => cancelAnimation(pulse);
  }, [glow, reduce, pulse]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: press.value * (1 + pulse.value * 0.035) }] }));
  const halo = useAnimatedStyle(() => ({ opacity: 0.25 + pulse.value * 0.45, transform: [{ scale: 1 + pulse.value * 0.08 }] }));
  const off = disabled || busy;
  return (
    <View style={s.spinWrap}>
      {glow ? <Animated.View pointerEvents="none" style={[s.halo, halo]} /> : null}
      <APressable
        accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} accessibilityState={{ disabled: off, busy }}
        disabled={off} onPress={onPress}
        onPressIn={() => press.set(withTiming(0.95, { duration: 90 }))}
        onPressOut={() => press.set(withTiming(1, { duration: 140 }))}
        style={[s.spinBtn, off && { opacity: busy ? 0.9 : 0.5 }, st]}>
        {busy ? <ActivityIndicator color={colors.card} /> : <Ionicons name="sync" size={22} color={colors.card} />}
        <Text style={s.spinText}>{label}</Text>
      </APressable>
    </View>
  );
}

function StateCard({ icon, title, body, children }: { icon: keyof typeof Ionicons.glyphMap; title: string; body?: string; children?: React.ReactNode }) {
  return (
    <View style={[s.card, shadow, { alignItems: 'center' }]}>
      <View style={s.stateIcon}><Ionicons name={icon} size={30} color={colors.red} /></View>
      <T style={s.stateTitle} accessibilityRole="header">{title}</T>
      {body ? <T style={s.center}>{body}</T> : null}
      {children ? <View style={{ alignSelf: 'stretch', gap: 10, marginTop: 4 }}>{children}</View> : null}
    </View>
  );
}

export default function SpinScreen({ apiBase = SPIN_API, onApplyCode }: SpinScreenProps) {
  const { lang, row, rtl } = useI18n();
  const t = spinStrings[lang];
  const nav = useNavigation<Nav>();
  const offline = useIsOffline();
  const { width } = useWindowDimensions();
  const size = Math.round(Math.max(240, Math.min(360, width - 72)));
  const api = useSpinApi(apiBase);
  const wheel = useRef<WheelHandle>(null);

  const [phase, setPhase] = useState<Phase>(apiBase ? 'loading' : 'off');
  const [status, setStatus] = useState<SpinStatus | null>(null);
  const [history, setHistory] = useState<SpinResult[]>([]);
  const [accepted, setAccepted] = useState<string>('');
  const [termsChecked, setTermsChecked] = useState(false);
  const [spinning, setSpinning] = useState(false);
  const [err, setErr] = useState<SpinErrorCode | null>(null);
  /** the last attempt failed in a way that the same idem_key can finish */
  const [retryable, setRetryable] = useState(false);
  const [prize, setPrize] = useState<SpinResult | null>(null);
  const [burst, setBurst] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const attempt = useRef<SpinAttempt | null>(null);
  const busy = useRef(false);

  // Fetch first, then apply: the state updates always run in a promise callback, never inside an effect body.
  const fetchState = useCallback(async (): Promise<Loaded> => {
    try {
      const [st, acc] = await Promise.all([api.status(), readAcceptedTerms()]);
      const p: Phase = !st.enabled || st.reason === 'spin_off' || st.segments.length < 2 ? 'off' : st.reason === 'not_member' ? 'notmember' : 'ready';
      return { phase: p, status: st, accepted: acc };
    } catch (e) {
      const c = codeOf(e);
      return { phase: c === 'unauthorized' ? 'signin' : c === 'not_member' ? 'notmember' : c === 'unsupported' || c === 'config' || c === 'spin_off' ? 'off' : c === 'network' ? 'offline' : 'error' };
    }
  }, [api]);

  const load = useCallback((): Promise<void> => {
    if (!apiBase) return Promise.resolve();
    return fetchState().then((r) => {
      setPhase(r.phase);
      if (r.status) { setStatus(r.status); setAccepted(r.accepted || ''); setErr(null); }
      if (r.phase === 'ready') api.history().then(setHistory).catch(() => {});
    });
  }, [api, apiBase, fetchState]);

  useEffect(() => { void load(); }, [load]);

  // Countdown, then a quiet refresh when the next spin opens.
  const waiting = phase === 'ready' && !!status && !status.can_spin && !!status.next_at;
  const now = useNow(waiting);
  const left = status ? msUntil(status.next_at, now) : 0;
  const reloadedFor = useRef<string | null>(null);
  useEffect(() => {
    if (waiting && left === 0 && status?.next_at && reloadedFor.current !== status.next_at) {
      reloadedFor.current = status.next_at;
      void load();
    }
  }, [waiting, left, status?.next_at, load]);

  // Retry after reconnecting when the first load failed offline.
  useEffect(() => { if (!offline && phase === 'offline') void load(); }, [offline, phase, load]);

  const termsVersion = status?.terms_version || '1';
  const termsOk = accepted === termsVersion;

  const acceptTerms = useCallback(async () => {
    await writeAcceptedTerms(termsVersion);
    setAccepted(termsVersion);
    setErr(null);
    Haptics.selectionAsync().catch(() => {});
  }, [termsVersion]);

  const doSpin = useCallback(async (acceptedNow = false) => {
    if (busy.current || !status || !status.can_spin) return;
    // No connection: the button is disabled, but guard here too so a stale tap never starts the wheel.
    if (isOffline()) return;
    if (!termsOk && !acceptedNow) { setErr('terms_required'); return; }
    busy.current = true;
    setSpinning(true);
    setErr(null);
    setRetryable(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (!attempt.current) attempt.current = api.newAttempt();
    const run = attempt.current;
    const started = Date.now();
    wheel.current?.start();
    try {
      const res = await run.run(termsVersion);
      attempt.current = null;
      const wait = MIN_SPIN_MS - (Date.now() - started);
      if (wait > 0) await sleep(wait);
      const idx = segmentIndexFor(status.segments, res.spin);
      if (idx >= 0) await wheel.current?.land(idx, cosmeticJitter());
      else wheel.current?.stop();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setBurst((b) => b + 1);
      setStatus((p) => (p ? { ...p, can_spin: false, reason: 'spin_used', next_at: res.next_at, last: res.spin } : p));
      setHistory((h) => [res.spin, ...h.filter((x) => x.id !== res.spin.id)].slice(0, 20));
      setTimeout(() => setPrize(res.spin), 450);
    } catch (e) {
      wheel.current?.stop();
      const c = codeOf(e);
      if (!isRetryable(e)) attempt.current = null;
      setRetryable(isRetryable(e));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      setErr(c);
      if (c === 'unauthorized') setPhase('signin');
      else if (c === 'not_member') setPhase('notmember');
      else if (c === 'spin_off' || c === 'unsupported') setPhase('off');
      else if (c === 'terms_required') { setAccepted(''); setTermsChecked(false); void writeAcceptedTerms(''); }
      else if (c === 'spin_used' || c === 'device_limit' || c === 'too_new' || c === 'frozen' || c === 'spin_budget') {
        const nextAt = e instanceof SpinError ? e.nextAt : null;
        const reason = c === 'device_limit' ? 'spin_used' : c === 'spin_budget' ? 'budget' : c;
        setStatus((p) => (p ? { ...p, can_spin: false, reason, next_at: nextAt || p.next_at } : p));
        void api.status().then(setStatus).catch(() => {});
      }
    } finally {
      busy.current = false;
      setSpinning(false);
    }
  }, [api, status, termsOk, termsVersion]);

  const onRefresh = useCallback(async () => {
    if (busy.current) return;
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const applyCode = useCallback(async (code: string) => {
    const won = prize;
    setPrize(null);
    if (onApplyCode) { onApplyCode(code, won); return; }
    await copyText(code);
    nav.navigate('Cart');
  }, [onApplyCode, nav, prize]);

  const countdown = formatCountdown(left, lang);
  const canSpin = phase === 'ready' && !!status?.can_spin;
  const wheelLabel = fmt(t.wheelA11y, { n: status?.segments.length ?? 0 });

  const statusLine = useMemo(() => {
    if (!status || phase !== 'ready') return '';
    if (spinning) return t.spinning;
    if (status.can_spin) return t.ready;
    if (status.next_at && left > 0) return fmt(t.nextIn, { t: countdown });
    return '';
  }, [status, phase, spinning, left, countdown, t]);

  const body = (() => {
    if (phase === 'loading') {
      return (
        <View style={{ gap: 16, alignItems: 'center', paddingTop: 12 }} accessibilityLabel={t.title} accessibilityState={{ busy: true }}>
          <Skeleton style={{ width: size, height: size, borderRadius: size / 2 }} />
          <Skeleton style={{ width: 220, height: 56, borderRadius: radius.pill }} />
          <Skeleton style={{ width: '100%', height: 90, borderRadius: radius.md }} />
        </View>
      );
    }
    if (phase === 'signin' || phase === 'notmember') {
      const sign = phase === 'signin';
      return (
        <StateCard icon="gift-outline" title={sign ? t.signInTitle : t.notMemberTitle} body={sign ? t.signInBody : t.notMemberBody}>
          <SheetButton label={sign ? t.signInCta : t.joinCta} icon="star-outline" onPress={() => nav.navigate('Rewards')} />
        </StateCard>
      );
    }
    if (phase === 'off') return <StateCard icon="sparkles-outline" title={t.offTitle} body={t.offBody} />;
    if (phase === 'offline' || phase === 'error') {
      return (
        <StateCard icon={phase === 'offline' ? 'cloud-offline-outline' : 'alert-circle-outline'} title={phase === 'offline' ? t.offlineTitle : t.errorTitle} body={phase === 'offline' ? t.offlineBody : errorText(t, 'server')}>
          <SheetButton label={t.retry} icon="refresh" kind="line" onPress={() => { setPhase('loading'); void load(); }} />
        </StateCard>
      );
    }
    if (!status) return null;
    const reason = status.reason;
    return (
      <>
        <LinearGradient colors={[colors.maroon, colors.dark]} style={[s.stage, shadow]}>
          <T style={s.stageTitle} accessibilityRole="header">{t.title}</T>
          <T style={s.stageSub}>{t.subtitle}</T>
          <View style={{ marginTop: 8 }}>
            <Wheel ref={wheel} segments={status.segments} lang={lang} size={size} label={wheelLabel} />
            <Confetti burst={burst} size={size * 1.4} />
          </View>
          {statusLine ? <T style={s.statusLine} accessibilityLiveRegion="polite">{statusLine}</T> : null}
          {canSpin || spinning ? (
            <SpinButton label={spinning ? t.spinning : retryable ? t.retrySpin : t.spin} hint={t.spinA11yHint} onPress={() => { void doSpin(); }} disabled={!termsOk || (offline && !spinning)} busy={spinning} glow={termsOk && !spinning && !offline} />
          ) : null}
          {!canSpin && !spinning && status.last ? (
            <Pressable onPress={() => setPrize(status.last)} accessibilityRole="button" style={s.lastBtn}
              accessibilityLabel={`${fmt(t.lastWin, { p: prizeTitle(status.last, t, lang) })} ${t.viewPrize}`}>
              <Text style={s.lastLink}>{fmt(t.lastWin, { p: prizeTitle(status.last, t, lang) })} · {t.viewPrize}</Text>
            </Pressable>
          ) : null}
        </LinearGradient>

        {err ? (
          <View style={[s.errBox, { flexDirection: row }]} accessibilityLiveRegion="polite">
            <Ionicons name="information-circle" size={20} color={colors.red} />
            <T style={{ flex: 1, color: colors.maroon, fontFamily: font.bold }}>{errorText(t, err)}</T>
          </View>
        ) : null}

        {canSpin && !termsOk ? (
          <View style={[s.card, shadow]}>
            <T style={s.cardTitle} accessibilityRole="header">{t.termsTitle}</T>
            {[t.t1, t.t2, t.t3, t.t4].map((line) => (
              <View key={line} style={{ flexDirection: row, gap: 8, alignItems: 'flex-start' }}>
                <Ionicons name="checkmark-circle" size={18} color={GOLD} style={{ marginTop: 2 }} />
                <T style={{ flex: 1 }}>{line}</T>
              </View>
            ))}
            <Pressable onPress={() => nav.navigate('Legal', { doc: 'spin-terms' })} accessibilityRole="link" accessibilityLabel={t.termsLink} style={s.linkBtn}>
              <T style={s.link}>{t.termsLink}</T>
            </Pressable>
            <Pressable onPress={() => { Haptics.selectionAsync().catch(() => {}); setTermsChecked((v) => !v); }} accessibilityRole="checkbox"
              accessibilityState={{ checked: termsChecked }} accessibilityLabel={t.accept} style={[s.check, { flexDirection: row }]}>
              <View style={[s.box, termsChecked && { backgroundColor: colors.red, borderColor: colors.red }]}>
                {termsChecked ? <Ionicons name="checkmark" size={16} color={colors.card} /> : null}
              </View>
              <T style={{ flex: 1, fontFamily: font.medium }}>{t.accept}</T>
            </Pressable>
            <SheetButton label={t.spin} icon="sync" disabled={!termsChecked} onPress={() => { void acceptTerms().then(() => doSpin(true)); }} />
          </View>
        ) : null}

        {!canSpin && !spinning && reason === 'budget' ? <StateCard icon="moon-outline" title={t.budgetTitle} body={t.budgetBody} /> : null}
        {!canSpin && !spinning && reason === 'too_new' ? <StateCard icon="time-outline" title={t.tooNewTitle} body={t.tooNewBody} /> : null}
        {!canSpin && !spinning && reason === 'frozen' ? (
          <StateCard icon="lock-closed-outline" title={t.frozenTitle} body={t.frozenBody}>
            <SheetButton label={`${t.hotline} 800 124 8882`} icon="call-outline" kind="line" onPress={() => { void callHotline(); }} />
          </StateCard>
        ) : null}
        {!canSpin && !spinning && reason === 'spin_used' && !status.last ? (
          <StateCard icon="hourglass-outline" title={t.usedTitle} body={t.usedBody} />
        ) : null}

        <View style={[s.card, shadow]}>
          <T style={s.cardTitle} accessibilityRole="header">{t.history}</T>
          {history.length === 0 ? <T style={{ color: colors.muted }}>{t.historyEmpty}</T> : history.map((h) => (
            <Pressable key={h.id || h.created_at} onPress={() => setPrize(h)} accessibilityRole="button"
              accessibilityLabel={`${prizeTitle(h, t, lang)} ${fmtDate(h.created_at, lang)}`}
              style={({ pressed }) => [s.histRow, { flexDirection: row }, pressed && { opacity: 0.7 }]}>
                <View style={s.histIcon}><Ionicons name={prizeIcon(h.prize.kind)} size={18} color={colors.red} /></View>
                <View style={{ flex: 1 }}>
                  <T style={{ fontFamily: font.bold }}>{prizeTitle(h, t, lang)}</T>
                  <T style={{ color: colors.muted, fontSize: 12 }}>{fmtDate(h.created_at, lang)}</T>
                </View>
                <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.muted} />
            </Pressable>
          ))}
        </View>
      </>
    );
  })();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={t.title} onBack={() => nav.goBack()} />
      <ScrollView
        contentContainerStyle={s.scroll}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.red} colors={[colors.red]} />}
        scrollEnabled={!spinning}>
        {body}
        <T style={s.note}>{t.note}</T>
      </ScrollView>
      <PrizeSheet
        result={prize} t={t}
        onClose={() => setPrize(null)}
        onCopy={copyText}
        onApply={(c) => { void applyCode(c); }}
        onBook={hasBranches() ? () => { setPrize(null); nav.navigate('Booking'); } : undefined}
        onPoints={() => { setPrize(null); nav.navigate('Rewards'); }}
      />
    </View>
  );
}

const s = StyleSheet.create({
  scroll: { padding: 16, gap: 14, paddingBottom: 40 },
  stage: { borderRadius: radius.lg, paddingVertical: 20, paddingHorizontal: 12, alignItems: 'center', gap: 8, overflow: 'hidden' },
  stageTitle: { color: GOLD_LIGHT, fontFamily: font.black, fontSize: 26, textAlign: 'center' },
  stageSub: { color: colors.card, opacity: 0.85, fontSize: 14, textAlign: 'center' },
  statusLine: { color: colors.card, fontFamily: font.bold, fontSize: 16, textAlign: 'center', marginTop: 6 },
  spinWrap: { marginTop: 8, alignItems: 'center', justifyContent: 'center', minHeight: 72, minWidth: 240 },
  halo: { position: 'absolute', width: 250, height: 66, borderRadius: 33, backgroundColor: GOLD },
  spinBtn: {
    minWidth: 230, minHeight: 60, paddingHorizontal: 30, borderRadius: radius.pill, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    backgroundColor: colors.red, borderWidth: 3, borderColor: GOLD_LIGHT,
  },
  spinText: { color: colors.card, fontFamily: font.black, fontSize: 21, lineHeight: 30 },
  lastBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  lastLink: { color: GOLD_LIGHT, fontFamily: font.bold, fontSize: 14, textAlign: 'center', textDecorationLine: 'underline' },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 16, gap: 10 },
  cardTitle: { fontFamily: font.black, fontSize: 18, color: colors.maroon },
  stateIcon: { width: 60, height: 60, borderRadius: 30, backgroundColor: tintRed, alignItems: 'center', justifyContent: 'center' },
  stateTitle: { fontFamily: font.black, fontSize: 20, color: colors.maroon, textAlign: 'center' },
  center: { textAlign: 'center', color: colors.muted },
  errBox: { gap: 8, alignItems: 'center', backgroundColor: tintRed, borderRadius: radius.md, padding: 12 },
  linkBtn: { minHeight: 44, justifyContent: 'center' },
  link: { color: colors.red, fontFamily: font.bold, textDecorationLine: 'underline' },
  check: { alignItems: 'center', gap: 10, minHeight: 44 },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: colors.maroon, alignItems: 'center', justifyContent: 'center' },
  histRow: { alignItems: 'center', gap: 12, paddingVertical: 8, minHeight: 52 },
  histIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: tintRed, alignItems: 'center', justifyContent: 'center' },
  note: { textAlign: 'center', color: colors.muted, fontSize: 12, marginTop: 4 },
});
