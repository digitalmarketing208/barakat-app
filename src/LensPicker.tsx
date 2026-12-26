import React, { memo, useEffect, useState } from 'react';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ActivityIndicator, Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { colors, font, gutter, radius } from './theme';
import type { RootParams } from './types';
import { getLang, useI18n } from './i18n';
import { useDir } from './discovery/dir';
import { AppBar, Button, IconButton, SizePill, T, TextLink } from './ui';
import { Product, fetchProduct, fetchProducts, money, sized } from './shopify';
import { whatsapp } from './links';
import { sText, useS } from './product/strings';
import { CONTACT, SITE, activeStore, feature, showInsuranceCheck } from './config';
import { currencyLabel } from './country/money';
import { ManualRx, emptyManualRx, manualRxIssue } from './rx/manualRx';
import { noteRxPd } from './tryon/pd';
import { ManualRxForm } from './rx/ManualRxForm';
import { Ic, Ban, Bar, BarTotal, IconDisc, Opt, OptTag, Pr, StepTop, WebTag } from './ui/new-b/kit';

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
  /** Bumps each time an incomplete add is attempted: the lens flow opens at the missing step. */
  errorTick?: number;
  /** The flow's last button adds frame + lens to the cart (the product page's own add, same lines and keys). */
  onAdd?: () => void | Promise<void>;
  /** Bumps to open the flow from an entry on the page (the "Add lenses" row). */
  openTick?: number;
  /** Render only the full-screen flow (the page draws its own "Add lenses" entry). */
  flowOnly?: boolean;
};

/** Display names for the lens packages in the design (title + English code). Cart values still use lensName(). */
const LENS_UI: Record<string, { ar: string; en: string; code: string; dAr: string; dEn: string }> = {
  'lens-addon-uv': { ar: 'عدسات طبية بحماية أساسية', en: 'Prescription lenses, basic protection', code: 'UV PROTECT', dAr: 'حماية أساسية من الأشعة فوق البنفسجية لكل يوم', dEn: 'Everyday UV protection' },
  'lens-addon-gamers': { ar: 'عدسات جيمرز', en: 'Gamers lenses', code: 'GAMERS', dAr: 'مصممة لجلسات الألعاب الطويلة', dEn: 'Made for long gaming sessions' },
  'lens-addon-blue-cut': { ar: 'حماية أكثر وضغط أعلى', en: 'More protection, thinner', code: 'BLUE CUT', dAr: 'تقليل إجهاد العين من شاشات الجوال والكمبيوتر', dEn: 'Less eye strain from phone and computer screens' },
  'lens-addon-night-driving': { ar: 'عدسات طبية بفلتر القيادة الليلية', en: 'Night-driving filter lenses', code: 'NIGHT DRIVE', dAr: 'يقلل الوهج من أضواء السيارات ليلاً', dEn: 'Less glare from headlights at night' },
};
export const lensUi = (l: Lens, lang: string) => {
  const u = LENS_UI[l.handle];
  const ar = lang === 'ar';
  return u ? { title: `${ar ? u.ar : u.en} \u2068(${u.code.replace(/ /g, "\u00A0")})\u2069`, desc: ar ? u.dAr : u.dEn, code: u.code } : { title: lensName(l, lang), desc: ar ? l.descAr : l.descEn, code: '' };
};

type Use = 'single' | 'progressive' | 'plano';
type Step = 1 | 2 | 3 | 'manual';

/** Frame shown at the top of the flow (photo, title, price). Read from the product the page already loaded. */
function useFrame(handle?: string) {
  const [p, setP] = useState<Product | null>(null);
  useEffect(() => {
    if (!handle) return;
    let alive = true;
    fetchProduct(handle, getLang() === 'ar' ? 'AR' : 'EN').then((x) => { if (alive) setP(x); }).catch(() => {});
    return () => { alive = false; };
  }, [handle]);
  return p;
}

function FrameRow({ p }: { p: Product | null }) {
  const { lang } = useI18n();
  const { row } = useDir();
  if (!p) return <View style={[st.frame, { height: 69 }]} />;
  const cur = currencyLabel(p.priceRange.minVariantPrice.currencyCode, lang === 'ar' ? 'ar' : 'en');
  return (
    <View style={[st.frame, { flexDirection: row }]} testID="lens-frame">
      <View style={st.thumb}>{p.featuredImage?.url ? <Image source={{ uri: sized(p.featuredImage.url, 200) }} style={{ width: '86%', height: '86%' }} contentFit="contain" /> : null}</View>
      <View style={{ flex: 1, gap: 4 }}>
        <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 14, lineHeight: 20, color: colors.ink, textAlign: lang === 'ar' ? 'right' : 'left', writingDirection: /[\u0600-\u06FF]/.test(p.title) ? 'rtl' : 'ltr' }}>{p.title}</Text>
        {p.mm ? <View style={{ flexDirection: row }}><SizePill mm={p.mm} /></View> : !!p.vendor && <T style={{ fontSize: 13, color: colors.muted }}>{p.vendor}</T>}
      </View>
      <Pr amount={money(p.priceRange.minVariantPrice).replace(/[^\d.]/g, '') || p.priceRange.minVariantPrice.amount} cur={cur} />
    </View>
  );
}

function LensFlow({ open, onClose, addons, value, onChange, productHandle, error, startAt, onAdd }: Props & { open: boolean; onClose: () => void; startAt: Step }) {
  const { lang } = useI18n();
  const { row } = useDir();
  const s = useS();
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const ar = lang === 'ar';
  const frame = useFrame(open ? productHandle : undefined);
  const [step, setStep] = useState<Step>(startAt);
  const [use, setUse] = useState<Use>(value.rx === 'no' ? 'plano' : 'single');
  const [mErr, setMErr] = useState(false);

  const list = allLenses().filter((l) => addons?.[l.handle] !== undefined).sort((a, b) => (addons?.[a.handle]?.price ?? 1e9) - (addons?.[b.handle]?.price ?? 1e9));
  const failed = !!addons && list.every((l) => !addons[l.handle]);
  const curCode = frame?.priceRange.minVariantPrice.currencyCode ?? activeStore().currency;
  const cur = currencyLabel(curCode, ar ? 'ar' : 'en');
  const framePrice = frame ? Number(frame.priceRange.minVariantPrice.amount) : 0;
  const lensPrice = value.lens ? addons?.[value.lens.handle]?.price ?? 0 : 0;
  const fmtN = (n: number) => (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, '');
  const total = fmtN(framePrice + (step === 1 ? 0 : lensPrice));
  const note = step === 1 || !value.lens ? (ar ? 'الإطار · اختر العدسات' : 'Frame · choose lenses') : ar ? `الإطار ${fmtN(framePrice)} + العدسات ${fmtN(lensPrice)}` : `Frame ${fmtN(framePrice)} + lenses ${fmtN(lensPrice)}`;
  const totalSteps = use === 'plano' ? 2 : 3;

  const pickRx = async () => {
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (!r.canceled && r.assets[0]) onChange({ ...value, rx: 'yes', rxMode: 'photo', rxUri: r.assets[0].uri });
    } catch { Alert.alert(s('photosFail')); }
  };
  const openSite = () => { if (productHandle) WebBrowser.openBrowserAsync(`${SITE.base}/products/${productHandle}`).catch(() => {}); };
  const back = () => { if (step === 'manual') setStep(3); else if (step === 3) setStep(2); else if (step === 2) setStep(1); else onClose(); };

  const next = () => {
    if (step === 1) {
      if (use === 'progressive') { onClose(); nav.navigate('Booking'); return; }
      if (use === 'plano') onChange({ ...value, rx: 'no', rxUri: null, rxMode: 'photo' });
      else if (value.rx === 'no') onChange({ ...value, rx: null });
      setStep(2); return;
    }
    // Last step: close the flow and add frame + lens with the page's add (value is already the page's lens state).
    const finish = () => { onClose(); if (onAdd) void onAdd(); };
    if (step === 2) {
      if (!value.lens) return;
      if (use === 'plano') { finish(); return; }
      setStep(3); return;
    }
    if (step === 'manual') {
      if (manualRxIssue(value.manual ?? emptyManualRx())) { setMErr(true); return; }
      finish(); return;
    }
    if (!lensError(value, lang)) finish();
  };
  const last = (step === 2 && use === 'plano') || step === 3 || step === 'manual';
  const nextLabel = step === 1 && use === 'progressive' ? (ar ? 'احجز فحصاً في الفرع' : 'Book in a branch')
    : last ? (onAdd ? (ar ? 'أضف إلى السلة' : 'Add to cart') : (ar ? 'تم' : 'Done')) : (ar ? 'التالي' : 'Next');
  const nextOff = (step === 2 && !value.lens) || (step === 3 && !!lensError(value, lang));

  const rxSel: 'photo' | 'type' | 'later' | 'test' | null = value.rx === 'yes' ? (value.rxMode === 'type' ? 'type' : 'photo') : value.rx === 'later' ? (value.rxUri === 'eye-test' ? 'test' : 'later') : null;

  return (
    <Modal visible={open} animationType="slide" presentationStyle="fullScreen" onRequestClose={back} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: colors.canvas, paddingTop: insets.top }} testID="lens-flow">
        <AppBar title={s('lensTitle')} onBack={back} right={<IconButton name="x" onPress={onClose} label={ar ? 'إغلاق' : 'Close'} testID="lens-close" />} />
        {step !== 'manual' ? <FrameRow p={frame} /> : null}
        <ScrollView contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          {step === 1 && (<>
            <StepTop step={1} total={totalSteps} title={ar ? 'لماذا تحتاج النظارة؟' : 'What do you need the glasses for?'} sub={ar ? 'العدسات تُختار قبل الوصفة. اختيار واحد يكفي' : 'Lenses come before the prescription. One choice is enough'} />
            <View accessibilityRole="radiogroup" style={st.opts}>
              <Opt testID="lens-use-single" on={use === 'single'} onPress={() => setUse('single')} title={ar ? 'نظر واحد' : 'Single vision'} desc={ar ? 'للبعد أو للقرب. الأكثر شيوعاً' : 'For distance or reading. The most common'} />
              <Opt testID="lens-use-progressive" on={use === 'progressive'} onPress={() => setUse('progressive')} title={ar ? 'متعددة البؤر (بروجرسيف)' : 'Progressive'}
                side={<OptTag on={use === 'progressive'} text={ar ? 'متوفرة في الفروع' : 'In branches'} />} desc={ar ? 'للبعد والقرب في عدسة واحدة. تُطلب وتُقاس في الفرع' : 'Distance and near in one lens. Ordered and measured in a branch'} />
              <Opt testID="lens-use-plano" on={use === 'plano'} onPress={() => setUse('plano')} title={ar ? 'بدون قوة' : 'No power'} desc={ar ? 'عدسات شفافة للحماية أو للمظهر' : 'Clear lenses for protection or style'} />
            </View>
            <View style={{ paddingHorizontal: gutter, marginTop: 16 }}>
              <Ban icon="chat" text={ar ? `غير متأكد؟ راسلنا على واتساب \u2068${CONTACT.hotlineDisplay}\u2069` : `Not sure? Message us on WhatsApp \u2068${CONTACT.hotlineDisplay}\u2069`}
                onPress={() => { whatsapp(ar ? 'مرحباً، أحتاج مساعدة في اختيار العدسات' : 'Hello, I need help choosing lenses').catch(() => {}); }} />
            </View>
          </>)}

          {step === 2 && (<>
            <StepTop step={2} total={totalSteps} title={ar ? 'اختر باقة العدسات' : 'Choose your lens package'} extra={<WebTag text={ar ? 'حصري أونلاين' : 'Online exclusive'} />}
              sub={use === 'plano' ? (ar ? 'بدون قوة · السعر للزوج' : 'No power · price per pair') : (ar ? 'نظر واحد · السعر للزوج' : 'Single vision · price per pair')} />
            {!addons && <View style={st.loading}><ActivityIndicator color={colors.red} /></View>}
            {failed && (
              <View style={{ gap: 8, paddingHorizontal: gutter, marginTop: 16 }}>
                <Ban icon="alert" tone="warn" text={s('lensLoadFail')} />
                {productHandle ? <Button variant="secondary" icon="globe-outline" title={s('openSite')} onPress={openSite} /> : null}
              </View>
            )}
            {addons && !failed && (
              <View accessibilityRole="radiogroup" accessibilityLabel={s('lensStep1')} style={st.opts}>
                {list.map((l) => {
                  const a = addons[l.handle];
                  const on = value.lens?.handle === l.handle;
                  const u = lensUi(l, lang);
                  return (
                    <Opt key={l.handle} testID="lens-option" on={on} disabled={!a} onPress={() => onChange({ ...value, lens: l })} title={u.title} desc={u.desc}
                      label={`${u.title}${a ? `, ${a.price} ${cur}` : ''}. ${u.desc}`}
                      side={a ? <Pr amount={fmtN(a.price)} cur={cur} color={on ? '#FFFFFF' : colors.ink} /> : null}>
                      {RECOMMENDED_LENS === l.handle ? <View style={{ flexDirection: row, marginTop: 6 }}><OptTag on={on} text={s('lensPopular')} /></View> : null}
                    </Opt>
                  );
                })}
                <TextLink tone="black" title={s('lensDiff')} onPress={() => { onClose(); nav.navigate('LensGuide'); }} />
              </View>
            )}
          </>)}

          {step === 3 && (<>
            <StepTop step={3} total={3} title={ar ? 'وصفتك الطبية' : 'Your prescription'} sub={ar ? 'الوصفة لا توقف طلبك. اختر ما يناسبك' : 'Your prescription never holds up your order. Pick what suits you'} />
            <View accessibilityRole="radiogroup" style={st.opts}>
              <Opt testID="rx-yes" on={rxSel === 'photo'} icon="upload" onPress={() => { void pickRx(); }} title={value.rxUri && rxSel === 'photo' ? s('rxAttached') : (ar ? 'ارفع صورة الوصفة' : 'Upload a photo of it')}
                desc={ar ? 'صورة واضحة من الجوال تكفي' : 'A clear phone photo is enough'}>
                {rxSel === 'photo' && value.rxUri ? <Image source={value.rxUri} style={st.rxImg} contentFit="cover" /> : null}
              </Opt>
              <Opt testID="rx-mode-type" on={rxSel === 'type'} icon="edit" onPress={() => { onChange({ ...value, rx: 'yes', rxMode: 'type', rxUri: null, manual: value.manual ?? emptyManualRx() }); setStep('manual'); }}
                title={ar ? 'أدخل القياسات' : 'Type the numbers'} desc={ar ? 'يمين ويسار: SPH و CYL و AXIS و PD' : 'Right and left: SPH, CYL, AXIS and PD'} />
              <Opt testID="rx-later" on={rxSel === 'later'} icon="clock" onPress={() => onChange({ ...value, rx: 'later', rxUri: null })} title={ar ? 'أرسلها لاحقاً' : 'Send it later'}
                desc={ar ? 'أكمل طلبك الآن وأرسل الوصفة عبر واتساب أو من حسابك. نبدأ التصنيع عند استلامها' : 'Order now and send the prescription on WhatsApp or from your account. We start making the lenses when it arrives'}>
                {rxSel === 'later' ? (
                  <Pressable onPress={() => { whatsapp(ar ? 'مرحباً، أرسل لكم وصفتي الطبية لطلب النظارة' : 'Hello, here is my prescription for my glasses order').catch(() => {}); }} accessibilityRole="button" style={{ flexDirection: row, marginTop: 8 }}>
                    <OptTag on text={CONTACT.hotlineDisplay} icon="chat" />
                  </Pressable>
                ) : null}
              </Opt>
              <Opt testID="rx-test" on={rxSel === 'test'} icon="eye" onPress={() => onChange({ ...value, rx: 'later', rxUri: 'eye-test' })} title={ar ? 'افحص نظرك مجاناً في الفرع' : 'Free eye test in a branch'}
                desc={ar ? 'احجز موعداً ونكمل طلبك بنتيجة الفحص' : 'Book a slot and we complete your order with the result'}>
                {rxSel === 'test' ? <Pressable onPress={() => { onClose(); nav.navigate('Booking'); }} accessibilityRole="button" style={{ flexDirection: row, marginTop: 8 }}><OptTag on text={s('bookTest')} icon="cal" /></Pressable> : null}
              </Opt>
            </View>
            {!!error && lensError(value, lang) ? <View style={{ paddingHorizontal: gutter, marginTop: 12 }}><Ban icon="alert" tone="warn" text={error} /></View> : null}
            {rxSel === 'photo' ? <View style={{ paddingHorizontal: gutter, marginTop: 12 }}><Ban icon="chat" text={s('rxViaWa')} /></View> : null}
          </>)}

          {step === 'manual' && (<>
            <StepTop step={3} total={3} title={ar ? 'أدخل قياسات الوصفة' : 'Enter your prescription'} sub={ar ? 'انقلها كما هي مكتوبة في وصفتك' : 'Copy them exactly as written on your prescription'} />
            <View style={{ paddingHorizontal: gutter, marginTop: 16 }}>
              <ManualRxForm value={value.manual ?? emptyManualRx()} onChange={(m) => { setMErr(false); noteRxPd(m); onChange({ ...value, rx: 'yes', rxMode: 'type', manual: m }); }}
                issueField={mErr || error ? manualRxIssue(value.manual ?? emptyManualRx())?.field ?? null : null} />
            </View>
          </>)}
        </ScrollView>
        <Bar pad={insets.bottom}>
          <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
            <BarTotal label={ar ? 'الإجمالي' : 'Total'} amount={total} cur={cur} note={note} />
            <Button testID="lens-next" title={nextLabel} onPress={next} disabled={nextOff} style={{ minWidth: 164 }} />
          </View>
        </Bar>
      </View>
    </Modal>
  );
}

function LensPickerImpl(props: Props) {
  const { addons, value, error, errorTick, openTick, flowOnly } = props;
  const { lang } = useI18n();
  const { row } = useDir();
  const s = useS();
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const ar = lang === 'ar';
  const [open, setOpen] = useState(false);
  const [startAt, setStartAt] = useState<Step>(1);
  const [run, setRun] = useState(0); // remounts the flow at its start step each time it opens
  // The page's add button with an incomplete choice opens the flow at the missing step (state adjusted while rendering).
  const [seenTick, setSeenTick] = useState(errorTick);
  if (errorTick !== seenTick) {
    setSeenTick(errorTick);
    if (errorTick) { setStartAt(value.lens ? (value.rx === 'yes' && value.rxMode === 'type' ? 'manual' : 3) : 1); setRun((n) => n + 1); setOpen(true); }
  }
  const cur = currencyLabel(activeStore().currency, ar ? 'ar' : 'en');
  const prices = Object.values(addons ?? {}).map((a) => a?.price).filter((n): n is number => typeof n === 'number');
  const from = prices.length ? Math.min(...prices) : null;
  const done = !lensError(value, lang);
  const rxLine = value.rx === 'yes' ? (value.rxMode === 'type' ? (ar ? 'الوصفة: مُدخلة يدوياً' : 'Prescription: typed in') : (ar ? 'الوصفة: صورة' : 'Prescription: photo'))
    : value.rx === 'later' ? (value.rxUri === 'eye-test' ? (ar ? 'الوصفة: بعد فحص النظر في الفرع' : 'Prescription: after a branch eye test') : (ar ? 'الوصفة: أرسلها لاحقاً' : 'Prescription: send later'))
      : value.rx === 'no' ? (ar ? 'بدون قوة' : 'No power') : null;
  const go = () => { setStartAt(value.lens ? (value.rx ? 3 : 2) : 1); setRun((n) => n + 1); setOpen(true); };
  // An entry on the page ("Add lenses") opens the flow where the choice stands.
  const [seenOpen, setSeenOpen] = useState(openTick);
  if (openTick !== seenOpen) { setSeenOpen(openTick); if (openTick) go(); }
  if (flowOnly) return <LensFlow key={run} {...props} open={open} onClose={() => setOpen(false)} startAt={startAt} />;
  return (
    <View style={st.sum} testID="lens-summary">
      <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
        <IconDisc name="glasses" size={44} />
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: font.bold, fontSize: 16, color: colors.ink }}>{value.lens ? lensUi(value.lens, lang).title : s('lensTitle')}</T>
          <T style={{ fontSize: 13, color: colors.muted }}>{value.lens ? rxLine ?? s('lensStep2') : from != null ? (ar ? `العدسات الطبية من ${from} ${cur} · حصري أونلاين` : `Prescription lenses from ${cur} ${from} · online exclusive`) : s('lensStep1')}</T>
        </View>
        {done ? <Ic name="check" size={22} color={colors.success} /> : null}
      </View>
      <Button testID="lens-open" small variant={done ? 'secondary' : 'primary'} title={done ? (ar ? 'تعديل العدسات' : 'Edit lenses') : value.lens ? s('needRxBtn') : (ar ? 'اختر العدسات' : 'Choose lenses')} onPress={go} />
      {!!error && !open && (
        <View testID="lens-error" accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ flexDirection: row, gap: 8, alignItems: 'center' }}>
          <Ic name="alert" size={18} color={colors.red} />
          <T style={{ flex: 1, fontSize: 14, fontFamily: font.bold, color: colors.red }}>{error}</T>
        </View>
      )}
      {feature('insurance') && showInsuranceCheck ? (
        <TextLink tone="black" title={ar ? 'تدفع بالتأمين؟ تحقق من تغطيتك' : 'Paying with insurance? Check your cover'} onPress={() => nav.navigate('Insurance')} />
      ) : null}
      <LensFlow key={run} {...props} open={open} onClose={() => setOpen(false)} startAt={startAt} />
    </View>
  );
}

const st = StyleSheet.create({
  sum: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 12, marginTop: 8 },
  frame: { alignItems: 'center', gap: 12, paddingHorizontal: gutter, paddingVertical: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  thumb: { width: 64, height: 48, borderRadius: 10, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  opts: { gap: 8, paddingHorizontal: gutter, marginTop: 16 },
  loading: { minHeight: 120, alignItems: 'center', justifyContent: 'center' },
  rxImg: { width: 56, height: 56, borderRadius: 8, marginTop: 8 },
});

export const LensPicker = memo(LensPickerImpl);
