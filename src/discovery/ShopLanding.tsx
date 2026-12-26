// Shop tab landing as designed in v2.6.0 (uiux 31-shop): category cards, the live sale banner, the brand and
// Antique rows, and "shop your way" (size, finder, try-on). Photos are each category's best seller from the Storefront.
import React from 'react';
import { useTryOnIndex } from '../tryon/index';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, gutter, radius } from '../theme';
import { useI18n } from '../i18n';
import { useDir } from './dir';
import { PressableScale } from './motion';
import { Icon, IconName } from '../kit/Icon';
import { CATEGORIES } from '../catalog';
import { useProducts } from '../useProducts';
import { sized } from '../shopify';
import { SALE_COLLECTION, SALE_ENDS_AT } from '../siteData';
import { useOfferNow } from '../offers';
import { TRYON_V2 } from '../config';
import { BetaTag, SectionHeader } from '../ui';
import type { RootParams } from '../types';
import { prices } from './filters';
import { usePriceLabel } from './FilterSheet';

function CatCard({ id, title, sub, onPress }: { id: string; title: string; sub: string; onPress: () => void }) {
  const cat = CATEGORIES.find((c) => c.id === id)!;
  const { rtl } = useDir();
  const { items } = useProducts(cat.query, 'BEST_SELLING', false, 1, cat.collection);
  const url = items[0]?.featuredImage?.url;
  const al = rtl ? 'right' : 'left';
  return (
    <PressableScale testID={`shop-cat-${id}`} to={0.97} haptics onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={{ flexBasis: '47%', flexGrow: 1 }}>
      <View style={st.cat}>
      <View style={{ height: 64, alignItems: 'center' }}>
        {url ? <View style={{ width: 130, height: 64, backgroundColor: colors.stage }}><View style={st.blend}><Image source={sized(url, 320)} style={{ width: 130, height: 64 }} contentFit="contain" /></View></View> : null}
      </View>
      <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 24, color: colors.ink, textAlign: al }}>{title}</Text>
      <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: al }}>{sub}</Text>
      </View>
    </PressableScale>
  );
}

function Row({ icon, title, sub, onPress, last }: { icon: IconName; title: string; sub?: string; onPress: () => void; last?: boolean }) {
  const { row, rtl } = useDir();
  const al = rtl ? 'right' : 'left';
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={title} style={[st.row, { flexDirection: row }, !last && { borderBottomWidth: 1, borderBottomColor: colors.line }]}>
      <View style={st.icw}><Icon name={icon} size={24} color={colors.ink} /></View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 24, color: colors.ink, textAlign: al }}>{title}</Text>
        {sub ? <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: al }}>{sub}</Text> : null}
      </View>
      <View style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}><Icon name="chev" size={18} color={colors.line2} /></View>
    </Pressable>
  );
}

export function ShopLanding({ onCategory, onCollection, onPrice }: { onCategory: (id: string) => void; onCollection: (handle: string, title: string) => void; onPrice?: (id: string) => void }) {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const canTry = useTryOnIndex() > 0;
  const { lang } = useI18n();
  const { row, rtl, flip } = useDir();
  const priceLabel = usePriceLabel();
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const saleOn = useOfferNow() < Date.parse(SALE_ENDS_AT);
  const way = (icon: IconName, label: string, onPress: () => void, beta?: boolean) => (
    <Pressable key={label} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[st.way, { flexDirection: row }]}>
      <Icon name={icon} size={18} color={colors.ink} />
      <Text style={{ fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.ink }}>{label}</Text>
      {beta ? <BetaTag /> : null}
    </Pressable>
  );
  return (
    <ScrollView testID="shop-landing" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
      <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 12, paddingHorizontal: gutter, paddingTop: 12 }}>
        <CatCard id="eyeglasses" title={L('نظارات طبية', 'Eyeglasses')} sub={L('إطارات وعدسات طبية', 'Frames and prescription lenses')} onPress={() => onCategory('eyeglasses')} />
        <CatCard id="sunglasses" title={L('نظارات شمسية', 'Sunglasses')} sub={L('رجالي ونسائي', 'Men and women')} onPress={() => onCategory('sunglasses')} />
        <CatCard id="lenses" title={L('عدسات لاصقة', 'Contact lenses')} sub={L('ملونة وشفافة', 'Coloured and clear')} onPress={() => onCategory('lenses')} />
        <CatCard id="kids" title={L('أطفال', 'Kids')} sub={L('طبية وشمسية', 'Optical and sun')} onPress={() => onCategory('kids')} />
      </View>
      {saleOn ? (
        <PressableScale testID="shop-sale" to={0.98} haptics onPress={() => onCollection(SALE_COLLECTION, L('تخفيضات نهاية العام', 'End of year sale'))} accessibilityRole="button"
          style={[st.sale, { flexDirection: row }]}>
          <Text style={{ fontFamily: font.bold, fontSize: 22, lineHeight: 28, color: colors.onBrand }}>70%</Text>
          <Text style={{ flex: 1, fontFamily: font.bold, fontSize: 15, lineHeight: 24, color: colors.onBrand, textAlign: rtl ? 'right' : 'left' }}>{L('تخفيضات نهاية العام', 'End of year sale')}</Text>
          <View style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}><Icon name="chev" size={18} color={colors.onBrand} /></View>
        </PressableScale>
      ) : null}
      <View style={st.card}>
        <Row icon="star" title={L('علامات البركات', 'Barakat brands')} sub="Selfie · Galia · Badaro" onPress={() => onCollection('barakat-brands', L('علامات البركات', 'Barakat brands'))} />
        <Row icon="shield" title={L('أنتيك البركات', 'Antique AlBarakat')} sub={L('قطع أصلية من زمنها', 'Original pieces from their era')} onPress={() => onCollection('classic', L('أنتيك البركات', 'Antique AlBarakat'))} />
        <Row icon="globe" title={L('العلامات العالمية', 'International brands')} onPress={() => onCollection('brands-all-collections', L('العلامات العالمية', 'International brands'))} />
        <Row icon="gift" title={L('الإكسسوارات', 'Accessories')} onPress={() => onCategory('accessories')} last />
      </View>
      <SectionHeader title={L('تسوّق بطريقتك', 'Shop your way')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={flip ? { transform: [{ scaleX: -1 }] } : undefined}
        contentContainerStyle={{ gap: 8, paddingHorizontal: gutter }}>
        {[way('ruler', L('مقاسي', 'My size'), () => nav.navigate('SizeFinder')),
          way('tune', L('ساعدني أختار', 'Help me choose'), () => nav.navigate('Finder')),
          TRYON_V2 && canTry ? way('face', L('جرّب على وجهك', 'Try on your face'), () => nav.navigate('TryOn'), true) : null,
        ].filter(Boolean).map((n, i) => <View key={i} style={flip ? { transform: [{ scaleX: -1 }] } : undefined}>{n}</View>)}
      </ScrollView>
      {onPrice ? (<>
        <SectionHeader title={L('تسوّق حسب السعر', 'Shop by price')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={flip ? { transform: [{ scaleX: -1 }] } : undefined}
          contentContainerStyle={{ gap: 8, paddingHorizontal: gutter }}>
          {prices().map((x) => (
            <View key={x.id} style={flip ? { transform: [{ scaleX: -1 }] } : undefined}>
              <Pressable testID={`shop-price-${x.id}`} onPress={() => onPrice(x.id)} accessibilityRole="button" style={[st.way, { flexDirection: row }]}>
                <Text style={{ fontFamily: font.regular, fontSize: 14, lineHeight: 20, color: colors.ink }}>{priceLabel(x.id)}</Text>
              </Pressable>
            </View>
          ))}
        </ScrollView>
      </>) : null}
    </ScrollView>
  );
}

const st = StyleSheet.create({
  blend: { width: 130, height: 64, mixBlendMode: 'multiply' },
  cat: { backgroundColor: colors.stage, borderRadius: radius.md, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, gap: 0 },
  sale: { marginHorizontal: gutter, marginTop: 12, height: 52, borderRadius: radius.md, backgroundColor: colors.red, alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  card: { marginHorizontal: gutter, marginTop: 12, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line },
  row: { alignItems: 'center', gap: 12, minHeight: 58, paddingVertical: 6, paddingHorizontal: 14 },
  icw: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center' },
  way: { height: 44, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line2, backgroundColor: colors.card, alignItems: 'center', gap: 6 },
});
