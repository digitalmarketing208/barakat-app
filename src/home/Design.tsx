// Home sections as designed in v2.6.0 (uiux/out/screens/app/03-home.html). Every number, product, price and photo
// comes from the Storefront API or the shop's own files: nothing here is sample content.
import React, { useCallback, useState } from 'react';
import { FlatList, ListRenderItem, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, e1, font, gutter, radius } from '../theme';
import { useI18n } from '../i18n';
import { useDir } from '../discovery/dir';
import { PressableScale, haptic } from '../discovery/motion';
import { BetaTag, Button, Chip, ProductCard, ProductCardSkeleton, SectionHeader, Tag } from '../ui';
import { Icon } from '../kit/Icon';
import { useProducts } from '../useProducts';
import { Product, money, sized } from '../shopify';
import { CATEGORIES } from '../catalog';
import { TILES } from '../siteData';
import { LENSES, useLensAddons } from '../LensPicker';
import { prices } from '../discovery/filters';
import { usePriceLabel } from '../discovery/FilterSheet';
import { currencyLabel } from '../country/money';
import { activeStore, LENS_TRYON, TRYON_V2 } from '../config';
import { hasBranches } from '../branches';
import { useTryOnIndex } from '../tryon/index';
import type { RootParams } from '../types';

type Nav = NativeStackNavigationProp<RootParams>;
const CARD_W = 168;

/** Four category circles (72dp, stage fill): the best-selling product photo of each category, multiplied onto the stage. */
function Circle({ id, label, onPress }: { id: string; label: string; onPress: () => void }) {
  const cat = CATEGORIES.find((c) => c.id === id)!;
  const { items } = useProducts(cat.query, 'BEST_SELLING', false, 1, cat.collection);
  const url = items[0]?.featuredImage?.url;
  const cover = id === 'lenses';
  return (
    <PressableScale to={0.95} haptics onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
      <View style={st.circle}>
        {url ? (
          <View style={cover ? { width: '100%', height: '100%', transform: [{ scale: 1.5 }] } : st.blend}>
            <Image source={sized(url, 240)} style={{ width: '100%', height: '100%' }} contentFit={cover ? 'cover' : 'contain'} transition={150} />
          </View>
        ) : null}
      </View>
      <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 12.5, lineHeight: 18, color: colors.ink }}>{label}</Text>
    </PressableScale>
  );
}
export function CategoryCircles({ onCategory }: { onCategory: (id: string) => void }) {
  const { lang } = useI18n();
  const { row } = useDir();
  const items: [string, string, string][] = [['eyeglasses', 'طبية', 'Optical'], ['sunglasses', 'شمسية', 'Sun'], ['lenses', 'عدسات', 'Lenses'], ['kids', 'أطفال', 'Kids']];
  return (
    <View testID="home-circles" style={{ flexDirection: row, paddingHorizontal: gutter, gap: 6, marginTop: 6 }}>
      {items.map(([id, ar, en]) => <Circle key={id} id={id} label={lang === 'ar' ? ar : en} onPress={() => onCategory(id)} />)}
    </View>
  );
}

/** Free eye test card: red lens icon, nearest branch with its real distance (only when location is known), "Book". */
export function EyeTestCard({ nearest, km, onPress }: { nearest?: string; km?: number | null; onPress: () => void }) {
  const { lang } = useI18n();
  const { row, rtl } = useDir();
  const ar = lang === 'ar';
  if (!hasBranches()) return null;
  const sub = nearest
    ? `${ar ? 'أقرب فرع' : 'Nearest'}: ${nearest}${km != null ? ` · ${km < 10 ? km.toFixed(1) : Math.round(km)} ${ar ? 'كم' : 'km'}` : ''}`
    : ar ? 'في كل فروع نظارات البركات' : 'At every Barakat Optical branch';
  return (
    <View testID="home-eyetest" style={[st.card, e1, { flexDirection: row, marginHorizontal: gutter, marginTop: 16 }]}>
      <View style={st.redLens}><Icon name="eye" size={24} color={colors.onBrand} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 24, color: colors.ink, textAlign: rtl ? 'right' : 'left' }}>{ar ? 'فحص نظر مجاني' : 'Free eye test'}</Text>
        <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: rtl ? 'right' : 'left' }}>{sub}</Text>
      </View>
      <Button small variant="secondary" title={ar ? 'احجز' : 'Book'} onPress={onPress} testID="home-eyetest-book" />
    </View>
  );
}

/** Try-on entry (2.6.0): frames on your face at true size, and coloured lenses on your eyes. Both are marked Beta. */
export function TryOnCard() {
  const nav = useNavigation<Nav>();
  const { lang } = useI18n();
  const { row, rtl } = useDir();
  const n = useTryOnIndex();
  const ar = lang === 'ar';
  if (!TRYON_V2 || (!n && !LENS_TRYON)) return null;
  const al = rtl ? 'right' : 'left';
  return (
    <View testID="home-tryon" style={[st.card, e1, { marginHorizontal: gutter, marginTop: 12, flexDirection: 'column', alignItems: 'stretch', gap: 12 }]}>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 12 }}>
        <View style={[st.redLens, { backgroundColor: colors.ink }]}><Icon name="face" size={24} color={colors.onBrand} /></View>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
            <Text style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 24, color: colors.ink, textAlign: al }}>{ar ? 'جرّبها على وجهك' : 'Try it on your face'}</Text>
            <BetaTag />
          </View>
          <Text numberOfLines={2} style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: al }}>
            {ar ? `بكاميرا جوالك${n ? ` · ${n} نظارة` : ''}` : `With your phone's camera${n ? ` · ${n} frames` : ''}`}
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: row, gap: 8 }}>
        {n ? <Button small title={ar ? 'جرّب النظارات' : 'Try frames'} onPress={() => nav.navigate('TryOn')} style={{ flex: 1 }} testID="home-tryon-frames" /> : null}
        {LENS_TRYON ? <Button small variant="secondary" title={ar ? 'جرّب العدسات' : 'Try lenses'} onPress={() => nav.navigate('LensTryOn', { handle: 'colored-contact-lenses-lensme-honey' })} style={{ flex: 1 }} testID="home-tryon-lenses" /> : null}
      </View>
    </View>
  );
}

/** Product rail with the design heading ("All" link in red). Hidden when the list is empty. */
export function DesignRail({ title, query, collection, sort = 'BEST_SELLING', reverse = false, onAll, onOpen, testID }: {
  title: string; query: string; collection?: string; sort?: 'BEST_SELLING' | 'CREATED_AT'; reverse?: boolean; onAll: () => void; onOpen: (h: string) => void; testID?: string;
}) {
  const { lang } = useI18n();
  const { row, flip } = useDir();
  const { items, loading } = useProducts(query, sort, reverse, 10, collection);
  const renderItem = useCallback<ListRenderItem<Product>>(({ item }) => <ProductCard p={item} width={CARD_W} onOpen={onOpen} />, [onOpen]);
  if (!loading && !items.length) return null;
  return (
    <View testID={testID}>
      <SectionHeader title={title} action={lang === 'ar' ? 'الكل' : 'All'} onAction={onAll} testID="home-rail-title" />
      {loading && !items.length ? (
        <View style={{ flexDirection: row, paddingHorizontal: gutter, gap: 12, overflow: 'hidden' }}>{[0, 1, 2].map((i) => <ProductCardSkeleton key={i} width={CARD_W} />)}</View>
      ) : (
        <FlatList horizontal inverted={flip} data={items} keyExtractor={(p) => p.id} showsHorizontalScrollIndicator={false} initialNumToRender={3} windowSize={5}
          contentContainerStyle={{ paddingHorizontal: gutter, gap: 12 }} renderItem={renderItem} />
      )}
    </View>
  );
}

/** "Prescription lenses at online-only prices": live prices of the first three lens packages from Shopify. */
export function LensPriceBanner({ onPress }: { onPress: () => void }) {
  const { lang } = useI18n();
  const { row, rtl } = useDir();
  const addons = useLensAddons();
  const ar = lang === 'ar';
  const label: Record<string, string> = { 'lens-addon-uv': 'UV PROTECT', 'lens-addon-gamers': 'GAMERS', 'lens-addon-blue-cut': 'BLUE CUT', 'lens-addon-night-driving': 'NIGHT DRIVE' };
  const list = ['lens-addon-uv', 'lens-addon-gamers', 'lens-addon-blue-cut'].map((h) => ({ h, a: addons?.[h] ?? null })).filter((x) => LENSES.some((l) => l.handle === x.h) && x.a);
  if (!list.length) return null;
  const cur = currencyLabel(activeStore().currency, lang);
  return (
    <Pressable testID="home-lens-prices" onPress={onPress} accessibilityRole="button" style={st.web}>
      <View style={{ alignSelf: rtl ? 'flex-end' : 'flex-start' }}><Tag label={ar ? 'حصري أونلاين' : 'Online only'} tone="web" /></View>
      <Text style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 26, color: colors.ink, textAlign: rtl ? 'right' : 'left', marginTop: 6 }}>{ar ? 'عدسات طبية بأسعار حصرية أونلاين' : 'Prescription lenses at online-only prices'}</Text>
      <View style={{ flexDirection: row, gap: 8, marginTop: 12 }}>
        {list.map(({ h, a }) => (
          <View key={h} style={st.priceBox}>
            <Text style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 22, color: colors.ink }}>{money({ amount: String(a!.price) })}<Text style={{ fontFamily: font.regular, fontSize: 12 }}> {cur}</Text></Text>
            <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 12, lineHeight: 18, color: colors.muted }}>{label[h]}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

/** Men / women photo tiles (the shop's own home-page model photos). */
export function GenderTiles({ onGender }: { onGender: (g: 'men' | 'women') => void }) {
  const { lang } = useI18n();
  const { row, rtl } = useDir();
  const ar = lang === 'ar';
  const img = (k: 'gamer' | 'sunglasses') => TILES.find((t) => t.key === k)?.img;
  const tiles: { g: 'men' | 'women'; title: string; img?: string }[] = [
    { g: 'men', title: ar ? 'رجالي' : 'Men', img: img('gamer') },
    { g: 'women', title: ar ? 'نسائي' : 'Women', img: img('sunglasses') },
  ];
  return (
    <View testID="home-gender" style={{ flexDirection: row, gap: 12, paddingHorizontal: gutter, marginTop: 24 }}>
      {tiles.map((t) => (
        <PressableScale key={t.g} to={0.97} haptics onPress={() => onGender(t.g)} accessibilityRole="button" accessibilityLabel={t.title} style={st.tile}>
          {t.img ? <Image source={t.img} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ top: '18%', left: '50%' }} transition={200} /> : null}
          <LinearGradient pointerEvents="none" colors={['rgba(17,17,17,0)', 'rgba(17,17,17,0.62)']} locations={[0.45, 1]} style={StyleSheet.absoluteFill} />
          <Text style={{ fontFamily: font.bold, fontSize: 20, lineHeight: 30, color: colors.onBrand, textAlign: rtl ? 'right' : 'left' }}>{t.title}</Text>
        </PressableScale>
      ))}
    </View>
  );
}

/** "Shop by price": the store's own price bands as chips. */
export function PriceChips({ onPrice }: { onPrice: (id: string) => void }) {
  const { lang } = useI18n();
  const { flip } = useDir();
  const label = usePriceLabel();
  return (
    <View testID="home-price">
      <SectionHeader title={lang === 'ar' ? 'تسوّق حسب السعر' : 'Shop by price'} />
      <FlatList horizontal inverted={flip} data={prices()} keyExtractor={(p) => p.id} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, gap: 8 }}
        renderItem={({ item }) => <Chip label={label(item.id)} onPress={() => onPrice(item.id)} />} />
    </View>
  );
}

const HOUSE: { name: string; handle: string }[] = [
  { name: 'Selfie', handle: 'selfie' }, { name: 'Badaro', handle: 'badaro-by-barakat' }, { name: 'Blue Beat', handle: 'blue-beat' }, { name: 'Galia', handle: 'galia' },
  { name: 'Monaco', handle: 'monaco' }, { name: 'Ultra Lite', handle: 'ultra-lite' }, { name: 'Aziz', handle: 'aziz-by-barakat' }, { name: 'She', handle: 'she-by-barakat' }, { name: 'R&B', handle: 'r-b' },
];
/** "Barakat brands": house-brand chips (Selfie first) and the picked brand's best sellers. */
export function HouseBrands({ onAll, onOpen }: { onAll: (handle: string, name: string) => void; onOpen: (h: string) => void }) {
  const { lang } = useI18n();
  const { row, flip } = useDir();
  const [i, setI] = useState(1); // Selfie has its own rail right above
  const b = HOUSE[i];
  const { items, loading } = useProducts('available_for_sale:true', 'BEST_SELLING', false, 10, b.handle);
  const renderItem = useCallback<ListRenderItem<Product>>(({ item }) => <ProductCard p={item} width={CARD_W} onOpen={onOpen} />, [onOpen]);
  return (
    <View testID="home-house-brands">
      <SectionHeader title={lang === 'ar' ? 'علامات البركات' : 'Barakat brands'} action={lang === 'ar' ? 'الكل' : 'All'} onAction={() => onAll(b.handle, b.name)} />
      <FlatList horizontal inverted={flip} data={HOUSE} keyExtractor={(x) => x.handle} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: gutter, gap: 8 }}
        renderItem={({ item, index }) => <Chip label={item.name} active={index === i} onPress={() => { haptic.tap(); setI(index); }} />} />
      <View style={{ height: 8 }} />
      {loading && !items.length ? (
        <View style={{ flexDirection: row, paddingHorizontal: gutter, gap: 12, overflow: 'hidden' }}>{[0, 1, 2].map((k) => <ProductCardSkeleton key={k} width={CARD_W} />)}</View>
      ) : (
        <FlatList horizontal inverted={flip} data={items} keyExtractor={(p) => p.id} showsHorizontalScrollIndicator={false} initialNumToRender={3} windowSize={5}
          contentContainerStyle={{ paddingHorizontal: gutter, gap: 12 }} renderItem={renderItem} />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  circle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.stage, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  blend: { width: '78%', height: '78%', mixBlendMode: 'multiply' },
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 16, alignItems: 'center', gap: 12 },
  redLens: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  web: { marginHorizontal: gutter, marginTop: 24, padding: 16, borderRadius: radius.md, backgroundColor: colors.goldSoft, borderWidth: 1, borderColor: colors.goldLine },
  priceBox: { flex: 1, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.line, paddingVertical: 10, alignItems: 'center' },
  tile: { flex: 1, height: 210, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.stage, justifyContent: 'flex-end', padding: 14 },
});
