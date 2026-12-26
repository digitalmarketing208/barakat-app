// Product page "Available at these branches" block + full-list sheet (designs app 22 / 22b), and the fallback when there is
// no fresh branch data: "Confirm availability on WhatsApp 800 124 8882". Bands only, never quantities, never a promise.
import React, { useCallback, useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '../kit/Ion';
import * as Location from 'expo-location';
import { Image } from 'expo-image';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import { Sheet } from '../discovery/Sheet';
import { CONTACT } from '../config';
import { branchByCode, distanceKm } from '../branches';
import { openPlace, waUrl } from '../links';
import { tint } from '../product/tint';
import { useDir } from '../discovery/dir';
import { BranchAvail, StockMap, branchesWith, cityCounts, confirmStockText, reserveTryText, rowCity, rowName, updLabel } from './data';
import type { ProductStock } from './api';

type L = 'ar' | 'en';
const tx = (lang: L, ar: string, en: string) => (lang === 'ar' ? ar : en);

export type StockItem = { title: string; variantTitle?: string | null; variantId?: string; sku?: string | null; url: string; image?: string | null; optionHint?: string };

/** Pure for tests: which list to show for the chosen variant, plus whether another variant is in branches. */
export function stockView(stock: ProductStock | null, variantId: string | undefined, now = Date.now()) {
  const map: StockMap | null = (variantId && stock?.[variantId]) || null;
  const list = branchesWith(map, now);
  const others = !list.length && stock ? Object.entries(stock).filter(([id, m]) => id !== variantId && branchesWith(m, now).length > 0).map(([id]) => id) : [];
  return { list, upd: map?.upd, others };
}

async function nearestOrder(list: BranchAvail[]): Promise<BranchAvail[] | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const p = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
    const km = (c: string) => { const b = branchByCode(c); return b ? distanceKm(p.coords.latitude, p.coords.longitude, b.lat, b.lng) : 1e9; };
    return [...list].sort((a, b) => km(a.code) - km(b.code));
  } catch { return null; }
}

function useChips(list: BranchAvail[]) {
  const [city, setCity] = useState<string | null>(null);
  const [order, setOrder] = useState<BranchAvail[] | null>(null);
  const [locating, setLocating] = useState(false);
  const base = order ?? list;
  const shown = city ? base.filter((b) => b.row[4] === city) : base;
  const near = useCallback(async () => {
    setLocating(true);
    const o = await nearestOrder(list);
    setLocating(false);
    if (o) { setOrder(o); setCity(null); }
  }, [list]);
  return { city, setCity, shown, near, locating, cities: cityCounts(list) };
}

function Chips({ lang, total, cities, city, setCity, near, locating }: { lang: L; total: number; cities: [string, number][]; city: string | null; setCity: (c: string | null) => void; near: () => void; locating: boolean }) {
  const { row, flip } = useDir();
  const cityAr = (en: string) => ({ Riyadh: 'الرياض', Jeddah: 'جدة', Makkah: 'مكة المكرمة', Taif: 'الطائف', Khobar: 'الخبر', Jubail: 'الجبيل', 'Al Hofuf': 'الهفوف', 'Al Qassim': 'القصيم', 'Khamis Mushait': 'خميس مشيط' } as Record<string, string>)[en] ?? en;
  const chip = (key: string, label: string, n: number, on: boolean, onPress: () => void) => (
    <Pressable key={key} onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} style={[st.chip, on && st.chipOn, { flexDirection: row }]}>
      <Text style={[st.chipTxt, on && { color: colors.onBrand }]}>{label}</Text><Text style={[st.chipN, on && { color: colors.onBrand }]}>{n}</Text>
    </Pressable>
  );
  const items: { key: string; node: React.ReactNode }[] = [
    { key: 'all', node: chip('all', tx(lang, 'الكل', 'All'), total, city === null, () => setCity(null)) },
    ...cities.map(([c, n]) => ({ key: c, node: chip(c, lang === 'ar' ? cityAr(c) : c, n, city === c, () => setCity(c)) })),
    { key: 'near', node: (
      <Pressable key="near" onPress={near} disabled={locating} accessibilityRole="button" style={[st.near, locating && { opacity: 0.6 }]}>
        <Text style={st.nearTxt}>{tx(lang, 'الأقرب لي', 'Nearest to me')}</Text>
      </Pressable>
    ) },
  ];
  // Starts at the reading start (right in Arabic), as the other chip rails (FlatList inverted in RTL).
  return (
    <FlatList horizontal inverted={flip} data={items} keyExtractor={(x) => x.key} showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8 }} style={{ marginHorizontal: -2 }} renderItem={({ item }) => <>{item.node}</>} />
  );
}

function BranchRowCard({ b, lang, item, actions }: { b: BranchAvail; lang: L; item: StockItem; actions: boolean }) {
  const { row } = useI18n();
  const branch = branchByCode(b.code);
  const reserve = () => Linking.openURL(waUrl(reserveTryText({ lang, title: item.title, variant: item.variantTitle, sku: item.sku, branch: b.row, url: item.url }))).catch(() => {});
  return (
    <View testID="bs-row" style={st.rowCard}>
      <View style={{ flexDirection: row, alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: font.bold, fontSize: 16 }}>{rowName(b.row, lang)}</T>
          <T style={{ color: colors.muted, fontSize: 13 }}>{rowCity(b.row, lang)}</T>
        </View>
        <View style={[st.pill, b.band === 2 ? st.pill2 : st.pill1]}>
          <Text style={[st.pillTxt, { color: b.band === 2 ? colors.success : colors.warn }]}>{b.band === 2 ? tx(lang, 'متوفر', 'Available') : tx(lang, 'كمية محدودة', 'Limited')}</Text>
        </View>
      </View>
      {actions && (
        <View style={{ flexDirection: row, alignItems: 'center', gap: 12, marginTop: 10 }}>
          <Pressable testID="bs-reserve" onPress={reserve} accessibilityRole="button" style={[st.rsv, { flexDirection: row }]}>
            <Ionicons name="logo-whatsapp" size={20} color={colors.text} />
            <Text style={st.rsvTxt}>{tx(lang, 'احجزها للتجربة', 'Reserve to try')}</Text>
          </Pressable>
          {!!branch && (
            <Pressable onPress={() => { openPlace(branch).catch(() => {}); }} accessibilityRole="link" style={[st.map, { flexDirection: row }]}>
              <Ionicons name="location-outline" size={20} color={colors.red} />
              <Text style={st.mapTxt}>{tx(lang, 'الخريطة', 'Map')}</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

/** Product-page block. `stock` from useProductStock; nothing renders while loading. */
export function BranchStockBlock({ stock, loading, item, onOtherOptions }: { stock: ProductStock | null; loading: boolean; item: StockItem; onOtherOptions?: (variantIds: string[]) => void }) {
  const { lang: lg, row } = useI18n();
  const lang = lg as L;
  const view = useMemo(() => stockView(stock, item.variantId), [stock, item.variantId]);
  const chips = useChips(view.list);
  const [open, setOpen] = useState(false);
  if (loading) return null;
  const ask = () => Linking.openURL(waUrl(confirmStockText({ lang, title: item.title, variant: item.variantTitle, url: item.url }))).catch(() => {});
  if (!view.list.length) {
    return (
      <View testID="bs-fallback" style={st.card}>
        <View style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
          <Ionicons name="location-outline" size={20} color={colors.red} />
          <T style={{ flex: 1, fontFamily: font.bold, fontSize: 15 }}>{tx(lang, 'التوفر في الفروع', 'Availability in branches')}</T>
        </View>
        {view.others.length > 0 && (
          <Pressable onPress={() => onOtherOptions?.(view.others)} style={st.other} accessibilityRole="button">
            <T style={{ fontSize: 13 }}>{tx(lang, 'هذا الخيار غير مسجّل في الفروع، وخيار آخر من نفس المنتج متوفر في الفروع', 'This option is not listed in branches; another option of this product is')}</T>
          </Pressable>
        )}
        <Pressable testID="bs-ask" onPress={ask} accessibilityRole="button" style={[st.ask, { flexDirection: row }]}>
          <Ionicons name="logo-whatsapp" size={20} color={colors.success} />
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: font.bold, fontSize: 14 }}>{tx(lang, 'أكّد التوفر عبر واتساب', 'Confirm availability on WhatsApp')}</T>
            <T style={{ color: colors.muted, fontSize: 12 }}><Text style={{ writingDirection: 'ltr' }}>{CONTACT.hotlineDisplay || '800 124 8882'}</Text></T>
          </View>
        </Pressable>
      </View>
    );
  }
  const upd = updLabel(view.upd, lang);
  return (
    <View testID="bs-block" style={st.card}>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
        <Ionicons name="location-outline" size={22} color={colors.red} />
        <T accessibilityRole="header" style={{ flex: 1, fontFamily: font.black, fontSize: 17 }}>{tx(lang, 'متوفر في هذه الفروع', 'Available at these branches')}</T>
        <View style={st.count}><Text style={st.countTxt}>{lang === 'ar' ? `${view.list.length} فرعاً` : `${view.list.length} branches`}</Text></View>
      </View>
      <T style={{ color: colors.muted, fontSize: 13 }}>{tx(lang, 'اللون المختار', 'Selected option')}{upd ? ` · ${tx(lang, 'آخر تحديث للمخزون', 'Stock updated')}: ${upd}` : ''}</T>
      <Chips lang={lang} total={view.list.length} {...chips} />
      {chips.shown.slice(0, 2).map((b, i) => <BranchRowCard key={b.code} b={b} lang={lang} item={item} actions={i === 0} />)}
      {view.list.length > 2 && (
        <Pressable testID="bs-all" onPress={() => setOpen(true)} accessibilityRole="button" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontFamily: font.bold, color: colors.red, fontSize: 15 }}>{tx(lang, `عرض كل الفروع (${view.list.length})`, `See all branches (${view.list.length})`)}</Text>
        </Pressable>
      )}
      <T style={{ color: colors.muted, fontSize: 13 }}>{tx(lang, 'التوفر يتغير خلال اليوم. احجزها عبر واتساب ونؤكد لك قبل زيارتك', 'Stock changes during the day. Reserve on WhatsApp and we confirm before your visit')}</T>
      <BranchStockSheet visible={open} onClose={() => setOpen(false)} list={view.list} upd={upd} item={item} />
    </View>
  );
}

/** Full list sheet (design 22b). */
export function BranchStockSheet({ visible, onClose, list, upd, item }: { visible: boolean; onClose: () => void; list: BranchAvail[]; upd: string; item: StockItem }) {
  const { lang: lg, row } = useI18n();
  const lang = lg as L;
  const chips = useChips(list);
  return (
    <Sheet visible={visible} onClose={onClose} title={tx(lang, 'متوفر في هذه الفروع', 'Available at these branches')}>
      <View style={{ gap: 12, paddingTop: 8 }}>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
        {!!item.image && <Image source={{ uri: item.image }} style={st.thumb} contentFit="contain" />}
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: font.bold, fontSize: 15 }} numberOfLines={1}>{item.title}</T>
          {!!upd && <T style={{ color: colors.muted, fontSize: 13 }}>{tx(lang, 'آخر تحديث للمخزون', 'Stock updated')}: {upd}</T>}
        </View>
        <View style={st.count}><Text style={st.countTxt}>{lang === 'ar' ? `${list.length} فرعاً` : `${list.length} branches`}</Text></View>
      </View>
      <Chips lang={lang} total={list.length} {...chips} />
      {chips.shown.map((b, i) => <BranchRowCard key={b.code} b={b} lang={lang} item={item} actions={i < 2} />)}
      <T style={{ color: colors.muted, fontSize: 13, textAlign: 'center' }}>
        {tx(lang, 'التوفر يتغير خلال اليوم. نؤكد لك عبر واتساب قبل زيارتك · ', 'Stock changes during the day. We confirm on WhatsApp before your visit · ')}
        <Text style={{ writingDirection: 'ltr' }}>{CONTACT.hotlineDisplay || '800 124 8882'}</Text>
      </T>
      </View>
    </Sheet>
  );
}

const st = StyleSheet.create({
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: 14, gap: 12, backgroundColor: colors.card },
  count: { backgroundColor: colors.red, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2 },
  countTxt: { fontFamily: font.bold, fontSize: 13, color: colors.onBrand },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, alignItems: 'center', gap: 6 },
  chipOn: { backgroundColor: colors.black, borderColor: colors.black },
  chipTxt: { fontFamily: font.medium, fontSize: 14, color: colors.text },
  chipN: { fontFamily: font.regular, fontSize: 14, color: colors.muted },
  near: { minHeight: 40, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  nearTxt: { fontFamily: font.bold, fontSize: 13, color: colors.red },
  rowCard: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 14 },
  pill: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3 },
  pill2: { backgroundColor: tint.successSoft },
  pill1: { backgroundColor: tint.amberSoft },
  pillTxt: { fontFamily: font.bold, fontSize: 12 },
  rsv: { flex: 1, minHeight: 44, borderWidth: 1.5, borderColor: colors.text, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: colors.card },
  rsvTxt: { fontFamily: font.bold, fontSize: 14, color: colors.text },
  map: { minHeight: 44, alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  mapTxt: { fontFamily: font.bold, fontSize: 14, color: colors.red },
  other: { backgroundColor: colors.redSoft, borderRadius: radius.sm, padding: 10 },
  ask: { alignItems: 'center', gap: 10, minHeight: 52, backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, padding: 12 },
  thumb: { width: 64, height: 48, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt },
});
