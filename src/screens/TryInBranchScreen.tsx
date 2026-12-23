// "Try it in branch" (2.5.0, design app 25). Best-selling branch models without photos on the site, from the shop metafield
// barakat.try_in_branch (same feed as the website page), plus the product the shopper came from (product-page button).
// Reserve = WhatsApp 800 124 8882 with a prefilled message; never a confirmed reservation. No photo is ever faked:
// a line drawing of the frame type stands in and says so.
import React, { useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import Svg, { Path } from 'react-native-svg';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { useDir } from '../discovery/dir';
import { Button, Skeleton, T } from '../ui';
import { ScreenHeader } from '../account/kit';
import type { RootParams } from '../types';
import { Product, fetchProduct, sized } from '../shopify';
import { SITE } from '../config';
import { waUrl } from '../links';
import { tint } from '../product/tint';
import { fetchTryFeed, useProductStock } from '../branchStock/api';
import { PICKUP_BRANCHES, SWATCH, TryFeed, TryItem, branchesWith, frameShape, modelName, notifyPhotosText, pickupRow, reserveTryText, rowCity, rowName, sizeLabel, tryText } from '../branchStock/data';

type L = 'ar' | 'en';
const tx = (lang: string, ar: string, en: string) => (lang === 'ar' ? ar : en);
const CITY_AR: Record<string, string> = { Riyadh: 'الرياض', Jeddah: 'جدة', Makkah: 'مكة المكرمة', Taif: 'الطائف', Khobar: 'الخبر', Jubail: 'الجبيل', 'Al Hofuf': 'الهفوف', 'Al Qassim': 'القصيم', 'Khamis Mushait': 'خميس مشيط' };

function FrameDrawing({ shape }: { shape: 'full' | 'half' | 'rimless' }) {
  const stroke = colors.red;
  const lens = 'M14 18 H58 V40 Q58 56 40 56 H28 Q14 56 14 40 Z';
  const lensR = 'M82 18 H126 V40 Q126 56 112 56 H100 Q82 56 82 40 Z';
  return (
    <Svg width={180} height={80} viewBox="0 0 140 70" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M58 22 Q70 14 82 22" stroke={stroke} strokeWidth={3} fill="none" />
      <Path d="M14 18 L4 14 M126 18 L136 14" stroke={stroke} strokeWidth={3} fill="none" />
      {shape === 'rimless'
        ? <><Path d={lens} stroke={stroke} strokeWidth={1} strokeDasharray="3 3" fill={colors.goldSoft} /><Path d={lensR} stroke={stroke} strokeWidth={1} strokeDasharray="3 3" fill={colors.goldSoft} /></>
        : shape === 'half'
          ? <><Path d={lens} stroke={stroke} strokeWidth={1} fill={colors.goldSoft} /><Path d={lensR} stroke={stroke} strokeWidth={1} fill={colors.goldSoft} /><Path d="M14 18 H58 M82 18 H126" stroke={stroke} strokeWidth={4} /></>
          : <><Path d={lens} stroke={stroke} strokeWidth={3.5} fill={colors.goldSoft} /><Path d={lensR} stroke={stroke} strokeWidth={3.5} fill={colors.goldSoft} /></>}
    </Svg>
  );
}

function BranchList({ codes, lang, limit, onMore }: { codes: { code: string; band: 1 | 2 }[]; lang: L; limit: number; onMore?: () => void }) {
  const { row } = useI18n();
  return (
    <View style={st.avail}>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
        <View style={st.dot} />
        <T style={{ flex: 1, fontFamily: font.bold, color: colors.success }}>{tx(lang, `متوفرة للتجربة في ${codes.length} فرعاً`, `Available to try at ${codes.length} branches`)}</T>
        {!!onMore && <Pressable onPress={onMore} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ fontFamily: font.bold, color: colors.red }}>{tx(lang, 'عرض الفروع', 'See branches')}</Text></Pressable>}
      </View>
      {codes.slice(0, limit).map((c) => { const r = pickupRow(c.code)!; return (
        <View key={c.code} style={[st.bRow, { flexDirection: row }]}>
          <T style={{ flex: 1 }}><Text style={{ fontFamily: font.bold }}>{rowName(r, lang)}</Text><Text style={{ color: colors.muted }}> · {rowCity(r, lang)}</Text></T>
          <View style={[st.pill, { backgroundColor: c.band === 2 ? tint.successSoft : tint.amberSoft }]}>
            <Text style={{ fontFamily: font.bold, fontSize: 12, color: c.band === 2 ? colors.success : colors.warn }}>{c.band === 2 ? tx(lang, 'متوفر', 'Available') : tx(lang, 'كمية محدودة', 'Limited')}</Text>
          </View>
        </View>
      ); })}
    </View>
  );
}

function ModelCard({ item, no, lang, city }: { item: TryItem; no: number; lang: L; city: string | null }) {
  const { row } = useI18n();
  const [open, setOpen] = useState(no === 1);
  const codes = useMemo(() => [...item.a.map((code) => ({ code, band: 2 as const })), ...item.l.map((code) => ({ code, band: 1 as const }))]
    .filter((c) => !city || pickupRow(c.code)?.[4] === city), [item, city]);
  const kind = item.t === 'sun' ? tx(lang, 'نظارة شمسية', 'Sunglasses') : tx(lang, 'نظارة طبية', 'Eyeglasses');
  const shape = frameShape(item.ft);
  const ft = shape === 'half' ? tx(lang, 'نصف إطار', 'Half rim') : shape === 'rimless' ? tx(lang, 'بدون إطار', 'Rimless') : tx(lang, 'إطار كامل', 'Full frame');
  const swatches = item.cl.map((c) => SWATCH[c.toUpperCase()]).filter(Boolean);
  return (
    <View testID="try-card" style={st.card}>
      <View style={[st.cardHead, { flexDirection: row }]}>
        <Text style={st.no}>№ {String(no).padStart(2, '0')}</Text>
        <View style={{ flex: 1 }} />
        <View style={[st.dot, { backgroundColor: colors.gold }]} />
        <T style={{ color: colors.muted, fontSize: 13 }}>{tx(lang, 'من الأكثر مبيعاً في فروعنا', 'A best seller in our branches')}</T>
      </View>
      <View style={{ padding: 16, gap: 10 }}>
        <View style={st.draw}><FrameDrawing shape={shape} /><T style={{ color: colors.muted, fontSize: 12 }}>{tx(lang, 'رسم توضيحي لنوع الإطار · ليست صورة القطعة', 'Drawing of the frame type · not a photo of the piece')}</T></View>
        <T style={{ color: colors.muted, fontSize: 12, fontFamily: font.bold, letterSpacing: 1 }}>{item.b}</T>
        <Text style={{ fontFamily: font.black, fontSize: 18, color: colors.text, writingDirection: 'ltr', textAlign: lang === 'ar' ? 'right' : 'left' }}>{modelName(item.m)}</Text>
        <View style={[st.spec, { flexDirection: row }]}><T style={{ color: colors.muted }}>{tx(lang, 'النوع', 'Type')}</T><T>{kind} · {ft}</T></View>
        {!!item.sz && <View style={[st.spec, { flexDirection: row }]}><T style={{ color: colors.muted }}>{tx(lang, 'المقاس', 'Size')}</T><Text style={{ fontFamily: font.medium, writingDirection: 'ltr' }}>{sizeLabel(item.sz)}</Text></View>}
        {swatches.length > 0 && <View style={[st.spec, { flexDirection: row, borderBottomWidth: 0 }]}><T style={{ color: colors.muted }}>{tx(lang, 'ألوان في الفروع', 'Colours in branches')}</T>
          <View style={{ flexDirection: row, gap: 6 }}>{swatches.map((c, i) => <View key={i} style={[st.sw, { backgroundColor: c }]} />)}</View></View>}
        {codes.length > 0 && <BranchList codes={codes} lang={lang} limit={open ? 4 : 0} onMore={open ? undefined : () => setOpen(true)} />}
        <Button testID="try-reserve" title={tx(lang, 'احجزها وجرّبها في الفرع', 'Reserve and try it in branch')} icon="logo-whatsapp"
          onPress={() => { Linking.openURL(waUrl(tryText({ lang, item }))).catch(() => {}); }} />
        <Button title={tx(lang, 'أبلغني عند توفر الصور', 'Tell me when photos are ready')} icon="notifications-outline" variant="ghost"
          onPress={() => { Linking.openURL(waUrl(notifyPhotosText({ lang, item }))).catch(() => {}); }} />
      </View>
    </View>
  );
}

function ProductTry({ handle, lang }: { handle: string; lang: L }) {
  const { row } = useI18n();
  const [p, setP] = useState<Product | null>(null);
  const { stock, loading } = useProductStock(handle);
  useEffect(() => { fetchProduct(handle, lang === 'ar' ? 'AR' : 'EN').then(setP).catch(() => {}); }, [handle, lang]);
  if (!p) return <Skeleton style={{ height: 160 }} />;
  const v = p.variants.find((x) => x.availableForSale) ?? p.variants[0];
  const codes = v && stock ? branchesWith(stock[v.id]) : [];
  const url = `${SITE.base}/products/${p.handle}`;
  return (
    <View testID="try-product" style={st.card}>
      <View style={{ padding: 16, gap: 10 }}>
        <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
          {!!p.featuredImage?.url && <Image source={{ uri: sized(p.featuredImage.url, 240) }} style={st.thumb} contentFit="contain" />}
          <View style={{ flex: 1 }}>
            <T style={{ color: colors.muted, fontSize: 12 }}>{p.vendor}</T>
            <T style={{ fontFamily: font.bold, fontSize: 16 }} numberOfLines={2}>{p.title}</T>
          </View>
        </View>
        {!loading && codes.length > 0 ? <BranchList codes={codes.map((c) => ({ code: c.code, band: c.band }))} lang={lang} limit={4} />
          : !loading ? <T style={{ color: colors.muted, fontSize: 13 }}>{tx(lang, 'نؤكد لك الفرع المتوفر فيه عبر واتساب قبل زيارتك', 'We confirm which branch has it on WhatsApp before your visit')}</T> : null}
        <Button testID="try-product-reserve" title={tx(lang, 'احجزها وجرّبها في الفرع', 'Reserve and try it in branch')} icon="logo-whatsapp"
          onPress={() => { Linking.openURL(waUrl(reserveTryText({ lang, title: p.title, variant: v?.title, sku: v?.sku, branch: codes[0] ? codes[0].row : null, url }))).catch(() => {}); }} />
      </View>
    </View>
  );
}

export default function TryInBranchScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const params = useRoute<RouteProp<RootParams, 'TryInBranch'>>().params;
  const { lang: lg, row } = useI18n();
  const lang = lg as L;
  const { flip } = useDir();
  const insets = useSafeAreaInsets();
  const [feed, setFeed] = useState<TryFeed | null | undefined>(undefined);
  const [city, setCity] = useState<string | null>(null);
  useEffect(() => { fetchTryFeed().then(setFeed); }, []);
  const cities = useMemo(() => [...new Set(PICKUP_BRANCHES.map((r) => r[4]))], []);
  const items = (feed?.items ?? []).filter((i) => !city || [...i.a, ...i.l].some((c) => pickupRow(c)?.[4] === city));
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScreenHeader title={tx(lang, 'جرّبها في الفرع', 'Try it in branch')} onBack={() => nav.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 24 }}>
        <T style={{ color: colors.muted, lineHeight: 22 }}>{tx(lang, 'موديلات من الأكثر مبيعاً في فروعنا لم نصوّرها للموقع بعد. اختر الموديل واحجزه عبر واتساب ثم جرّبه في أقرب فرع قبل أن تشتري',
          'Best sellers in our branches that we have not photographed for the site yet. Pick a model, reserve it on WhatsApp, then try it at your nearest branch before you buy')}</T>
        {!!params?.handle && <ProductTry handle={params.handle} lang={lang} />}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, transform: flip ? [{ scaleX: -1 }] : undefined }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {[null, ...cities].map((c) => {
            const on = city === c;
            return (
              <Pressable key={c ?? 'all'} onPress={() => setCity(c)} accessibilityRole="button" accessibilityState={{ selected: on }} style={[st.chip, on && st.chipOn, { transform: flip ? [{ scaleX: -1 }] : undefined }]}>
                <Text style={[st.chipTxt, on && { color: colors.onBrand }]}>{c ? (lang === 'ar' ? CITY_AR[c] ?? c : c) : tx(lang, 'كل المدن', 'All cities')}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {feed === undefined ? <Skeleton style={{ height: 300 }} />
          : items.length ? items.map((it, i) => <ModelCard key={`${it.b}-${it.m}`} item={it} no={i + 1} lang={lang} city={city} />)
            : (
              <View testID="try-empty" style={[st.card, { padding: 16, gap: 10, alignItems: 'center' }]}>
                <Ionicons name="storefront-outline" size={36} color={colors.muted} />
                <T style={{ textAlign: 'center', fontFamily: font.bold }}>{tx(lang, 'القائمة تتحدّث قريباً', 'The list is being updated')}</T>
                <T style={{ textAlign: 'center', color: colors.muted }}>{tx(lang, 'اسألنا على واتساب عن أي موديل تبغى تجربه في الفرع', 'Ask us on WhatsApp about any model you would like to try in a branch')}</T>
                <View style={{ alignSelf: 'stretch' }}><Button title={tx(lang, 'اسألنا على واتساب', 'Ask us on WhatsApp')} icon="logo-whatsapp" variant="dark"
                  onPress={() => { Linking.openURL(waUrl(tx(lang, 'أبغى أجرّب موديل في الفرع', 'I would like to try a model in a branch'))).catch(() => {}); }} /></View>
              </View>
            )}
        <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
          <Ionicons name="information-circle-outline" size={16} color={colors.muted} />
          <T style={{ flex: 1, color: colors.muted, fontSize: 12 }}>{tx(lang, 'الحجز طلب عبر واتساب 800 124 8882، والفرع يؤكد التوفر قبل زيارتك', 'Reserving is a request on WhatsApp 800 124 8882; the branch confirms availability before your visit')}</T>
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' },
  cardHead: { alignItems: 'center', gap: 8, paddingHorizontal: 16, minHeight: 52, borderBottomWidth: 2, borderBottomColor: colors.red },
  no: { fontFamily: font.black, color: colors.red, fontSize: 16 },
  draw: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, alignItems: 'center', paddingVertical: 18, gap: 8 },
  spec: { justifyContent: 'space-between', alignItems: 'center', minHeight: 44, borderBottomWidth: 1, borderBottomColor: colors.line, borderStyle: 'dashed' },
  sw: { width: 22, height: 22, borderRadius: 11, borderWidth: 1, borderColor: colors.line },
  avail: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 12, gap: 4 },
  bRow: { alignItems: 'center', gap: 8, minHeight: 44, borderTopWidth: 1, borderTopColor: colors.line },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success },
  pill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2 },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, justifyContent: 'center', backgroundColor: colors.card },
  chipOn: { backgroundColor: colors.black, borderColor: colors.black },
  chipTxt: { fontFamily: font.medium, fontSize: 14, color: colors.text },
  thumb: { width: 88, height: 64, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt },
});
