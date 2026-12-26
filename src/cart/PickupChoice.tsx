// Cart "How do you get your order?" (2.5.0, design app 51): delivery or free pickup from one of the 36 optical branches.
// Saves the same cart attributes as the website ("Delivery method", "pickup_branch", "Pickup branch", "Branch service").
// Shopify checkout then offers the free rate «استلام من الفرع | Pick up from branch» (set up in Shopify shipping settings).
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { useDir } from '../discovery/dir';
import { T, TextLink } from '../ui';
import { PressableScale } from '../discovery/motion';
import type { IconName } from '../kit/Icon';
import { ChipPill, Ic, Opt, OptTag, SearchPill } from '../ui/new-b/kit';
import { CONTACT } from '../config';
import { branchByCode, distanceKm } from '../branches';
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
  const side = (on: boolean, icon: IconName, title: string, sub: string, press: () => void, id: string) => (
    <PressableScale testID={id} onPress={press} to={0.97} haptics accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${title}. ${sub}`}
      style={[st.side, on && st.sideOn]}>
      <Ic name={icon} size={26} color={on ? '#FFFFFF' : colors.ink} flip={lang === 'ar'} />
      <T style={{ fontFamily: font.bold, fontSize: 17, color: on ? '#FFFFFF' : colors.ink, marginTop: 6 }}>{title}</T>
      <T style={{ fontSize: 13, lineHeight: 20, color: on ? 'rgba(255,255,255,0.92)' : colors.muted }}>{sub}</T>
    </PressableScale>
  );
  const shown = all || q ? list : list.slice(0, 4);
  const cityName = city ? (lang === 'ar' ? CITY_AR[city] ?? city : city) : '';
  return (
    <View testID="pickup-choice" style={st.box}>
      <T accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 20, lineHeight: 30, color: colors.ink }}>{tx(lang, 'كيف تستلم طلبك؟', 'How do you get your order?')}</T>
      <View accessibilityRole="radiogroup" style={{ flexDirection: row, gap: 10 }}>
        {side(!pickup, 'truck', tx(lang, 'توصيل', 'Delivery'), freeOver > 0 ? tx(lang, `مجاني فوق ${freeOver} ر.س`, `Free over SAR ${freeOver}`) : tx(lang, 'من 2 إلى 4 أيام عمل', '2–4 working days'),
          () => onChange({ method: 'delivery' }), 'pickup-opt-delivery')}
        {side(pickup, 'store', tx(lang, 'استلام من الفرع', 'Pick up from branch'), tx(lang, `مجاني · ${cityName ? `فروع ${cityName}` : '36 فرعاً'}`, `Free · ${cityName ? `${cityName} branches` : '36 branches'}`),
          () => onChange({ method: 'pickup', branch: value.branch, service: value.service ?? 'pickup' }), 'pickup-opt-pickup')}
      </View>
      {!pickup ? <T style={{ fontSize: 13, color: colors.muted }}>{tx(lang, 'التوصيل من 2 إلى 4 أيام عمل', 'Delivery in 2–4 working days')}</T> : null}
      {pickup && (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: row, alignItems: 'baseline', gap: 8, marginTop: 6 }}>
            <T style={{ flex: 1, fontFamily: font.bold, fontSize: 17, color: colors.ink }}>{tx(lang, 'اختر فرع الاستلام', 'Choose the pickup branch')}</T>
            {avail.has && <T style={{ color: colors.muted, fontSize: 13 }}>{tx(lang, `متوفرة في ${inCity} فرعاً${cityName ? ` ب${cityName}` : ''}`, `In stock at ${inCity} branches${cityName ? ` in ${cityName}` : ''}`)}</T>}
          </View>
          <SearchPill testID="pickup-search" value={q} onChangeText={setQ} icon="pin" placeholder={tx(lang, 'ابحث بالحي', 'Search by district')} action={tx(lang, 'الأقرب لي', 'Nearest')} onAction={() => { void near(); }} actionBusy={locating} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ transform: flip ? [{ scaleX: -1 }] : undefined }} contentContainerStyle={{ gap: 8 }}>
            {[null, ...cities].map((c) => (
              <View key={c ?? 'all'} style={{ transform: flip ? [{ scaleX: -1 }] : undefined }}>
                <ChipPill label={c ? (lang === 'ar' ? CITY_AR[c] : c) : tx(lang, 'الكل', 'All')} on={city === c} onPress={() => { setCity(c); setOrder(undefined); }} />
              </View>
            ))}
          </ScrollView>
          <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
            {shown.map((r) => {
              const on = value.branch === r[0];
              const has = avail.ok.has(r[0]);
              const out = avail.has && !has;
              return (
                <Opt key={r[0]} testID="pickup-branch" on={on} dim={out} onPress={() => onChange({ method: 'pickup', branch: r[0], service: value.service ?? 'pickup' })}
                  title={rowName(r, lang as 'ar' | 'en')}
                  desc={out ? tx(lang, 'غير متوفرة في هذا الفرع الآن', 'Not in stock at this branch now') : `${rowCity(r, lang as 'ar' | 'en')} · ${tx(lang, 'نؤكد جاهزية طلبك برسالة واتساب', 'We confirm on WhatsApp when it is ready')}`}
                  side={avail.has && has ? <OptTag on={on} tone="warn" text={tx(lang, 'متوفرة', 'In stock')} /> : undefined} />
              );
            })}
          </View>
          {!all && !q && list.length > 4 && (
            <View style={{ flexDirection: row }}>
              <TextLink title={tx(lang, `كل فروع ${cityName || 'المملكة'} (${list.length})`, `All ${cityName || ''} branches (${list.length})`.replace('  ', ' '))} onPress={() => setAll(true)} />
            </View>
          )}
          {!!value.branch && (
            <View accessibilityRole="radiogroup" style={{ flexDirection: row, gap: 8, flexWrap: 'wrap' }}>
              {(['pickup', 'eye-test'] as const).map((sv) => (
                <ChipPill key={sv} on={(value.service ?? 'pickup') === sv} onPress={() => onChange({ ...value, service: sv })}
                  label={sv === 'pickup' ? tx(lang, 'استلام فقط', 'Just pick up') : tx(lang, 'فحص نظر مجاني ثم الاستلام', 'Free eye test, then pick up')} />
              ))}
            </View>
          )}
          {!!error && <T style={{ color: colors.red, fontSize: 13 }}>{error}</T>}
          <T style={{ color: colors.muted, fontSize: 13, lineHeight: 21 }}>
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
  side: { flex: 1, minHeight: 104, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line2, backgroundColor: colors.card },
  sideOn: { backgroundColor: colors.red, borderColor: colors.red },
});
