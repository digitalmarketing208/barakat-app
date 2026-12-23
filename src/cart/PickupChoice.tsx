// Cart "How do you get your order?" (2.5.0, design app 51): delivery or free pickup from one of the 36 optical branches.
// Saves the same cart attributes as the website ("Delivery method", "pickup_branch", "Pickup branch", "Branch service").
// Shopify checkout then offers the free rate «استلام من الفرع | Pick up from branch» (set up in Shopify shipping settings).
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Location from 'expo-location';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { useDir } from '../discovery/dir';
import { T } from '../ui';
import { CONTACT } from '../config';
import { branchByCode, distanceKm } from '../branches';
import { tint } from '../product/tint';
import { Fulfilment, PICKUP_BRANCHES, StockMap, cartAvail, pickupList, rowCity, rowName } from '../branchStock/data';

const tx = (lang: string, ar: string, en: string) => (lang === 'ar' ? ar : en);
const CITY_AR: Record<string, string> = { Riyadh: 'الرياض', Jeddah: 'جدة', Makkah: 'مكة المكرمة', Taif: 'الطائف', Khobar: 'الخبر', Jubail: 'الجبيل', 'Al Hofuf': 'الهفوف', 'Al Qassim': 'القصيم', 'Khamis Mushait': 'خميس مشيط' };
export function PickupChoice({ value, onChange, stock, freeOver, error }: {
  value: Fulfilment; onChange: (f: Fulfilment) => void; stock: (StockMap | null)[]; freeOver: number; error?: string | null;
}) {
  const { lang } = useI18n();
  const { row, flip } = useDir();
  const [city, setCity] = useState<string | null>(() => PICKUP_BRANCHES.find((x) => x[0] === value.branch)?.[4] ?? 'Riyadh');
  const [q, setQ] = useState('');
  const [all, setAll] = useState(false);
  const [order, setOrder] = useState<string[] | undefined>(undefined);
  const [locating, setLocating] = useState(false);
  const avail = useMemo(() => cartAvail(stock), [stock]);
  const cities = useMemo(() => [...new Set(PICKUP_BRANCHES.map((r) => r[4]))], []);
  const list = useMemo(() => pickupList(city, q, avail.ok, order), [city, q, avail, order]);
  const inCity = list.filter((r) => avail.ok.has(r[0])).length;
  const pickup = value.method === 'pickup';
  const near = async () => {
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status === 'granted') {
        const p = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        const km = (c: string) => { const b = branchByCode(c); return b ? distanceKm(p.coords.latitude, p.coords.longitude, b.lat, b.lng) : 1e9; };
        setOrder(PICKUP_BRANCHES.map((r) => r[0]).sort((a, b) => km(a) - km(b))); setCity(null); setAll(true);
      }
    } catch { /* keep the list order */ } finally { setLocating(false); }
  };
  const opt = (on: boolean, icon: keyof typeof Ionicons.glyphMap, title: string, sub: string, press: () => void, id: string) => (
    <Pressable testID={id} onPress={press} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[st.opt, on && st.optOn, { flexDirection: row }]}>
      <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.red : colors.muted} />
      <Ionicons name={icon} size={20} color={colors.text} />
      <View style={{ flex: 1 }}>
        <T style={{ fontFamily: font.bold, fontSize: 15 }}>{title}</T>
        <T style={{ color: colors.muted, fontSize: 12 }}>{sub}</T>
      </View>
    </Pressable>
  );
  const shown = all || q ? list : list.slice(0, 4);
  return (
    <View testID="pickup-choice" style={st.box}>
      <T accessibilityRole="header" style={{ fontFamily: font.black, fontSize: 16 }}>{tx(lang, 'كيف تستلم طلبك؟', 'How do you get your order?')}</T>
      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        {opt(!pickup, 'cube-outline', tx(lang, 'توصيل', 'Delivery'), freeOver > 0 ? tx(lang, `مجاني فوق ${freeOver} ر.س · من 2 إلى 4 أيام عمل`, `Free over SAR ${freeOver} · 2–4 working days`) : tx(lang, 'من 2 إلى 4 أيام عمل', '2–4 working days'),
          () => onChange({ method: 'delivery' }), 'pickup-opt-delivery')}
        {opt(pickup, 'storefront-outline', tx(lang, 'استلام من الفرع', 'Pick up from branch'), tx(lang, 'مجاني · 36 فرعاً في المملكة', 'Free · 36 branches in Saudi Arabia'),
          () => onChange({ method: 'pickup', branch: value.branch, service: value.service ?? 'pickup' }), 'pickup-opt-pickup')}
      </View>
      {pickup && (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: row, alignItems: 'baseline', gap: 8 }}>
            <T style={{ flex: 1, fontFamily: font.bold }}>{tx(lang, 'اختر فرع الاستلام', 'Choose the pickup branch')}</T>
            {avail.has && <T style={{ color: colors.success, fontSize: 12, fontFamily: font.bold }}>{tx(lang, `متوفرة في ${inCity} فرعاً`, `In stock at ${inCity} branches`)}</T>}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ transform: flip ? [{ scaleX: -1 }] : undefined }} contentContainerStyle={{ gap: 8 }}>
            {[null, ...cities].map((c) => (
              <Pressable key={c ?? 'all'} onPress={() => { setCity(c); setOrder(undefined); }} accessibilityRole="button" accessibilityState={{ selected: city === c }}
                style={[st.chip, city === c && st.chipOn, { transform: flip ? [{ scaleX: -1 }] : undefined }]}>
                <Text style={[st.chipTxt, city === c && { color: colors.onBrand }]}>{c ? (lang === 'ar' ? CITY_AR[c] : c) : tx(lang, 'الكل', 'All')}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={{ flexDirection: row, gap: 8 }}>
            <TextInput value={q} onChangeText={setQ} placeholder={tx(lang, 'ابحث بالحي أو الفرع', 'Search district or branch')} placeholderTextColor={colors.muted}
              style={[st.search, { textAlign: lang === 'ar' ? 'right' : 'left' }]} accessibilityLabel={tx(lang, 'ابحث بالحي أو الفرع', 'Search district or branch')} />
            <Pressable onPress={near} disabled={locating} accessibilityRole="button" style={[st.near, locating && { opacity: 0.6 }]}>
              <Text style={st.nearTxt}>{tx(lang, 'الأقرب لي', 'Nearest')}</Text>
            </Pressable>
          </View>
          <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
            {shown.map((r) => {
              const on = value.branch === r[0];
              const has = avail.ok.has(r[0]);
              return (
                <Pressable key={r[0]} testID="pickup-branch" onPress={() => onChange({ method: 'pickup', branch: r[0], service: value.service ?? 'pickup' })}
                  accessibilityRole="radio" accessibilityState={{ checked: on }} style={[st.bRow, on && st.optOn, { flexDirection: row }]}>
                  <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.red : colors.muted} />
                  <View style={{ flex: 1 }}>
                    <T style={{ fontFamily: font.bold }}>{rowName(r, lang as 'ar' | 'en')}</T>
                    <T style={{ color: colors.muted, fontSize: 12 }}>{rowCity(r, lang as 'ar' | 'en')} · {tx(lang, 'نؤكد جاهزية طلبك برسالة واتساب', 'We confirm on WhatsApp when it is ready')}</T>
                  </View>
                  {avail.has && (
                    <View style={[st.pill, { backgroundColor: has ? tint.amberSoft : colors.surfaceAlt }]}>
                      <Text style={{ fontFamily: font.bold, fontSize: 11, color: has ? colors.warn : colors.muted }}>{has ? tx(lang, 'متوفرة', 'In stock') : tx(lang, 'غير متوفرة الآن', 'Not here now')}</Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>
          {!all && !q && list.length > 4 && (
            <Pressable onPress={() => setAll(true)} accessibilityRole="button" style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: font.bold, color: colors.red }}>{tx(lang, `كل الفروع (${list.length})`, `All branches (${list.length})`)}</Text>
            </Pressable>
          )}
          {!!value.branch && (
            <View accessibilityRole="radiogroup" style={{ flexDirection: row, gap: 8 }}>
              {(['pickup', 'eye-test'] as const).map((sv) => {
                const on = (value.service ?? 'pickup') === sv;
                return (
                  <Pressable key={sv} onPress={() => onChange({ ...value, service: sv })} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[st.svc, on && st.chipOn]}>
                    <Text style={[st.chipTxt, { textAlign: 'center' }, on && { color: colors.onBrand }]}>{sv === 'pickup' ? tx(lang, 'استلام فقط', 'Just pick up') : tx(lang, 'فحص نظر مجاني ثم الاستلام', 'Free eye test, then pick up')}</Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          {!!error && <T style={{ color: colors.red, fontSize: 13 }}>{error}</T>}
          <T style={{ color: colors.muted, fontSize: 12 }}>
            {tx(lang, `يُسجَّل الفرع على طلبك. مخزون الفروع يتغير خلال اليوم، ونؤكد لك التوفر وموعد الاستلام على واتساب ${CONTACT.hotlineDisplay || '800 124 8882'}. في صفحة الدفع اختر «استلام من الفرع»`,
              `The branch is saved on your order. Branch stock changes during the day; we confirm availability and pickup time on WhatsApp ${CONTACT.hotlineDisplay || '800 124 8882'}. At checkout choose "Pick up from branch"`)}
          </T>
        </View>
      )}
    </View>
  );
}

const st = StyleSheet.create({
  box: { backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 12 },
  opt: { alignItems: 'center', gap: 10, minHeight: 60, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line },
  optOn: { borderColor: colors.red, backgroundColor: colors.redSoft },
  chip: { minHeight: 40, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.black, borderColor: colors.black },
  chipTxt: { fontFamily: font.medium, fontSize: 13, color: colors.text },
  search: { flex: 1, minHeight: 44, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, fontFamily: font.regular, color: colors.text },
  near: { minHeight: 44, paddingHorizontal: 12, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.red, justifyContent: 'center' },
  nearTxt: { fontFamily: font.bold, fontSize: 13, color: colors.red },
  bRow: { alignItems: 'center', gap: 10, minHeight: 56, padding: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line },
  pill: { borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 },
  svc: { flex: 1, minHeight: 44, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, justifyContent: 'center', paddingHorizontal: 8 },
});
