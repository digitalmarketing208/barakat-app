import React, { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { useDir } from '../discovery/dir';
import { T } from '../ui';
import { Product, fetchProducts, money, sized } from '../shopify';
import { visible } from '../catalog/visibility';
import { fetchUpsells, quickVariant } from './api';
import { useS } from './strings';
import type { RootParams } from '../types';

const SOLUTION = /solution|saline|multi-?purpose|محلول/i;
const price = (p: Product) => Number(p.priceRange.minVariantPrice.amount);

/**
 * "كمّل طلبك": up to 6 low-price add-ons. Frames get cleaner, case and clip-ons; contact lenses get lens solution first.
 * Never the current product, internal products or sold-out items. No items: nothing is rendered (no heading, no gap).
 */
export function CompleteLook({ product, kind }: { product: Product; kind: 'frame' | 'contact' }) {
  const { lang, t } = useI18n();
  const { flip } = useDir();
  const s = useS();
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { addToCart } = useStore();
  const [items, setItems] = useState<Product[]>([]);
  const [done, setDone] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const L = lang === 'ar' ? 'AR' : 'EN';
    const load = kind === 'frame'
      ? fetchUpsells([product.handle], [product.handle], L).then((u) => u.map((x) => x.product))
      : fetchProducts({ query: 'product_type:Accessories AND available_for_sale:true', first: 20, lang: L }).then((r) => [...r.products].sort((a, b) => Number(SOLUTION.test(`${b.title} ${b.tags.join(' ')}`)) - Number(SOLUTION.test(`${a.title} ${a.tags.join(' ')}`))));
    load.then((list) => {
      if (!alive) return;
      const ok = visible(list).filter((x) => x.handle !== product.handle && x.availableForSale);
      // contact lenses keep the solution-first order; frames show the cheapest add-ons first
      setItems((kind === 'frame' ? [...ok].sort((a, b) => price(a) - price(b)) : ok).slice(0, 6));
    }).catch(() => { if (alive) setItems([]); });
    return () => { alive = false; };
  }, [product.handle, kind, lang]);

  if (!items.length) return null;
  const add = async (p: Product) => {
    const v = quickVariant(p);
    if (!v) { nav.push('Product', { handle: p.handle }); return; }
    setBusy(p.handle);
    try { await addToCart(v.id); setDone((d) => ({ ...d, [p.handle]: true })); Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); }
    catch { /* the cart reports its own failure */ } finally { setBusy(null); }
  };
  return (
    <View testID="pdp-complete-look" style={{ marginTop: 24, gap: 12 }}>
      <T accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 18, paddingHorizontal: 16 }}>{s('completeLook')}</T>
      <FlatList horizontal inverted={flip} data={items} keyExtractor={(x) => x.id} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        renderItem={({ item }) => {
          const added = !!done[item.handle];
          return (
            <View style={st.card}>
              <Pressable accessibilityRole="button" accessibilityLabel={item.title} onPress={() => nav.push('Product', { handle: item.handle })} style={{ gap: 6 }}>
                <View style={st.img}>{item.featuredImage ? <Image source={sized(item.featuredImage.url, 240)} style={{ width: '100%', height: '100%' }} contentFit="contain" /> : null}</View>
                <T numberOfLines={2} style={{ fontSize: 12, minHeight: 36 }}>{item.title}</T>
                <T style={{ fontFamily: font.bold, fontSize: 14 }}>{money(item.priceRange.minVariantPrice)} {t('sar')}</T>
              </Pressable>
              <Pressable testID="pdp-complete-look-add" accessibilityRole="button" accessibilityLabel={`${added ? s('added') : s('add')}: ${item.title}`} disabled={busy === item.handle}
                onPress={() => add(item)} style={[st.btn, added && { backgroundColor: colors.success, borderColor: colors.success }]}>
                <T style={{ fontFamily: font.bold, fontSize: 12, color: added ? colors.onBrand : colors.text }}>{added ? s('added') : quickVariant(item) ? s('add') : s('choose')}</T>
              </Pressable>
            </View>
          );
        }} />
    </View>
  );
}

const st = StyleSheet.create({
  card: { width: 140, gap: 8, padding: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  img: { height: 96, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  btn: { minHeight: 44, borderRadius: radius.pill, borderWidth: 1.5, borderColor: colors.black, alignItems: 'center', justifyContent: 'center' },
});
