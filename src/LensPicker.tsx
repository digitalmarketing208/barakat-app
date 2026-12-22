import React, { memo, useEffect, useState } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from './theme';
import type { RootParams } from './types';
import { getLang, useI18n } from './i18n';
import { Button, T } from './ui';
import { Product, fetchProduct } from './shopify';
import { sText, useS } from './product/strings';
import { SITE, activeStore } from './config';
import { currencyLabel } from './country/money';

export type Lens = { handle: string; price: number; ar: string; en: string; descAr: string; descEn: string };
export const LENSES: Lens[] = [
  { handle: 'lens-addon-uv', price: 249, ar: 'حماية من الأشعة فوق البنفسجية', en: 'UV protection', descAr: 'عدسات تحجب الأشعة فوق البنفسجية الضارة', descEn: 'Lenses that block harmful UV rays' },
  { handle: 'lens-addon-blue-cut', price: 500, ar: 'بلو كت', en: 'Blue Cut', descAr: 'حماية من الضوء الأزرق للشاشات', descEn: 'Protection from screen blue light' },
  { handle: 'lens-addon-gamers', price: 349, ar: 'عدسات جيمرز', en: 'Gamers', descAr: 'تلوين برتقالي يحجب الضوء الأزرق لراحة العين خلال ساعات اللعب الطويلة', descEn: 'Orange blue-light tint for eye comfort in long gaming sessions' },
  { handle: 'lens-addon-night-driving', price: 599, ar: 'فلتر القيادة الليلية', en: 'Night driving filter', descAr: 'رؤية أوضح وتقليل الوهج أثناء القيادة ليلاً', descEn: 'Clearer vision and less glare when driving at night' },
];

/** Basic prescription lenses are included in every frame price: selected by default, no extra cart line. */
export const BASIC_HANDLE = 'basic';
export const BASIC_LENS: Lens = { handle: BASIC_HANDLE, price: 0, ar: 'عدسات أساسية', en: 'Basic lenses', descAr: 'مشمولة في سعر الإطار، مع تفصيل الوصفة الطبية', descEn: 'Included in the frame price, cut to your prescription' };
export const isBasic = (l: Lens | null) => !l || l.handle === BASIC_HANDLE;

export type LensState = { lens: Lens | null; rx: 'yes' | 'no' | null; rxUri: string | null };
export const EMPTY_LENS: LensState = { lens: BASIC_LENS, rx: null, rxUri: null };
export type Addon = { product: Product; variantId: string; price: number };
export type Addons = Record<string, Addon | null>;

const cache = new Map<string, Promise<Addon | null>>();
const loadAddon = (handle: string): Promise<Addon | null> => {
  // In the page language, so the product-page query (product/api.ts primeProductPage) already carries it.
  const lang = getLang() === 'ar' ? 'AR' : 'EN';
  const key = `${lang}|${handle}`;
  let pr = cache.get(key);
  if (!pr) {
    // The add-on's variant and price do not depend on the language: if the page language fails, the other one still gives the picker.
    const other = lang === 'EN' ? 'AR' : 'EN';
    pr = fetchProduct(handle, lang).catch(() => null).then((p1) => p1 ?? fetchProduct(handle, other)).then((product) => {
      const v = product?.variants.find((x) => x.availableForSale) ?? product?.variants[0];
      return product && v ? { product, variantId: v.id, price: Number(v.price.amount) } : null;
    }).catch(() => null);
    // do not keep failures cached, so the next mount retries
    pr = pr.then((a) => { if (!a) cache.delete(key); return a; });
    cache.set(key, pr);
  }
  return pr;
};

/** null while loading; afterwards a map where a failed add-on is null. */
export function useLensAddons(enabled = true): Addons | null {
  const [addons, setAddons] = useState<Addons | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    Promise.all(LENSES.map((l) => loadAddon(l.handle))).then((r) => {
      if (alive) setAddons(Object.fromEntries(LENSES.map((l, i) => [l.handle, r[i]])));
    });
    return () => { alive = false; };
  }, [enabled]);
  return addons;
}

/** The one lens tagged "most popular" (owner decision O6). Null until the owner picks; then set the handle here. */
export const RECOMMENDED_LENS: string | null = null;

export const lensName = (l: Lens, lang: string) => (lang === 'ar' ? l.ar : l.en);

/** Message when the selection is incomplete, otherwise null. Lens comes first (basic is preselected), then prescription. */
export function lensError(state: LensState, lang: string): string | null {
  const ar = lang === 'ar';
  if (!state.lens) return ar ? 'اختر نوع العدسات للمتابعة' : 'Please choose a lens type to continue';
  if (!state.rx) return ar ? 'هل لديك وصفة طبية؟ اختر نعم أو لا' : 'Do you have a prescription? Choose yes or no';
  return null;
}
/** Shows the incomplete-selection alert; returns true when the selection is incomplete. */
export function lensAlert(state: LensState, lang: string): boolean {
  const msg = lensError(state, lang);
  if (msg) Alert.alert(sText(lang, 'lensTitle'), msg);
  return !!msg;
}

type Props = {
  addons: Addons | null; value: LensState; onChange: (v: LensState) => void; productHandle?: string;
  /** Inline message from lensError (shown under the step, never a system alert). */
  error?: string | null;
  /** Bumps each time an incomplete add is attempted: the step number shakes. */
  errorTick?: number;
};

/** Numbered step heading: a disc with the number, then the question. */
function StepHead({ n, title, sub, done, shake }: { n: number; title: string; sub?: string; done?: boolean; shake?: number }) {
  const { row } = useI18n();
  const s = useS();
  const x = useSharedValue(0);
  useEffect(() => {
    if (!shake) return;
    x.set(withSequence(withTiming(-6, { duration: 60 }), withTiming(6, { duration: 80 }), withTiming(-4, { duration: 80 }), withTiming(0, { duration: 60 })));
  }, [shake, x]);
  const sh = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  return (
    <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }} accessibilityRole="header" accessibilityLabel={`${s('stepN', { n })}. ${title}`}>
      <Animated.View style={[st.num, done && { backgroundColor: colors.success }, sh]}>
        {done ? <Ionicons name="checkmark" size={16} color={colors.card} /> : <Text style={st.numTxt}>{n}</Text>}
      </Animated.View>
      <View style={{ flex: 1 }}>
        <T style={{ color: colors.muted, fontSize: 12 }}>{s('stepN', { n })}</T>
        <T style={{ fontFamily: font.black, fontSize: 16 }}>{title}</T>
        {!!sub && <T style={{ color: colors.muted, fontSize: 12 }}>{sub}</T>}
      </View>
    </View>
  );
}

function LensPickerImpl({ addons, value, onChange, productHandle, error, errorTick }: Props) {
  const { lang, row, rtl } = useI18n();
  const s = useS();
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const ar = lang === 'ar';
  const failed = !!addons && LENSES.every((l) => !addons[l.handle]);

  const pickRx = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (!r.canceled && r.assets[0]) onChange({ ...value, rxUri: r.assets[0].uri });
    } catch { Alert.alert(s('photosFail')); }
  };
  const openSite = () => {
    if (!productHandle) return;
    WebBrowser.openBrowserAsync(`${SITE.base}/products/${productHandle}`).catch(() => {});
  };
  const ynLabel = (k: 'yes' | 'no') => (k === 'yes' ? s('rxYes') : s('rxNo'));
  const radioIcon = (on: boolean, color = colors.black) => <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? color : colors.muted} />;

  const basicOn = isBasic(value.lens);
  const pick = (l: Lens) => onChange({ ...value, lens: l });

  return (
    <View style={st.box}>
      {/* Step 1: lens type (owner rule: lens before prescription). Basic lenses are included in the frame price and preselected. */}
      <StepHead n={1} title={s('lensStep1')} done={!!value.lens} shake={errorTick} />
      {!addons && <View style={st.loading}><ActivityIndicator color={colors.red} /></View>}
      {failed && (
        <View style={{ gap: 8 }}>
          <T style={{ color: colors.muted, fontSize: 14 }}>{s('lensLoadFail')}</T>
          {productHandle ? <Button variant="ghost" icon="globe-outline" title={s('openSite')} onPress={openSite} /> : null}
        </View>
      )}
      {addons && !failed && (
        <View accessibilityRole="radiogroup" accessibilityLabel={s('lensStep1')} style={{ gap: 8 }}>
          <Pressable testID="lens-basic" accessibilityRole="radio" accessibilityState={{ checked: basicOn }} accessibilityLabel={`${lensName(BASIC_LENS, lang)}, ${ar ? 'مشمولة' : 'Included'}`}
            onPress={() => pick(BASIC_LENS)} style={[st.lens, { flexDirection: row }, basicOn && st.lensOn]}>
            {radioIcon(basicOn)}
            <View style={{ flex: 1 }}>
              <T style={{ fontFamily: font.bold, fontSize: 14 }}>{lensName(BASIC_LENS, lang)}</T>
              <T style={{ color: colors.muted, fontSize: 12 }}>{ar ? BASIC_LENS.descAr : BASIC_LENS.descEn}</T>
            </View>
            <View style={st.incl}><Text style={{ fontFamily: font.black, color: colors.success, fontSize: 12 }}>{ar ? 'مشمولة' : 'Included'}</Text></View>
          </Pressable>
          <T style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{ar ? 'أو ارتقِ بعدساتك (إضافة على سعر الإطار)' : 'Or upgrade your lenses (added to the frame price)'}</T>
          {LENSES.map((l) => {
            const a = addons[l.handle];
            const on = value.lens?.handle === l.handle;
            const price = a?.price ?? l.price;
            const cur = currencyLabel(a?.product.priceRange.minVariantPrice.currencyCode ?? activeStore().currency, ar ? 'ar' : 'en');
            return (
              <Pressable key={l.handle} testID="lens-option" disabled={!a} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: !a }}
                accessibilityLabel={`${lensName(l, lang)}, +${price} ${cur}. ${ar ? l.descAr : l.descEn}`}
                onPress={() => pick(on ? BASIC_LENS : l)}
                style={[st.lens, { flexDirection: row, opacity: a ? 1 : 0.4 }, on && st.lensOn]}>
                {radioIcon(on)}
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: row, alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <T style={{ fontFamily: font.bold, fontSize: 14 }}>{lensName(l, lang)}</T>
                    {RECOMMENDED_LENS === l.handle && <View style={st.tag}><Text style={st.tagTxt}>{s('lensPopular')}</Text></View>}
                  </View>
                  <T style={{ color: colors.muted, fontSize: 12 }}>{ar ? l.descAr : l.descEn}</T>
                </View>
                <Text style={{ fontFamily: font.black, color: colors.text, writingDirection: rtl ? 'rtl' : 'ltr' }}>+{price} {cur}</Text>
              </Pressable>
            );
          })}
          <Pressable accessibilityRole="link" accessibilityLabel={s('lensDiff')} onPress={() => nav.navigate('LensGuide')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
            <Text style={{ fontFamily: font.bold, fontSize: 14, color: colors.black, textDecorationLine: 'underline' }}>{s('lensDiff')}</Text>
          </Pressable>
        </View>
      )}

      {/* Step 2: prescription yes / no, after the lens. */}
      {!!value.lens && (<>
        <View style={st.sep} />
        <StepHead n={2} title={s('lensStep2')} done={value.rx != null} shake={errorTick} />
        <View accessibilityRole="radiogroup" accessibilityLabel={s('lensStep2')} style={{ flexDirection: row, gap: 12 }}>
          {(['yes', 'no'] as const).map((k) => {
            const on = value.rx === k;
            return (
              <Pressable key={k} testID={`rx-${k}`} accessibilityLabel={ynLabel(k)} accessibilityRole="radio" accessibilityState={{ checked: on }}
                onPress={() => onChange(k === 'no' ? { ...value, rx: 'no', rxUri: null } : { ...value, rx: 'yes' })}
                style={[st.yn, { flexDirection: row }, on && { backgroundColor: colors.black, borderColor: colors.black }]}>
                <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={18} color={on ? colors.card : colors.muted} />
                <Text style={{ fontFamily: font.bold, color: on ? colors.card : colors.text }}>{ynLabel(k)}</Text>
              </Pressable>
            );
          })}
        </View>
        {value.rx !== 'yes' && (
          <Pressable accessibilityRole="link" accessibilityLabel={s('noRxHelp')} onPress={() => nav.navigate('Booking')} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T style={{ fontSize: 14, color: colors.muted }}>{s('noRxHelp')} <Text style={{ fontFamily: font.bold, color: colors.black, textDecorationLine: 'underline' }}>{s('bookTest')}</Text></T>
          </Pressable>
        )}
      </>)}

      {value.rx === 'yes' && (
        <View style={{ gap: 8 }}>
          <Pressable accessibilityLabel={value.rxUri ? s('rxAttached') : s('rxAttach')} onPress={pickRx} style={[st.rxBtn, { flexDirection: row }]} accessibilityRole="button">
            {value.rxUri ? <Image source={value.rxUri} style={st.rxImg} contentFit="cover" /> : <Ionicons name="camera-outline" size={22} color={colors.black} />}
            <T style={{ flex: 1, fontFamily: font.medium, fontSize: 14 }}>{value.rxUri ? s('rxAttached') : s('rxAttach')}</T>
          </Pressable>
          <View style={[st.note, { flexDirection: row }]}>
            <Ionicons name="logo-whatsapp" size={18} color={colors.black} />
            <T style={{ flex: 1, fontSize: 14 }}>{s('rxViaWa')}</T>
          </View>
        </View>
      )}
      {value.rx === 'no' && <T style={{ color: colors.muted, fontSize: 14 }}>{s('rxPlain')}</T>}

      {!!error && (
        <View testID="lens-error" accessibilityRole="alert" accessibilityLiveRegion="polite" style={[st.err, { flexDirection: row }]}>
          <Ionicons name="alert-circle" size={18} color={colors.red} />
          <T style={{ flex: 1, fontSize: 14, fontFamily: font.bold, color: colors.red }}>{error}</T>
        </View>
      )}

      <View style={[st.note, { flexDirection: row }]}>
        <Ionicons name="pricetag-outline" size={18} color={colors.black} />
        <T style={{ flex: 1, fontSize: 14 }}>{s('lensPriceNote')}</T>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  box: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 12, marginTop: 8 },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center' },
  numTxt: { fontFamily: font.black, fontSize: 14, color: colors.card },
  loading: { minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginVertical: 2 },
  yn: { flex: 1, minHeight: 48, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.card },
  rxBtn: { minHeight: 56, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.black, borderRadius: radius.sm, padding: 12, alignItems: 'center', gap: 12 },
  rxImg: { width: 44, height: 44, borderRadius: 8 },
  incl: { backgroundColor: '#E6F5EC', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  lens: { minHeight: 56, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.sm, padding: 12, alignItems: 'center', gap: 12 },
  lensOn: { borderColor: colors.black, backgroundColor: colors.surfaceAlt },
  tag: { paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  tagTxt: { fontFamily: font.bold, fontSize: 11, color: colors.black },
  note: { alignItems: 'center', gap: 8, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, padding: 12 },
  err: { alignItems: 'center', gap: 8, backgroundColor: colors.redSoft, borderRadius: radius.sm, padding: 12 },
});

export const LensPicker = memo(LensPickerImpl);
