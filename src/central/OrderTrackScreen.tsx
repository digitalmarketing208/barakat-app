// Order tracking: Shopify account orders (signed in) -> Customer Support Board -> ERP gateway -> WhatsApp fallback.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Keyboard, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, gutter, radius } from '../theme';
import { useI18n } from '../i18n';
import { Button, T } from '../ui';
import { useAuth } from '../auth';
import { ErpError, erp, erpEnabled } from '../erp/client';
import { branchLabel } from '../branches';
import { whatsapp } from '../links';
import type { RootParams } from '../types';
import { ScreenHeader, tap } from '../account/kit';
import { boardEnabled, boardStatus } from './api';
import { isOffline } from '../net/status';
import { STEPS, Tracked, fromErp, fromShopify, sameOrder, stepIndex } from './orderStatus';
import { displayMobile, normalizeOrderNo } from './phone';
import { activeCountry } from '../config';
import { normalizeMobileFor } from '../country/phone';
import { Note, openWeb } from './parts';
import { useDir } from '../discovery/dir';
import { IconDisc, Inp, Lbl, OutBtn, Segments, Timeline } from '../ui/new-b/kit';
import { loadLastOrder, saveLastOrder } from './lastOrder';
import { openRateUs } from './actions';
import { CKey, useC } from './strings';

// The Support Board and the ERP gateway hold Saudi orders only; other stores use Shopify + WhatsApp.
const normMobile = (s: string) => normalizeMobileFor(activeCountry(), s);
const boardOn = () => activeCountry() === 'SA' && boardEnabled();
const erpOn = () => activeCountry() === 'SA' && erpEnabled;
const showMobile = (s: string) => displayMobile(s, activeCountry());

// Android: keep the focused field above the keyboard (same approach as Cart). iOS uses automaticallyAdjustKeyboardInsets.
function useKbHeight() {
  const [kb, setKb] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const a = Keyboard.addListener('keyboardDidShow', (e) => setKb(e.endCoordinates.height));
    const b = Keyboard.addListener('keyboardDidHide', () => setKb(0));
    return () => { a.remove(); b.remove(); };
  }, []);
  return kb;
}

type Result =
  | { kind: 'idle' } | { kind: 'loading' } | { kind: 'found'; t: Tracked }
  | { kind: 'notFound' } | { kind: 'offline' } | { kind: 'manual' };

const fmtDate = (iso: string | undefined, ar: boolean) => {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const d = new Date(t + 3 * 3600 * 1000); // Saudi time
  const hasTime = /T\d{2}:/.test(iso);
  const date = `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()}`;
  if (!hasTime) return date;
  const h = d.getUTCHours(), m = String(d.getUTCMinutes()).padStart(2, '0');
  return `${date} ${h % 12 || 12}:${m} ${h >= 12 ? (ar ? 'م' : 'PM') : (ar ? 'ص' : 'AM')}`;
};

export default function OrderTrackScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const route = useRoute<RouteProp<RootParams, 'OrderTrack'>>();
  const { rtl, lang } = useI18n();
  const { row } = useDir();
  const c = useC();
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const kb = useKbHeight();
  const signedIn = auth.status === 'signedIn' && !!auth.profile;
  const orders = useMemo(() => (signedIn ? auth.profile!.orders : []), [signedIn, auth.profile]);

  const [order, setOrder] = useState(route.params?.order ?? '');
  const [mobile, setMobile] = useState(() => auth.profile?.phone ? showMobile(auth.profile.phone) : '');
  const [errs, setErrs] = useState<{ order?: string; mobile?: string }>({});
  const [res, setRes] = useState<Result>({ kind: 'idle' });
  const run = useRef(0);
  const [remembered, setRemembered] = useState(false);

  // Last tracked order and phone are kept on the device: pre-fill them (never over what the shopper already typed or a deep link).
  useEffect(() => {
    if (route.params?.order) return;
    let alive = true;
    void loadLastOrder().then((x) => {
      if (!alive || !x) return;
      setOrder((cur) => { if (cur) return cur; setRemembered(true); return x.order; });
      setMobile((cur) => cur || x.mobile);
    });
    return () => { alive = false; };
  }, [route.params?.order]);

  const lookup = useCallback(async (orderIn: string, mobileIn: string) => {
    const o = normalizeOrderNo(orderIn);
    const m = normMobile(mobileIn);
    const own = orders.find((x) => sameOrder(x.name, o));
    const e: typeof errs = {};
    if (!o) e.order = c('orderErr');
    if (!own && !m) e.mobile = c('mobileErr');
    setErrs(e);
    if (e.order || e.mobile) return;

    const id = ++run.current;
    setRes({ kind: 'loading' });
    let found: Tracked | null = own ? fromShopify(own) : null;
    let netFail = false;
    // Staff-maintained sources know more (in lab / ready for pickup / delivered) than Shopify, so they win when they answer.
    // No connection: don't wait for two timeouts; show what Shopify already gave us, or the offline message.
    if (m && (boardOn() || erpOn()) && isOffline()) netFail = true;
    else if (m && (boardOn() || erpOn())) {
      // Ask both at once (low-end phones on weak data would otherwise wait for one timeout after another);
      // the board still wins over the ERP, and either wins over Shopify.
      const [b, r] = await Promise.all([
        boardOn() ? boardStatus(o, m).catch(() => { netFail = true; return null; }) : Promise.resolve(null),
        erpOn() ? erp.orderStatus(o, m).then((x) => fromErp(x, o)).catch((err) => {
          if (!(err instanceof ErpError && err.code === 'not_found')) netFail = true;
          return null;
        }) : Promise.resolve(null),
      ]);
      const best = b && b.source !== 'shopify' ? b : r || b;
      if (best) found = { ...best, statusUrl: found?.statusUrl };
    }
    if (id !== run.current) return;
    if (found) { setRes({ kind: 'found', t: found }); saveLastOrder({ order: o, mobile: m ? showMobile(m) : '' }); }
    else if (!boardOn() && !erpOn()) setRes({ kind: 'manual' });
    else setRes({ kind: netFail ? 'offline' : 'notFound' });
  }, [orders, c]);

  // deep link / route param: look it up straight away when we can
  const auto = useRef(false);
  useEffect(() => {
    if (auto.current || !route.params?.order) return;
    if (orders.some((x) => sameOrder(x.name, normalizeOrderNo(route.params!.order))) || normMobile(mobile)) {
      auto.current = true;
      const o = route.params.order;
      Promise.resolve().then(() => lookup(o, mobile)).catch(() => {});
    }
  }, [route.params, orders, mobile, lookup]);

  const askWa = () => {
    whatsapp(c('waOrder', { o: normalizeOrderNo(order) || '-', m: normMobile(mobile) ? showMobile(mobile) : '-' })).catch(() => {});
  };

  const found = res.kind === 'found' ? res.t : null;
  const form = (
    <View style={st2.card}>
      {found ? <T accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 17, color: colors.ink }}>{lang === 'ar' ? 'تتبّع طلباً آخر' : 'Track another order'}</T> : <T style={{ fontSize: 14, color: colors.muted }}>{c('otIntro')}</T>}
      <View style={{ gap: 6 }}>
        <Lbl text={c('orderNo')} />
        <Inp testID="order-track-input" value={order} onChangeText={(v) => { setOrder(v); setRemembered(false); }} placeholder={c('orderNoPh')} autoCapitalize="characters" ltr
          autoCorrect={false} returnKeyType="next" bad={!!errs.order} accessibilityLabel={c('orderNo')} />
        {errs.order ? <T style={{ color: colors.red, fontSize: 13 }}>{errs.order}</T> : remembered ? <T style={{ color: colors.muted, fontSize: 12 }}>{c('lastOrderHint')}</T> : null}
      </View>
      <View style={{ gap: 6 }}>
        <Lbl text={c('mobile')} />
        <Inp testID="order-track-mobile" value={mobile} onChangeText={setMobile} placeholder={c('mobilePh')} keyboardType="phone-pad" ltr textContentType="telephoneNumber" autoComplete="tel" bad={!!errs.mobile} accessibilityLabel={c('mobile')} />
        {errs.mobile ? <T style={{ color: colors.red, fontSize: 13 }}>{errs.mobile}</T> : null}
      </View>
      <Button testID="order-track-submit" title={c('check')} icon="search" loading={res.kind === 'loading'} onPress={() => lookup(order, mobile)} variant={found ? 'secondary' : 'primary'} />
    </View>
  );
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.canvas }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader title={c('otTitle')} onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: gutter, gap: 12, paddingBottom: kb > 0 ? kb + 24 : insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
        {found ? <Tracking t={found} /> : null}
        {found ? (
          <View style={{ flexDirection: row, gap: 10 }}>
            {found.statusUrl ? <OutBtn title={c('viewOrder')} icon="box" onPress={() => { openWeb(found.statusUrl!); }} style={{ flex: 1 }} /> : null}
            <OutBtn title={lang === 'ar' ? 'مساعدة' : 'Help'} icon="chat" onPress={askWa} style={{ flex: 1 }} />
          </View>
        ) : null}
        {found && found.stage === 'delivered' ? (
          <View style={st2.card}>
            <T style={{ fontFamily: font.bold }} accessibilityRole="header">{c('nextTitle')}</T>
            <Button testID="order-next-rate" title={c('nextRate')} icon="star-outline" variant="dark" onPress={() => { void openRateUs(lang); }} />
            {signedIn && orders.some((x) => sameOrder(x.name, found.orderNo) && x.lines.some((l) => /lens|عدس/i.test(l.title))) ? (
              <Button testID="order-next-reorder" title={c('nextReorder')} icon="repeat-outline" variant="ghost" onPress={() => nav.navigate('Account')} />
            ) : null}
          </View>
        ) : null}
        {orders.length > 0 && (
          <View style={st2.card}>
            <T style={{ fontFamily: font.bold, color: colors.ink }} accessibilityRole="header">{c('yourOrders')}</T>
            <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
              {orders.slice(0, 6).map((x) => (
                <Pressable key={x.id} onPress={() => { tap(); setOrder(x.name.replace('#', '')); lookup(x.name, mobile); }}
                  accessibilityRole="button" accessibilityLabel={c('orderLabel', { o: x.name })}
                  style={({ pressed }) => [s.pill, { opacity: pressed ? 0.8 : 1 }]}>
                  <T style={{ fontFamily: font.bold, fontSize: 13 }}>{'‎' + x.name}</T>
                  <T style={{ fontSize: 12, color: colors.muted }}>{fmtDate(x.processedAt.slice(0, 10), rtl)}</T>
                </Pressable>
              ))}
            </View>
          </View>
        )}
        {!signedIn && auth.configured && !found ? (
          <Pressable accessibilityLabel={c('signInHint')} onPress={() => nav.navigate('SignIn')} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}>
            <T style={{ color: colors.red, fontFamily: font.bold }}>{c('signInHint')}</T>
          </Pressable>
        ) : null}
        {form}
        {res.kind === 'notFound' || res.kind === 'offline' || res.kind === 'manual' ? (
          <View style={[st2.card, { alignItems: 'center' }]}>
            <IconDisc name={res.kind === 'offline' ? 'wifi' : res.kind === 'manual' ? 'chat' : 'search'} size={56} />
            <T style={{ fontFamily: font.bold, textAlign: 'center' }} accessibilityLiveRegion="polite">
              {res.kind === 'offline' ? c('offline') : res.kind === 'manual' ? c('noTracking') : c('notFound')}
            </T>
            {res.kind !== 'manual' ? <T style={{ color: colors.muted, textAlign: 'center', fontSize: 13 }}>{res.kind === 'offline' ? c('offlineSub') : c('notFoundSub')}</T> : null}
            <OutBtn title={c('askWa')} icon="chat" onPress={askWa} style={{ alignSelf: 'stretch' }} />
          </View>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Design acct-04: summary card (current step, progress bars, order number) then the timeline. */
function Tracking({ t }: { t: Tracked }) {
  const { row, rtl, lang } = useDir();
  const c = useC();
  const idx = stepIndex(t.stage);
  const label = (st: (typeof STEPS)[number]): string => {
    if (st === 'dispatch') return t.stage === 'ready' ? c('step_ready') : t.stage === 'shipped' ? c('step_shipped') : c('step_dispatch');
    return c(`step_${st}` as CKey);
  };
  const src = c(`src_${t.source}` as CKey);
  const where = t.branch ? c('branchAt', { b: branchLabel(t.branch, rtl) }) : src;
  return (
    <>
      <View style={[st2.card, st2.e1]} testID="order-summary">
        <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <T style={{ fontSize: 14, color: colors.muted }}>{lang === 'ar' ? 'حالة طلبك' : 'Your order'}</T>
            <T accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 36, color: colors.ink }}>{idx < 0 ? c('cancelled') : label(STEPS[idx])}</T>
          </View>
          <IconDisc name={idx < 0 ? 'x' : t.stage === 'ready' ? 'store' : 'truck'} size={52} bg={idx < 0 ? colors.stage : colors.successBg} color={idx < 0 ? colors.red : colors.success} />
        </View>
        {idx >= 0 ? <Segments n={STEPS.length} done={idx + 1} /> : null}
        <T style={{ fontSize: 14, color: colors.muted }}>{where} · <Text style={{ fontFamily: font.medium, writingDirection: 'ltr' }}>{'#' + t.orderNo}</Text></T>
      </View>
      {idx < 0 ? <Note icon="close-circle" tone={colors.red} text={c('cancelled')} /> : (
        <View style={[st2.card, { paddingTop: 20 }]} accessibilityRole="progressbar" accessibilityLabel={label(STEPS[idx])} accessibilityValue={{ min: 1, max: 4, now: idx + 1 }}>
          <Timeline steps={STEPS.map((st, i) => ({
            title: label(st),
            sub: i === idx && t.updatedAt ? c('updated', { d: fmtDate(t.updatedAt, rtl) }) : undefined,
            state: i < idx || (i === idx && st === 'delivered') ? 'done' : i === idx ? 'now' : 'next',
          }))} />
          {t.note ? <Note text={t.note} /> : null}
        </View>
      )}
    </>
  );
}

const st2 = StyleSheet.create({
  card: { backgroundColor: '#FFFFFF', borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 12 },
  e1: { borderWidth: 0, shadowColor: '#111111', shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
});

const s = StyleSheet.create({
  pill: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 6, minHeight: 44, justifyContent: 'center' },
});
