// Order tracking: Shopify account orders (signed in) -> Customer Support Board -> ERP gateway -> WhatsApp fallback.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Keyboard, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font } from '../theme';
import { useI18n } from '../i18n';
import { useAccount } from '../ui/new-c/preview';
import { ErpError, erp, erpEnabled } from '../erp/client';
import { branchLabel } from '../branches';
import type { RootParams } from '../types';
import { tap } from '../account/kit';
import { Bar, Btn, Card as DCard, EmptyState, G, Link, Note, Num, Steps, Tx } from '../ui/new-c/kit';
import { deliveryText } from '../kit/policy';
import { callHotline, whatsapp } from '../links';
import { boardEnabled, boardStatus } from './api';
import { isOffline } from '../net/status';
import { STEPS, Tracked, fromErp, fromShopify, sameOrder, stepIndex } from './orderStatus';
import { displayMobile, normalizeOrderNo } from './phone';
import { CONTACT, activeCountry } from '../config';
import { normalizeMobileFor } from '../country/phone';
import { Field, openWeb } from './parts';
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
  const { row, rtl, lang } = useI18n();
  const c = useC();
  const auth = useAccount();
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
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Bar title={c('otTitle')} onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: kb > 0 ? kb + 24 : insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
        {found ? <Timeline t={found} /> : null}
        {found && found.stage === 'delivered' ? (
          <DCard style={{ padding: 16, gap: 10 }}>
            <Tx v="h3">{c('nextTitle')}</Tx>
            <Btn testID="order-next-rate" title={c('nextRate')} icon="star" kind="k" onPress={() => { void openRateUs(lang); }} />
            {signedIn && orders.some((x) => sameOrder(x.name, found.orderNo) && x.lines.some((l) => /lens|عدس/i.test(l.title))) ? (
              <Btn testID="order-next-reorder" title={c('nextReorder')} icon="refresh" kind="line" onPress={() => nav.navigate('Me', { page: 'orders' })} />
            ) : null}
          </DCard>
        ) : null}
        {found ? (
          <View style={{ flexDirection: row, gap: 10 }}>
            {CONTACT.hotline ? <Btn title={L('اتصل بنا', 'Call us')} icon="phone" kind="line" small style={{ flex: 1 }} onPress={() => { callHotline().catch(() => {}); }} /> : null}
            <Btn testID="order-help" title={L('مساعدة', 'Help')} icon="ion:logo-whatsapp" kind="line" small style={{ flex: 1 }} onPress={askWa} />
          </View>
        ) : null}

        {res.kind === 'notFound' || res.kind === 'offline' || res.kind === 'manual' ? (
          <DCard style={{ paddingVertical: 8 }}>
            <EmptyState icon={res.kind === 'offline' ? 'wifi' : res.kind === 'manual' ? 'chat' : 'search'}
              title={res.kind === 'offline' ? c('offline') : res.kind === 'manual' ? c('noTracking') : c('notFound')}
              sub={res.kind !== 'manual' ? (res.kind === 'offline' ? c('offlineSub') : c('notFoundSub')) : undefined}
              action={{ label: c('askWa'), icon: 'ion:logo-whatsapp', kind: 'line', onPress: askWa }} />
          </DCard>
        ) : null}

        {orders.length > 0 ? (<>
          <Tx v="smb" style={{ marginTop: found ? 8 : 0 }}>{c('yourOrders')}</Tx>
          <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
            {orders.slice(0, 6).map((x) => (
              <Pressable key={x.id} onPress={() => { tap(); setOrder(x.name.replace('#', '')); lookup(x.name, mobile); }}
                accessibilityRole="button" accessibilityLabel={c('orderLabel', { o: x.name })}
                style={({ pressed }) => [s.pill, { opacity: pressed ? 0.8 : 1 }, found && sameOrder(x.name, found.orderNo) ? { borderColor: colors.ink, borderWidth: 1.5 } : null]}>
                <Num style={{ fontFamily: font.bold, fontSize: 14, color: colors.ink }}>{x.name}</Num>
                <Tx v="sm" center style={{ fontSize: 12 }}>{fmtDate(x.processedAt.slice(0, 10), rtl)}</Tx>
              </Pressable>
            ))}
          </View>
        </>) : null}
        {!signedIn && auth.configured ? (
          <Link title={c('signInHint')} onPress={() => nav.navigate('SignIn')} icon="user" />
        ) : null}

        <DCard style={{ padding: 16, gap: 12 }}>
          <Tx v="sm">{c('otIntro')}</Tx>
          <Field testID="order-track-input" label={c('orderNo')} value={order} onChangeText={(v) => { setOrder(v); setRemembered(false); }} placeholder={c('orderNoPh')} autoCapitalize="characters"
            autoCorrect={false} returnKeyType="next" error={errs.order} hint={remembered ? c('lastOrderHint') : undefined} />
          <Field label={c('mobile')} value={mobile} onChangeText={setMobile} placeholder={c('mobilePh')} keyboardType="phone-pad"
            textContentType="telephoneNumber" autoComplete="tel" error={errs.mobile} />
          <Btn testID="order-track-submit" title={c('check')} icon="search" loading={res.kind === 'loading'} onPress={() => lookup(order, mobile)} />
        </DCard>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Timeline({ t }: { t: Tracked }) {
  const { row, rtl, lang } = useI18n();
  const c = useC();
  const idx = stepIndex(t.stage);
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const label = (st: (typeof STEPS)[number]): string => {
    if (st === 'dispatch') return t.stage === 'ready' ? c('step_ready') : t.stage === 'shipped' ? c('step_shipped') : c('step_dispatch');
    return c(`step_${st}` as CKey);
  };
  const src = c(`src_${t.source}` as CKey);
  const where = t.branch ? branchLabel(t.branch, rtl) : src;
  return (<>
    <DCard style={{ padding: 16, gap: 10 }} testID="track-summary">
      <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Tx v="sm">{idx < 0 ? L('الحالة', 'Status') : t.stage === 'shipped' ? L('يصلك خلال', 'Arrives in') : L('الحالة الآن', 'Status now')}</Tx>
          <Tx v="h2">{idx < 0 ? c('cancelled') : t.stage === 'shipped' ? deliveryText(lang) : label(STEPS[idx])}</Tx>
        </View>
        <View style={s.truck}><G name={idx < 0 ? 'x' : idx >= 2 ? 'truck' : 'box'} size={24} color={idx < 0 ? colors.red : colors.success} /></View>
      </View>
      {idx >= 0 ? <Steps n={5} done={Math.min(5, idx + 2)} /> : null}
      <Tx v="sm"><Num>{'#' + t.orderNo}</Num>{' · '}{where}</Tx>
    </DCard>
    {idx >= 0 ? (
      <DCard style={{ paddingVertical: 8, paddingHorizontal: 16 }} >
        <View accessibilityRole="progressbar" accessibilityLabel={label(STEPS[idx])} accessibilityValue={{ min: 1, max: 4, now: idx + 1 }}>
          {STEPS.map((st, i) => {
            const done = i < idx || (i === idx && i === STEPS.length - 1), current = i === idx && !done;
            return (
              <View key={st} style={{ flexDirection: row, gap: 12, minHeight: 64 }}>
                <View style={{ alignItems: 'center', width: 26, paddingTop: 12 }}>
                  <View style={[s.dot, done ? { backgroundColor: colors.success, borderColor: colors.success } : current ? { borderColor: colors.red, borderWidth: 2 } : null]}>
                    {done ? <G name="check" size={14} color="#fff" /> : current ? <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.red }} /> : null}
                  </View>
                  {i < STEPS.length - 1 ? <View style={[s.bar, { backgroundColor: i < idx ? colors.success : colors.line }]} /> : null}
                </View>
                <View style={{ flex: 1, paddingTop: 10, paddingBottom: 8 }}>
                  <Tx v="b" style={{ color: done || current ? colors.ink : colors.muted }}>{label(st)}</Tx>
                  {current && t.updatedAt ? <Tx v="sm">{c('updated', { d: fmtDate(t.updatedAt, rtl) })}</Tx> : null}
                </View>
              </View>
            );
          })}
        </View>
        {t.note ? <View style={{ marginBottom: 8 }}><Note text={t.note} /></View> : null}
        {t.statusUrl ? <Link title={c('viewOrder')} icon="share" color={colors.ink} onPress={() => { openWeb(t.statusUrl!); }} /> : null}
      </DCard>
    ) : null}
  </>);
}

const s = StyleSheet.create({
  pill: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6, minHeight: 48, justifyContent: 'center' },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: colors.line2, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  bar: { width: 2, flex: 1, marginTop: 2, marginBottom: -12 },
  truck: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.successBg, alignItems: 'center', justifyContent: 'center' },
});
