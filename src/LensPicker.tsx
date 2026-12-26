import React, { memo, useEffect, useState } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import Ionicons from './kit/Ion';
import { colors, font, radius } from './theme';
import type { RootParams } from './types';
import { getLang, useI18n } from './i18n';
import { Button, T } from './ui';
import { Product, fetchProduct, fetchProducts } from './shopify';
import { whatsapp } from './links';
import { sText, useS } from './product/strings';
import { CONTACT, SITE, activeStore, feature, showInsuranceCheck } from './config';
import { currencyLabel } from './country/money';
import { ManualRx, emptyManualRx, manualRxIssue } from './rx/manualRx';
import { noteRxPd } from './tryon/pd';
import { ManualRxForm } from './rx/ManualRxForm';

export type Lens = { handle: string; /** unused: the price is always read from Shopify */ price: number; ar: string; en: string; descAr: string; descEn: string };
export const LENSES: Lens[] = [
  { handle: 'lens-addon-uv', price: 0, ar: 'حماية من الأشعة فوق البنفسجية', en: 'UV protection', descAr: 'عدسات تحجب الأشعة فوق البنفسجية الضارة', descEn: 'Lenses that block harmful UV rays' },
  { handle: 'lens-addon-blue-cut', price: 0, ar: 'بلو كت', en: 'Blue Cut', descAr: 'حماية من الضوء الأزرق للشاشات', descEn: 'Protection from screen blue light' },
  { handle: 'lens-addon-gamers', price: 0, ar: 'عدسات جيمرز', en: 'Gamers', descAr: 'تلوين برتقالي يحجب الضوء الأزرق لراحة العين خلال ساعات اللعب الطويلة', descEn: 'Orange blue-light tint for eye comfort in long gaming sessions' },
  { handle: 'lens-addon-night-driving', price: 0, ar: 'فلتر القيادة الليلية', en: 'Night driving filter', descAr: 'رؤية أوضح وتقليل الوهج أثناء القيادة ليلاً', descEn: 'Clearer vision and less glare when driving at night' },
];

/** Owner decision 22 Dec: no "basic lens included" option. The lens packages and their online-exclusive prices are the
 *  website's lens selector items (Shopify products tagged app-lens-addon), the same for the app and the site. */
export const LENS_TAG = 'app-lens-addon';
export const isBasic = (l: Lens | null) => !l;

/** rx: 'yes' = has a prescription now (rxMode 'photo' = photo via WhatsApp, 'type' = typed numbers in `manual`),
 *  'later' = send later on WhatsApp (800 124 8882), 'no' = no prescription. */
export type LensState = { lens: Lens | null; rx: 'yes' | 'later' | 'no' | null; rxUri: string | null; rxMode?: 'photo' | 'type'; manual?: ManualRx };
export const EMPTY_LENS: LensState = { lens: null, rx: null, rxUri: null, rxMode: 'photo' };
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

/** Lens packages found on the store (tag app-lens-addon) that the app has no labels for: shown with the product title. */
const extra = new Map<string, Lens>();
let tagList: Promise<void> | null = null;
const loadTagged = (): Promise<void> => {
  if (!tagList) {
    const lang = getLang() === 'ar' ? 'AR' : 'EN';
    tagList = fetchProducts({ query: `tag:${LENS_TAG}`, first: 20, lang }).then(({ products }) => {
      for (const p of products) {
        if (LENSES.some((l) => l.handle === p.handle) || extra.has(p.handle)) continue;
        extra.set(p.handle, { handle: p.handle, price: 0, ar: p.title, en: p.title, descAr: '', descEn: '' });
      }
    }).catch(() => { tagList = null; });
  }
  return tagList;
};
/** All lens packages: known ones plus any extra tagged on the store. */
export const allLenses = (): Lens[] => [...LENSES, ...extra.values()];

/** null while loading; afterwards a map where a failed add-on is null. Prices always come from Shopify. */
export function useLensAddons(enabled = true): Addons | null {
  const [addons, setAddons] = useState<Addons | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    loadTagged().then(() => {
      const list = allLenses();
      return Promise.all(list.map((l) => loadAddon(l.handle))).then((r) => {
        if (alive) setAddons(Object.fromEntries(list.map((l, i) => [l.handle, r[i]])));
      });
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
  if (state.rx === 'yes' && state.rxMode === 'type') {
    const issue = manualRxIssue(state.manual ?? emptyManualRx());
    if (issue) return ar ? issue.ar : issue.en;
  }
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
  const list = allLenses().filter((l) => addons?.[l.handle] !== undefined).sort((a, b) => (addons?.[a.handle]?.price ?? 1e9) - (addons?.[b.handle]?.price ?? 1e9));
  const failed = !!addons && list.every((l) => !addons[l.handle]);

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
  const ynLabel = (k: 'yes' | 'later' | 'no') => (k === 'yes' ? s('rxYes') : k === 'later' ? (ar ? 'أرسلها لاحقاً' : 'Send it later') : s('rxNo'));
  const radioIcon = (on: boolean, color = colors.black) => <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? color : colors.muted} />;

  const pick = (l: Lens) => onChange({ ...value, lens: l });

  return (
    <View style={st.box}>
      {/* Step 1: lens package (owner rule: lens before prescription). Same online-exclusive prices as the website. */}
      <StepHead n={1} title={s('lensStep1')} sub={ar ? 'أسعار حصرية أونلاين، نفس أسعار الموقع' : 'Online-exclusive prices, same as the website'} done={!!value.lens} shake={errorTick} />
      {!addons && <View style={st.loading}><ActivityIndicator color={colors.red} /></View>}
      {failed && (
        <View style={{ gap: 8 }}>
          <T style={{ color: colors.muted, fontSize: 14 }}>{s('lensLoadFail')}</T>
          {productHandle ? <Button variant="ghost" icon="globe-outline" title={s('openSite')} onPress={openSite} /> : null}
        </View>
      )}
      {addons && !failed && (
        <View accessibilityRole="radiogroup" accessibilityLabel={s('lensStep1')} style={{ gap: 8 }}>
          {list.map((l) => {
            const a = addons[l.handle];
            const on = value.lens?.handle === l.handle;
            const price = a?.price;
            const cur = currencyLabel(a?.product.priceRange.minVariantPrice.currencyCode ?? activeStore().currency, ar ? 'ar' : 'en');
            return (
              <Pressable key={l.handle} testID="lens-option" disabled={!a} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: !a }}
                accessibilityLabel={`${lensName(l, lang)}${a ? `, ${price} ${cur}` : ''}. ${ar ? l.descAr : l.descEn}`}
                onPress={() => pick(l)}
                style={[st.lens, { flexDirection: row, opacity: a ? 1 : 0.4 }, on && st.lensOn]}>
                {radioIcon(on)}
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={{ flexDirection: row, alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <T style={{ fontFamily: font.bold, fontSize: 14 }}>{lensName(l, lang)}</T>
                    {RECOMMENDED_LENS === l.handle && <View style={st.tag}><Text style={st.tagTxt}>{s('lensPopular')}</Text></View>}
                  </View>
                  {!!(ar ? l.descAr : l.descEn) && <T style={{ color: colors.muted, fontSize: 12 }}>{ar ? l.descAr : l.descEn}</T>}
                  <Text style={{ fontFamily: font.bold, fontSize: 11, color: colors.goldInk }}>{ar ? 'سعر حصري أونلاين' : 'Online exclusive'}</Text>
                </View>
                {a ? <Text style={{ fontFamily: font.black, color: colors.text, writingDirection: rtl ? 'rtl' : 'ltr' }}>{price} {cur}</Text> : null}
              </Pressable>
            );
          })}
          <Pressable accessibilityRole="link" accessibilityLabel={s('lensDiff')} onPress={() => nav.navigate('LensGuide')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
            <Text style={{ fontFamily: font.bold, fontSize: 14, color: colors.black, textDecorationLine: 'underline' }}>{s('lensDiff')}</Text>
          </Pressable>
        </View>
      )}

      {feature('insurance') && showInsuranceCheck ? (
        <Pressable accessibilityRole="link" onPress={() => nav.navigate('Insurance')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}
          accessibilityLabel={ar ? 'تدفع بالتأمين؟ تحقق من تغطيتك' : 'Paying with insurance? Check your cover'}>
          <Text style={{ fontFamily: font.bold, fontSize: 14, color: colors.black, textDecorationLine: 'underline' }}>{ar ? 'تدفع بالتأمين؟ تحقق من تغطيتك' : 'Paying with insurance? Check your cover'}</Text>
        </Pressable>
      ) : null}

      {/* Step 2: prescription yes / no, after the lens. */}
      {!!value.lens && (<>
        <View style={st.sep} />
        <StepHead n={2} title={s('lensStep2')} done={value.rx != null} shake={errorTick} />
        <View accessibilityRole="radiogroup" accessibilityLabel={s('lensStep2')} style={{ flexDirection: row, gap: 8, flexWrap: 'wrap' }}>
          {(['yes', 'later', 'no'] as const).map((k) => {
            const on = value.rx === k;
            return (
              <Pressable key={k} testID={`rx-${k}`} accessibilityLabel={ynLabel(k)} accessibilityRole="radio" accessibilityState={{ checked: on }}
                onPress={() => onChange(k === 'yes' ? { ...value, rx: 'yes' } : { ...value, rx: k, rxUri: null })}
                style={[st.yn, { flexDirection: row }, on && { backgroundColor: colors.black, borderColor: colors.black }]}>
                <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={18} color={on ? colors.card : colors.muted} />
                <Text style={{ fontFamily: font.bold, color: on ? colors.card : colors.text }}>{ynLabel(k)}</Text>
              </Pressable>
            );
          })}
        </View>
        {value.rx === 'no' && (
          <Pressable accessibilityRole="link" accessibilityLabel={s('noRxHelp')} onPress={() => nav.navigate('Booking')} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T style={{ fontSize: 14, color: colors.muted }}>{s('noRxHelp')} <Text style={{ fontFamily: font.bold, color: colors.black, textDecorationLine: 'underline' }}>{s('bookTest')}</Text></T>
          </Pressable>
        )}
      </>)}

      {value.rx === 'yes' && (
        <View accessibilityRole="radiogroup" style={{ flexDirection: row, gap: 8 }}>
          {(['photo', 'type'] as const).map((m) => {
            const on = (value.rxMode ?? 'photo') === m;
            const label = m === 'photo' ? (ar ? 'ارفع صورة الوصفة' : 'Upload a photo') : (ar ? 'أدخل القياسات' : 'Type the numbers');
            return (
              <Pressable key={m} testID={`rx-mode-${m}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label}
                onPress={() => onChange({ ...value, rxMode: m, manual: m === 'type' ? value.manual ?? emptyManualRx() : value.manual })}
                style={[st.yn, { flexDirection: row }, on && { borderColor: colors.red }]}>
                <Ionicons name={m === 'photo' ? 'camera-outline' : 'create-outline'} size={18} color={on ? colors.red : colors.muted} />
                <Text style={{ fontFamily: font.bold, color: on ? colors.red : colors.text }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {value.rx === 'yes' && value.rxMode === 'type' && (
        <ManualRxForm value={value.manual ?? emptyManualRx()} onChange={(m) => { noteRxPd(m); onChange({ ...value, manual: m }); }}
          issueField={error ? manualRxIssue(value.manual ?? emptyManualRx())?.field ?? null : null} />
      )}
      {value.rx === 'yes' && value.rxMode !== 'type' && (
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
      {value.rx === 'later' && (
        <Pressable accessibilityRole="button" onPress={() => { whatsapp(ar ? 'مرحباً، أرسل لكم وصفتي الطبية لطلب النظارة' : 'Hello, here is my prescription for my glasses order').catch(() => {}); }}
          accessibilityLabel={ar ? `أرسل الوصفة لاحقاً على واتساب ${CONTACT.hotlineDisplay}` : `Send the prescription later on WhatsApp ${CONTACT.hotlineDisplay}`}
          style={[st.note, { flexDirection: row }]}>
          <Ionicons name="logo-whatsapp" size={18} color={colors.success} />
          <T style={{ flex: 1, fontSize: 14 }}>{ar ? `أكمل الطلب الآن وأرسل الوصفة لاحقاً على واتساب \u2068${CONTACT.hotlineDisplay}\u2069 قبل تجهيز العدسات` : `Order now and send your prescription later on WhatsApp \u2068${CONTACT.hotlineDisplay}\u2069 before we make the lenses`}</T>
        </Pressable>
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
  lens: { minHeight: 56, borderWidth: 1.5, borderColor: colors.line, borderRadius: radius.sm, padding: 12, alignItems: 'center', gap: 12 },
  lensOn: { borderColor: colors.black, backgroundColor: colors.surfaceAlt },
  tag: { paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  tagTxt: { fontFamily: font.bold, fontSize: 11, color: colors.black },
  note: { alignItems: 'center', gap: 8, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, padding: 12 },
  err: { alignItems: 'center', gap: 8, backgroundColor: colors.redSoft, borderRadius: radius.sm, padding: 12 },
});

export const LensPicker = memo(LensPickerImpl);
