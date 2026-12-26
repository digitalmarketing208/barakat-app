// design-a product page blocks (uiux v1.0 app 06-pdp / 22-pdp-upsell): title line, size + compare row,
// delivery / pickup cards, measurements. Presentational only: prices, stock and cart logic stay in ProductScreen.
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { colors, font, radius } from '../../theme';
import { useI18n } from '../../i18n';
import { SizePill, T } from '../../ui';
import { Icon } from '../../kit/Icon';
import { useDir } from '../../discovery/dir';
import { toggleCompare, useCompare } from '../../features/compare/compareStore';
import { sized } from '../../shopify';
import type { Fit } from '../../product/fit';
import { CONTACT, PICKUP } from '../../config';

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Product name without the brand prefix (the brand is the micro line above it). */
export function shortTitle(title: string, vendor?: string | null): string {
  let t = title.trim();
  if (vendor) t = t.replace(new RegExp(`^${esc(vendor.trim())}\\s+`, 'i'), '').trim();
  t = t.replace(/\s+(eyeglasses|sunglasses|glasses|frames?)$/i, '').trim();
  return t || title;
}

/** «Trendsetter · نظارة طبية» : name 24 bold, type after a dot in muted 17. */
export function PdpTitle({ title, type, testID }: { title: string; type?: string; testID?: string }) {
  return (
    <T testID={testID} accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 34, color: colors.ink }}>
      {title}
      {type ? <Text style={{ fontFamily: font.regular, fontSize: 17, color: colors.muted }}>{` · ${type}`}</Text> : null}
    </T>
  );
}

/** Size pill, «يناسب مقاسك» when the saved size fits, and the quiet red «قارن» link. */
export function SizeCompareRow({ mm, fits, handle }: { mm?: [number, number, number] | null; fits?: boolean; handle: string }) {
  const { lang } = useI18n();
  const { row } = useDir();
  const list = useCompare();
  const on = list.includes(handle);
  return (
    <View style={{ flexDirection: row, alignItems: 'center', gap: 10, minHeight: 44 }}>
      {mm ? <SizePill mm={mm} fit={fits} /> : null}
      {fits ? <View style={{ flexDirection: row, alignItems: 'center', gap: 4 }}><Icon name="check" size={14} color={colors.success} /><Text style={{ fontFamily: font.bold, fontSize: 13, color: colors.success }}>{lang === 'ar' ? 'يناسب مقاسك' : 'Fits your size'}</Text></View> : null}
      <View style={{ flex: 1 }} />
      <Pressable testID="compare-add" onPress={() => toggleCompare(handle)} accessibilityRole="button" accessibilityState={{ selected: on }} hitSlop={6}
        style={{ flexDirection: row, alignItems: 'center', gap: 6, minHeight: 44 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 15, color: colors.red }}>{on ? (lang === 'ar' ? 'في المقارنة' : 'In compare') : (lang === 'ar' ? 'قارن' : 'Compare')}</Text>
        <Icon name={on ? 'check' : 'compare'} size={18} color={colors.red} />
      </Pressable>
    </View>
  );
}

function Radio({ on, onDark }: { on: boolean; onDark?: boolean }) {
  return (
    <View style={[d.radio, { borderColor: onDark ? colors.onBrand : colors.line2, backgroundColor: on ? colors.onBrand : 'transparent' }]}>
      {on ? <View style={[d.dot, { backgroundColor: onDark ? colors.red : colors.ink }]} /> : null}
    </View>
  );
}

/** Design 06: delivery card (selected, red) and the branch pickup card (Riyadh) when pickup is on. Pickup itself is chosen in the cart. */
export function FulfilmentCards({ price, onBranches }: { price: number; onBranches: () => void }) {
  const { lang } = useI18n();
  const { row } = useDir();
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);
  const free = price >= CONTACT.freeDeliveryOver;
  return (
    <View style={{ gap: 10 }}>
      <View testID="pdp-delivery" style={[d.card, { backgroundColor: colors.red, borderColor: colors.red, flexDirection: row }]} accessibilityRole="text">
        <Radio on onDark />
        <View style={{ flex: 1, gap: 2 }}>
          <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
            <Icon name="truck" size={18} color={colors.onBrand} />
            <Text style={[d.h, { color: colors.onBrand }]}>{L('توصيل', 'Delivery')}</Text>
          </View>
          <T style={{ color: colors.onBrand, fontSize: 13 }}>{L('من 2 إلى 4 أيام عمل', '2 to 4 working days')}</T>
        </View>
        <Text style={[d.h, { color: colors.onBrand }]}>{free ? L('مجاني', 'Free') : L(`مجاني فوق ${CONTACT.freeDeliveryOver}`, `Free over ${CONTACT.freeDeliveryOver}`)}</Text>
      </View>
      {PICKUP ? (
        <Pressable testID="pdp-pickup" onPress={onBranches} accessibilityRole="button" style={[d.card, { flexDirection: row }]}>
          <Radio on={false} />
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
              <Icon name="store" size={18} color={colors.ink} />
              <Text style={d.h}>{L('استلام من الفرع', 'Pick up at a branch')}</Text>
            </View>
            <T style={{ color: colors.muted, fontSize: 13 }}>{L('الرياض فقط · نؤكد جاهزية طلبك برسالة واتساب', 'Riyadh only · we confirm on WhatsApp when it is ready')}</T>
            <View style={{ flexDirection: row, alignItems: 'center', gap: 4, marginTop: 4 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: colors.red }}>{L('اختر الفرع', 'Choose the branch')}</Text>
              <Icon name="chev" size={16} color={colors.red} flip={lang === 'ar'} />
            </View>
          </View>
          <Text style={[d.h, { color: colors.success }]}>{L('مجاني', 'Free')}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** «القياسات»: the frame on the stage with lens / bridge / total-width labels, then lens · bridge · temple. Nothing without data. */
export function Measurements({ fit, image }: { fit: Fit | null; image?: string | null }) {
  const { lang } = useI18n();
  const { row } = useDir();
  if (!fit || (fit.lens == null && fit.bridge == null && fit.temple == null)) return null;
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);
  const total = fit.width ?? (fit.lens != null && fit.bridge != null ? fit.lens * 2 + fit.bridge : undefined);
  const stats: [string, number | undefined][] = [[L('عرض العدسة', 'Lens width'), fit.lens], [L('الجسر', 'Bridge'), fit.bridge], [L('الذراع', 'Temple'), fit.temple]];
  return (
    <View testID="pdp-measure" style={{ gap: 12 }}>
      <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 26, color: colors.ink }}>{L('القياسات', 'Measurements')}</Text>
      </View>
      <View style={d.stage}>
        {image ? (
          <View style={{ height: 120, mixBlendMode: 'multiply' }}><Image source={sized(image, 600)} style={{ width: '100%', height: '100%' }} contentFit="contain" /></View>
        ) : null}
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, position: 'absolute', top: 14, left: 0, right: 0 }}>
          {fit.lens != null ? <View style={d.lab}><Text style={d.labTxt}>{`${fit.lens} mm`}</Text></View> : null}
          {fit.bridge != null ? <View style={d.lab}><Text style={d.labTxt}>{`${fit.bridge}`}</Text></View> : null}
        </View>
        {total != null ? <View style={[d.lab, { alignSelf: 'center', marginTop: 4 }]}><Text style={d.labTxt}>{lang === 'ar' ? `${total} mm العرض الكلي` : `${total} mm total width`}</Text></View> : null}
        <View style={{ flexDirection: row, justifyContent: 'space-around', marginTop: 12 }}>
          {stats.filter((x) => x[1] != null).map(([k, v]) => (
            <View key={k} style={{ alignItems: 'center' }}>
              <Text style={{ fontFamily: font.bold, fontSize: 20, lineHeight: 26, color: colors.ink }}>{v}</Text>
              <Text style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.muted }}>{k}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const d = StyleSheet.create({
  card: { borderWidth: 1, borderColor: colors.line2, borderRadius: radius.md, backgroundColor: colors.card, padding: 14, gap: 12, alignItems: 'flex-start' },
  h: { fontFamily: font.bold, fontSize: 17, lineHeight: 26, color: colors.ink },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  stage: { backgroundColor: colors.stage, borderRadius: radius.md, padding: 16, paddingTop: 40 },
  lab: { backgroundColor: colors.ink, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 },
  labTxt: { fontFamily: font.bold, fontSize: 11, lineHeight: 16, color: colors.onBrand },
});
