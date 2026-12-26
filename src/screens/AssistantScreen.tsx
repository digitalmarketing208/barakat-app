/* eslint-disable react-hooks/purity, react-hooks/refs, react-hooks/set-state-in-effect -- message objects are built in event handlers (send, quick replies), not during render */
// Barakat assistant chat (2.5.0, designs app 59–63): welcome + quick replies, product card, branch stock answer,
// handover to WhatsApp 800 124 8882 with a summary, and the off-hours note (team Sat–Thu 9am–6pm).
// It runs in the app (no bot HTTP endpoint is deployed): fixed "no promises" copy + live Storefront data. It never shows
// a price (the product page does), never confirms stock, and never gives a reply time or delivery date.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { hasTryOn, useTryOnIndex } from '../tryon/index';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '../kit/Ion';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { useDir } from '../discovery/dir';
import { T } from '../ui';
import { Icon } from '../kit/Icon';
import type { RootParams } from '../types';
import { Product, fetchProduct, fetchProducts, sized } from '../shopify';
import { CONTACT, PHOTO_SEARCH, showInsuranceCheck, feature } from '../config';
import { callHotline, waUrl } from '../links';
import { tint } from '../product/tint';
import { isFrameKind, productKind } from '../catalog';
import { fetchBranchStock } from '../branchStock/api';
import { BranchAvail, branchesWith, rowCity, rowName, updLabel, reserveTryText } from '../branchStock/data';
import { Intent, WA_TEXT, handoverText, hoursText, intentOf, say, searchQuery, teamOpen } from '../assistant/logic';

const MAROON = colors.red; // assistant header: the one red (owner rule 23 Dec: no maroon)
type L = 'ar' | 'en';
type Msg =
  | { id: number; from: 'me'; text: string; at: number }
  | { id: number; from: 'bot'; text: string; at: number }
  | { id: number; from: 'bot'; kind: 'quick' }
  | { id: number; from: 'bot'; kind: 'product'; p: Product; at: number }
  | { id: number; from: 'bot'; kind: 'stock'; p: Product; list: BranchAvail[]; upd: string }
  | { id: number; from: 'bot'; kind: 'handover'; topic: string; last?: string }
  | { id: number; from: 'bot'; kind: 'offhours' }
  | { id: number; from: 'bot'; kind: 'actions'; actions: { label: string; icon: keyof typeof Ionicons.glyphMap; run: () => void }[] };

let seq = 1;
const time = (at: number) => { const d = new Date(at + 3 * 3600 * 1000); return `${d.getUTCHours()}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };

export default function AssistantScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  useTryOnIndex();
  const params = useRoute<RouteProp<RootParams, 'Assistant'>>().params;
  const { lang: lg } = useI18n();
  const lang = lg as L;
  const { row, back } = useDir();
  const insets = useSafeAreaInsets();
  const open = useMemo(() => teamOpen(), []);
  const [msgs, setMsgs] = useState<Msg[]>(() => [
    { id: seq++, from: 'bot', text: say('welcome', lang), at: Date.now() },
    { id: seq++, from: 'bot', text: say('ask', lang), at: Date.now() },
    { id: seq++, from: 'bot', kind: 'quick' },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const last = useRef<Product | null>(null);
  const history = useRef<string[]>([]);
  const scroll = useRef<ScrollView>(null);
  const push = (...m: Msg[]) => setMsgs((x) => [...x, ...m]);
  const bot = (text: string): Msg => ({ id: seq++, from: 'bot', text, at: Date.now() });
  useEffect(() => { setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 80); }, [msgs.length]);

  const openWa = (text: string) => { Linking.openURL(waUrl(text)).catch(() => {}); };
  const topicOf = () => (last.current ? `${lang === 'ar' ? 'توفر' : 'Availability of'} ${last.current.title}` : history.current.slice(-1)[0] ?? (lang === 'ar' ? 'استفسار' : 'Question'));

  const handover = () => {
    if (!open) { push({ id: seq++, from: 'bot', kind: 'offhours' }); return; }
    push(bot(say('handover', lang)), { id: seq++, from: 'bot', kind: 'handover', topic: topicOf(), last: last.current?.title });
  };
  const showStock = async (p: Product) => {
    setBusy(true);
    const stock = await fetchBranchStock(p.handle);
    setBusy(false);
    const v = p.variants.find((x) => x.availableForSale) ?? p.variants[0];
    const map = v && stock ? stock[v.id] : null;
    const list = branchesWith(map);
    if (!list.length) {
      push(bot(say('stockNo', lang)), { id: seq++, from: 'bot', kind: 'actions', actions: [{ label: lang === 'ar' ? 'أكّد التوفر عبر واتساب' : 'Confirm on WhatsApp', icon: 'logo-whatsapp', run: () => openWa(reserveTryText({ lang, title: p.title, variant: v?.title, sku: v?.sku, branch: null })) }] });
      return;
    }
    push({ id: seq++, from: 'bot', kind: 'stock', p, list, upd: updLabel(map?.upd, lang) });
  };
  const search = async (text: string) => {
    const q = searchQuery(text);
    if (!q) { push(bot(say('notFound', lang))); return; }
    setBusy(true);
    try {
      const r = await fetchProducts({ query: `${q} AND available_for_sale:true`, first: 4, lang: lang === 'ar' ? 'AR' : 'EN' });
      const p = r.products[0];
      if (!p) { push(bot(say('notFound', lang)), { id: seq++, from: 'bot', kind: 'actions', actions: [{ label: lang === 'ar' ? 'كلّم موظف على واتساب' : 'Talk to a person on WhatsApp', icon: 'logo-whatsapp', run: handover }] }); return; }
      last.current = p;
      push(bot(say('found', lang)), { id: seq++, from: 'bot', kind: 'product', p, at: Date.now() });
    } catch { push(bot(say('notFound', lang))); } finally { setBusy(false); }
  };
  const route = async (intent: Intent, text: string) => {
    switch (intent) {
      case 'handover': return handover();
      case 'booking': push(bot(say('openScreen', lang))); return nav.navigate('Booking');
      case 'insurance':
        push(bot(say('openScreen', lang)));
        if (feature('insurance') && showInsuranceCheck) return nav.navigate('Insurance');
        return openWa(lang === 'ar' ? 'أبغى أتحقق من التأمين' : 'I would like to check my insurance');
      case 'track': push(bot(say('openScreen', lang))); return nav.navigate('OrderTrack');
      case 'branches': return last.current ? showStock(last.current) : push(bot(say('pickProduct', lang)));
      case 'lens': return push(bot(say('lens', lang)), { id: seq++, from: 'bot', kind: 'actions', actions: [
        { label: lang === 'ar' ? 'دليل العدسات' : 'Lens guide', icon: 'book-outline', run: () => nav.navigate('LensGuide') },
        { label: lang === 'ar' ? 'أكمل على واتساب' : 'Continue on WhatsApp', icon: 'logo-whatsapp', run: () => openWa(WA_TEXT.lens[lang]) }] });
      case 'photo': return camera();
      default: return search(text);
    }
  };
  const send = (text: string, intent?: Intent) => {
    const t = text.trim();
    if (!t || busy) return;
    history.current.push(t);
    push({ id: seq++, from: 'me', text: t, at: Date.now() });
    setInput('');
    void route(intent ?? intentOf(t), t);
  };
  const camera = () => {
    if (PHOTO_SEARCH) { nav.navigate('PhotoSearch'); return; }
    push(bot(say('photo', lang)), { id: seq++, from: 'bot', kind: 'actions', actions: [{ label: lang === 'ar' ? 'أرسل الصورة على واتساب' : 'Send the photo on WhatsApp', icon: 'logo-whatsapp', run: () => openWa(WA_TEXT.photo[lang]) }] });
  };
  // Opened from a product page ("availability in branches") or with a handover request.
  useEffect(() => {
    if (params?.topic === 'handover') handover();
    if (params?.handle) fetchProduct(params.handle, lang === 'ar' ? 'AR' : 'EN').then((p) => { if (p) { last.current = p; if (params.topic === 'stock') void showStock(p); } }).catch(() => {});
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const quick: { icon: keyof typeof Ionicons.glyphMap; ar: string; en: string; intent: Intent }[] = [
    { icon: 'eye-outline', ar: 'حجز فحص نظر', en: 'Book an eye test', intent: 'booking' },
    { icon: 'shield-checkmark-outline', ar: 'التحقق من التأمين', en: 'Check insurance', intent: 'insurance' },
    { icon: 'location-outline', ar: 'الفروع والتوفر', en: 'Branches & stock', intent: 'branches' },
    { icon: 'cube-outline', ar: 'تتبّع طلبي', en: 'Track my order', intent: 'track' },
    { icon: 'glasses-outline', ar: 'نصيحة في العدسات', en: 'Lens advice', intent: 'lens' },
  ];

  const bubble = (m: Msg) => {
    if ('text' in m) {
      const me = m.from === 'me';
      return (
        <View key={m.id} style={[st.bubble, me ? st.me : st.bot, { alignSelf: me ? (row === 'row' ? 'flex-end' : 'flex-start') : (row === 'row' ? 'flex-start' : 'flex-end') }]}>
          <T style={{ fontSize: 15, lineHeight: 24, color: me ? colors.onBrand : colors.ink }}>{m.text}</T>
        </View>
      );
    }
    if (m.kind === 'quick') {
      return (
        <View key={m.id} style={{ gap: 10 }}>
          <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 10 }}>
            {quick.map((q) => (
              <Pressable key={q.intent} testID={`bot-quick-${q.intent}`} onPress={() => send(q[lang], q.intent)} accessibilityRole="button" style={[st.quick, { flexDirection: row }]}>
                <Ionicons name={q.icon} size={18} color={colors.ink} />
                <Text style={st.quickTxt}>{q[lang]}</Text>
              </Pressable>
            ))}
          </View>
          <T style={{ color: colors.muted, fontSize: 14 }}>{say('hint', lang)}</T>
        </View>
      );
    }
    if (m.kind === 'product') {
      const p = m.p;
      const frame = isFrameKind(productKind(p));
      return (
        <View key={m.id} testID="bot-product" style={st.card}>
          <View style={[st.okPill, { flexDirection: row, alignSelf: row === 'row' ? 'flex-start' : 'flex-end' }]}><Ionicons name="checkmark" size={14} color={colors.success} /><Text style={st.okTxt}>{say('onlineOk', lang)}</Text></View>
          <Pressable onPress={() => nav.navigate('Product', { handle: p.handle })} accessibilityRole="link" style={{ flexDirection: row, gap: 12, alignItems: 'center' }}>
            {!!p.featuredImage?.url && <Image source={{ uri: sized(p.featuredImage.url, 240) }} style={st.pImg} contentFit="contain" />}
            <View style={{ flex: 1 }}>
              <T style={{ color: colors.muted, fontSize: 12, fontFamily: font.bold }}>{p.vendor}</T>
              <T style={{ fontFamily: font.bold, fontSize: 16 }} numberOfLines={2}>{p.title}</T>
              <T style={{ color: colors.muted, fontSize: 12 }}>{say('checkedAt', lang, { t: time(m.at) })}</T>
            </View>
          </Pressable>
          <Pressable testID="bot-product-open" onPress={() => nav.navigate('Product', { handle: p.handle })} accessibilityRole="button" style={st.primary}>
            <Text style={st.primaryTxt}>{say('priceOnPage', lang)}</Text>
          </Pressable>
          <View style={{ flexDirection: row, gap: 8, flexWrap: 'wrap' }}>
            {frame && hasTryOn(p.handle) && <Chip label={lang === 'ar' ? 'جرّبها على وجهك' : 'Try it on'} onPress={() => nav.navigate('TryOn', { handle: p.handle })} />}
            <Chip label={lang === 'ar' ? 'التوفر في الفروع' : 'Branch availability'} onPress={() => send(lang === 'ar' ? 'التوفر في الفروع' : 'Branch availability', 'branches')} />
            <Chip label={lang === 'ar' ? 'نظارات مشابهة' : 'Similar frames'} onPress={() => nav.navigate('Tabs', { screen: 'Shop', params: { query: p.productType } })} />
          </View>
        </View>
      );
    }
    if (m.kind === 'stock') {
      const v = m.p.variants.find((x) => x.availableForSale) ?? m.p.variants[0];
      return (
        <View key={m.id} testID="bot-stock" style={st.card}>
          <T style={{ fontSize: 15, lineHeight: 24 }}>{say('stockIntro', lang, { d: m.upd || '-', n: m.list.length })}</T>
          {m.list.slice(0, 3).map((b) => (
            <View key={b.code} style={[st.bRow, { flexDirection: row }]}>
              <View style={{ flex: 1 }}><T style={{ fontFamily: font.bold }}>{rowName(b.row, lang)}</T><T style={{ color: colors.muted, fontSize: 12 }}>{rowCity(b.row, lang)}</T></View>
              <View style={[st.pill, { backgroundColor: b.band === 2 ? tint.successSoft : tint.amberSoft }]}><Text style={{ fontFamily: font.bold, fontSize: 12, color: b.band === 2 ? colors.success : colors.warn }}>{b.band === 2 ? (lang === 'ar' ? 'متوفر' : 'Available') : (lang === 'ar' ? 'كمية محدودة' : 'Limited')}</Text></View>
            </View>
          ))}
          <View style={[st.warn, { flexDirection: row }]}><Ionicons name="information-circle-outline" size={18} color={colors.warn} /><T style={{ flex: 1, fontSize: 13 }}>{say('stockWarn', lang)}</T></View>
          <Pressable testID="bot-stock-reserve" onPress={() => openWa(reserveTryText({ lang, title: m.p.title, variant: v?.title, sku: v?.sku, branch: m.list[0]?.row }))} accessibilityRole="button" style={[st.primary, { flexDirection: row, gap: 8 }]}>
            <Ionicons name="logo-whatsapp" size={18} color={colors.onBrand} /><Text style={st.primaryTxt}>{lang === 'ar' ? 'أرسل طلب حجز للتجربة' : 'Send a reserve-to-try request'}</Text>
          </Pressable>
          <Chip label={`${lang === 'ar' ? 'كل الفروع' : 'All branches'} · ${m.list.length}`} onPress={() => nav.navigate('Product', { handle: m.p.handle })} />
        </View>
      );
    }
    if (m.kind === 'handover') {
      const text = handoverText({ lang, topic: m.topic, lastShown: m.last, history: history.current });
      return (
        <View key={m.id} testID="bot-handover" style={st.card}>
          <T style={{ fontFamily: font.bold }}>{lang === 'ar' ? 'ملخص يُرسل للفريق' : 'Summary sent to the team'}</T>
          <Kv k={lang === 'ar' ? 'الموضوع' : 'Topic'} v={m.topic} />
          {!!m.last && <Kv k={lang === 'ar' ? 'آخر ما عُرض' : 'Last shown'} v={m.last} />}
          <Kv k={lang === 'ar' ? 'لا يُرسل' : 'Not sent'} v={lang === 'ar' ? 'صور أو بيانات دفع' : 'Photos or payment details'} />
          <Pressable testID="bot-handover-wa" onPress={() => openWa(text)} accessibilityRole="button" style={[st.wa, { flexDirection: row }]}>
            <Ionicons name="logo-whatsapp" size={22} color={colors.onBrand} />
            <View style={{ flex: 1 }}>
              <Text style={st.primaryTxt}>{lang === 'ar' ? 'أكمل مع موظف على واتساب' : 'Continue with a person on WhatsApp'}</Text>
              <Text style={{ color: colors.onBrandSoft, fontFamily: font.regular, fontSize: 12 }}>{lang === 'ar' ? 'واتساب نظارات البركات' : 'WhatsApp نظارات البركات'} <Text style={{ writingDirection: 'ltr' }}>{CONTACT.hotlineDisplay || '800 124 8882'}</Text></Text>
            </View>
          </Pressable>
          <T style={{ color: colors.muted, fontSize: 13 }}>{say('teamHours', lang, { h: hoursText(lang) })}</T>
        </View>
      );
    }
    if (m.kind === 'offhours') {
      return (
        <View key={m.id} testID="bot-offhours" style={{ gap: 10 }}>
          <View style={[st.bubble, st.bot]}><T style={{ fontSize: 16, lineHeight: 26 }}>{say('offhours', lang, { h: hoursText(lang) })}</T></View>
          <View style={[st.bubble, st.bot]}><T style={{ fontSize: 15, lineHeight: 26 }}>{say('offCan', lang)}</T></View>
          <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
            <Chip label={lang === 'ar' ? 'حالة طلبي' : 'My order status'} onPress={() => nav.navigate('OrderTrack')} />
            <Chip label={lang === 'ar' ? 'سجّل طلبي للفريق' : 'Log my request'} onPress={() => openWa(`${WA_TEXT.log[lang]}\n${handoverText({ lang, topic: topicOf(), lastShown: last.current?.title, history: history.current })}`)} />
            <Chip label={lang === 'ar' ? 'الفروع القريبة' : 'Nearby branches'} onPress={() => nav.navigate('Branches')} />
          </View>
          <T style={{ color: colors.muted, fontSize: 13 }}>{say('offNo', lang)}</T>
        </View>
      );
    }
    return (
      <View key={m.id} style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
        {m.actions.map((a) => <Chip key={a.label} label={a.label} icon={a.icon} onPress={a.run} />)}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={[st.head, { paddingTop: insets.top + 8, flexDirection: row }]}>
        <Pressable onPress={() => nav.goBack()} accessibilityRole="button" accessibilityLabel={lang === 'ar' ? 'رجوع' : 'Back'} style={st.headBtn}>
          <Ionicons name={back === 'chevron-forward' ? 'arrow-forward' : 'arrow-back'} size={26} color={colors.onBrand} />
        </Pressable>
        <View style={st.avatar}><Icon name="bot" size={24} color={MAROON} /></View>
        <View style={{ flex: 1 }}>
          <Text style={st.headTitle}>{lang === 'ar' ? 'مساعد البركات' : 'Barakat assistant'}</Text>
          <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
            <View style={[st.dot, { backgroundColor: open ? '#2ECC71' : colors.gold }]} />
            <Text style={st.headSub}>{lang === 'ar' ? (open ? 'مساعد آلي · متاح الآن' : 'مساعد آلي · الفريق خارج الدوام الآن') : (open ? 'Automated · available now' : 'Automated · the team is off now')}</Text>
          </View>
        </View>
        {!!CONTACT.hotline && (
          <Pressable onPress={() => { callHotline().catch(() => {}); }} accessibilityRole="button" accessibilityLabel={lang === 'ar' ? 'اتصل بالخط الساخن' : 'Call the hotline'} style={st.headBtn}>
            <Ionicons name="call-outline" size={24} color={colors.onBrand} />
          </Pressable>
        )}
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={{ padding: 16, gap: 12 }} keyboardShouldPersistTaps="handled">
          <View style={st.day}><T style={{ color: colors.muted, fontSize: 13 }}>{lang === 'ar' ? 'اليوم' : 'Today'}</T></View>
          {!open && <View style={st.day}><T style={{ color: colors.muted, fontSize: 12 }}>{lang === 'ar' ? 'خدمة العملاء خارج الدوام' : 'Customer service is off now'}</T></View>}
          {msgs.map(bubble)}
          {busy && <View style={[st.bubble, st.bot]}><T style={{ color: colors.muted }}>…</T></View>}
        </ScrollView>
        <View style={[st.bar, { paddingBottom: insets.bottom + 8 }]}>
          <View style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
            <Pressable testID="bot-camera" onPress={camera} accessibilityRole="button" accessibilityLabel={lang === 'ar' ? 'ابحث بالصورة' : 'Search by photo'} style={st.iconBtn}>
              <Ionicons name="camera-outline" size={26} color={colors.text} />
            </Pressable>
            <TextInput testID="bot-input" value={input} onChangeText={setInput} onSubmitEditing={() => send(input)} returnKeyType="send" placeholder={lang === 'ar' ? 'اكتب رسالتك' : 'Type your message'}
              placeholderTextColor={colors.muted} style={[st.input, { textAlign: lang === 'ar' ? 'right' : 'left' }]} maxLength={300} />
            <Pressable testID="bot-send" onPress={() => send(input)} accessibilityRole="button" accessibilityLabel={lang === 'ar' ? 'إرسال' : 'Send'} style={st.send}>
              <Icon name="send" size={22} color={colors.onBrand} flip={lang === 'ar'} />
            </Pressable>
          </View>
          <T style={{ color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 6 }}>{say('footer', lang)}</T>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Chip({ label, onPress, icon }: { label: string; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap }) {
  const { row } = useDir();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[st.quick, { flexDirection: row, minHeight: 44 }]}>
      {!!icon && <Ionicons name={icon} size={18} color={colors.text} />}
      <Text style={st.quickTxt}>{label}</Text>
    </Pressable>
  );
}
function Kv({ k, v }: { k: string; v: string }) {
  const { row } = useDir();
  return (
    <View style={{ flexDirection: row, gap: 8, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: 8 }}>
      <T style={{ color: colors.muted, width: 96 }}>{k}</T><T style={{ flex: 1 }}>{v}</T>
    </View>
  );
}

const st = StyleSheet.create({
  head: { backgroundColor: MAROON, alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingBottom: 14 },
  headBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  avatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  headTitle: { fontFamily: font.black, fontSize: 18, color: colors.onBrand },
  headSub: { fontFamily: font.regular, fontSize: 13, color: colors.onBrandSoft },
  dot: { width: 9, height: 9, borderRadius: 5 },
  day: { alignSelf: 'center', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 1 },
  bubble: { maxWidth: '86%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10 },
  bot: { backgroundColor: colors.stage, borderRadius: 18 },
  me: { backgroundColor: colors.ink },
  quick: { alignItems: 'center', gap: 6, height: 40, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.ink, backgroundColor: colors.card },
  quickTxt: { fontFamily: font.regular, fontSize: 14, color: colors.ink },
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 14, gap: 10, backgroundColor: colors.card, maxWidth: '92%' },
  okPill: { alignItems: 'center', gap: 4, backgroundColor: tint.successSoft, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2 },
  okTxt: { fontFamily: font.bold, fontSize: 12, color: colors.success },
  pImg: { width: 96, height: 72, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt },
  primary: { minHeight: 48, borderRadius: 14, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  primaryTxt: { fontFamily: font.bold, fontSize: 15, color: colors.onBrand },
  bRow: { alignItems: 'center', gap: 8, minHeight: 48, borderTopWidth: 1, borderTopColor: colors.line },
  pill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2 },
  warn: { gap: 8, alignItems: 'flex-start', backgroundColor: tint.amberSoft, borderRadius: radius.sm, padding: 10 },
  wa: { alignItems: 'center', gap: 10, minHeight: 56, borderRadius: 14, backgroundColor: colors.red, paddingHorizontal: 14, paddingVertical: 8 },
  bar: { borderTopWidth: 1, borderTopColor: colors.line, paddingHorizontal: 12, paddingTop: 10, backgroundColor: colors.bg },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, height: 44, borderRadius: radius.pill, backgroundColor: colors.stage, paddingHorizontal: 18, fontFamily: font.regular, fontSize: 16, color: colors.text },
  send: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
});
