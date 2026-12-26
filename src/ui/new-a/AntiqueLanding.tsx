// Antique AlBarakat landing (uiux v1.0 app 14-antique; website /pages/classics). Opens for the `classic` collection
// in the Shop tab: photo hero, filter chips, «اختيارات الهواة» rail, «كيف نعرف أنها أصلية», «خزانة الكلاسيكيات» grid,
// and «شاهدها في فروعنا». Products, prices and stock are the live collection (useCatalog), nothing invented.
import React, { memo, useCallback, useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, e1, font, radius } from '../../theme';
import { useI18n } from '../../i18n';
import { Empty, Price, ProductCardSkeleton, Tag, T } from '../../ui';
import { Icon } from '../../kit/Icon';
import { useDir } from '../../discovery/dir';
import { useCatalog } from '../../discovery/useCatalog';
import { NO_FILTERS } from '../../discovery/filters';
import { productKind } from '../../catalog';
import { displayPrice, useOfferNow } from '../../offers';
import { useWishlist } from '../../store';
import { CONTACT } from '../../config';
import { sized, type Product } from '../../shopify';
import { PressableScale, haptic } from '../../discovery/motion';

const HERO = require('../../../assets/new-a/antique-hero.jpg');
export const ANTIQUE_HANDLES = ['classic', 'classics', 'antique', 'antique-albarakat'];
export const isAntique = (h?: string | null) => !!h && ANTIQUE_HANDLES.includes(h.toLowerCase());

type ChipId = 'all' | 'sun' | 'eye' | 'men' | 'women';
const pad2 = (n: number) => String(n).padStart(2, '0');

function Heart({ handle }: { handle: string }) {
  const { isWished, toggleWish } = useWishlist();
  const { t } = useI18n();
  const on = isWished(handle);
  return (
    <Pressable onPress={() => { haptic.tap(); toggleWish(handle); }} hitSlop={4} accessibilityRole="button" accessibilityLabel={t('wishlist')} accessibilityState={{ selected: on }}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name="heart" size={22} color={on ? colors.red : colors.ink} filled={on} />
    </Pressable>
  );
}

/** Numbered piece card: stage photo, sale tag, heart, «№ 01 · اختيار الهواة», two-line name, price. */
const PieceCard = memo(function PieceCard({ p, n, width, pick, onOpen }: { p: Product; n: number; width: number; pick?: boolean; onOpen: (h: string) => void }) {
  const { lang } = useI18n();
  const { row, start, end, rtl } = useDir();
  const pct = displayPrice(p, useOfferNow()).pct;
  const al = rtl ? 'right' : 'left';
  return (
    <PressableScale testID="antique-card" onPress={() => { haptic.tap(); onOpen(p.handle); }} accessibilityRole="button" accessibilityLabel={p.title} style={{ width, gap: 8 }}>
      <View style={a.stage}>
        {!!p.featuredImage?.url && <View style={[StyleSheet.absoluteFill, { mixBlendMode: 'multiply' }]}><Image source={sized(p.featuredImage.url, 480)} style={{ width: '100%', height: '100%' }} contentFit="contain" transition={200} cachePolicy="memory-disk" recyclingKey={p.id} /></View>}
        {pct > 0 ? <View style={[{ position: 'absolute', top: 10 }, end(10)]}><Tag label={`-${pct}%`} tone="sale" /></View> : null}
        {!p.availableForSale ? <View style={[{ position: 'absolute', bottom: 8 }, end(8)]}><Tag label={lang === 'ar' ? 'نفدت' : 'Sold'} tone="quiet" /></View> : null}
        <View style={[{ position: 'absolute', top: 2 }, start(2)]}><Heart handle={p.handle} /></View>
      </View>
      <View style={{ gap: 2 }}>
        <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 12, lineHeight: 18, color: colors.muted, textAlign: al }}>
          <Text style={{ fontFamily: font.bold, color: colors.red }}>{`\u2066№ ${pad2(n)}\u2069`}</Text>
          {pick ? (lang === 'ar' ? ' · اختيار الهواة' : ' · Collector pick') : ''}
        </Text>
        <Text numberOfLines={2} style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 23, color: colors.ink, textAlign: al, minHeight: 46 }}>{p.title}</Text>
        <View style={{ flexDirection: row }}><Price p={p} size={17} whole /></View>
      </View>
    </PressableScale>
  );
});

export function AntiqueLanding({ onBack, onSearch, onWishlist, onOpen, onAll }: {
  onBack: () => void; onSearch: () => void; onWishlist: () => void; onOpen: (handle: string) => void;
  /** Opens the full collection as the normal list (filters, sort). */
  onAll: () => void;
}) {
  const { lang } = useI18n();
  const { row, rtl, flip } = useDir();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [chip, setChip] = useState<ChipId>('all');
  const filters = useMemo(() => ({ ...NO_FILTERS, gender: chip === 'men' ? 'men' : chip === 'women' ? 'women' : 'all' }), [chip]);
  const { items, loading, hasNext, error, reload } = useCatalog({ text: '', cat: null, collection: 'classic', filters, sortId: 'web', pageSize: 24 });
  const shown = useMemo(() => (chip === 'sun' ? items.filter((p) => productKind(p) === 'sun') : chip === 'eye' ? items.filter((p) => productKind(p) === 'eyeglasses') : items), [items, chip]);
  const picks = shown.slice(0, 6);
  const rest = shown.slice(6, 18);
  const colW = (width - 32 - 12) / 2;
  const al = rtl ? 'right' : 'left';
  const chips: { id: ChipId; label: string }[] = [
    { id: 'all', label: L('الكل', 'All') }, { id: 'sun', label: L('شمسية', 'Sunglasses') }, { id: 'eye', label: L('طبية', 'Eyeglasses') },
    { id: 'men', label: L('رجالي', 'Men') }, { id: 'women', label: L('نسائي', 'Women') },
  ];
  const steps = [
    [L('ختم الذراع', 'The temple stamp'), L('اسم العلامة ورقم الموديل والمقاس. نقرأه ونصوّره ونطابقه مع سجلاتنا', 'Brand, model number and size. We read it, photograph it and match it to our records')],
    [L('قطع ما لبسها أحد', 'Never worn'), L('نفحص حالتها قبل عرضها، وأي ملاحظة نذكرها في صفحة القطعة', 'We check each piece before it is listed, and any note is on its page')],
    [L('العلبة الأصلية', 'The original case'), L('حين تتوفر العلبة نذكرها في صفحة القطعة ونسلّمها معها', 'When the case exists we say so on the page and it comes with the piece')],
  ];
  const renderItem = useCallback(({ item, index }: { item: Product; index: number }) => (
    <PieceCard p={item} n={index + 7} width={colW} onOpen={onOpen} />
  ), [colW, onOpen]);

  const header = (
    <View>
      {/* Hero: photo, red wash from the bottom, kicker, title, line. Floating back / search / wishlist on top. */}
      <View style={{ height: 356 + insets.top, backgroundColor: colors.red }}>
        <Image source={HERO} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" accessibilityIgnoresInvertColors />
        <LinearGradient colors={['rgba(221,23,33,0)', 'rgba(221,23,33,0.35)', 'rgba(221,23,33,0.92)']} locations={[0.35, 0.6, 0.9]} style={StyleSheet.absoluteFill} />
        <View style={[a.heroText, { alignItems: rtl ? 'flex-end' : 'flex-start' }]}>
          <Text style={[a.kicker, { textAlign: al }]}>{L('نظارات البركات · منذ 1980', 'Barakat Optical · since 1980')}</Text>
          <Text accessibilityRole="header" style={[a.title, { textAlign: al }]}>{L('أنتيك البركات', 'Antique AlBarakat')}</Text>
          <Text style={[a.sub, { textAlign: al }]}>{L('قطع أصلية من زمنها', 'Original pieces from their era')}</Text>
        </View>
        <View style={[a.bar, { top: insets.top + 8, flexDirection: row }]}>
          <Pressable testID="antique-back" onPress={onBack} style={[a.round, e1]} accessibilityRole="button" accessibilityLabel={L('رجوع', 'Back')}>
            <Icon name="back" size={22} color={colors.ink} flip={rtl} />
          </Pressable>
          <View style={{ flex: 1 }} />
          <View style={{ flexDirection: row, gap: 8 }}>
            <Pressable testID="plp-search" onPress={onSearch} style={[a.round, e1]} accessibilityRole="button" accessibilityLabel={L('بحث', 'Search')}><Icon name="search" size={22} color={colors.ink} /></Pressable>
            <Pressable onPress={onWishlist} style={[a.round, e1]} accessibilityRole="button" accessibilityLabel={L('المفضلة', 'Wishlist')}><Icon name="heart" size={22} color={colors.ink} /></Pressable>
          </View>
        </View>
      </View>

      <FlatList horizontal inverted={flip} data={chips} keyExtractor={(c) => c.id} showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 16 }}
        renderItem={({ item }) => (
          <Pressable testID={`antique-chip-${item.id}`} onPress={() => { haptic.tap(); setChip(item.id); }} accessibilityRole="button" accessibilityState={{ selected: chip === item.id }}
            style={[a.chip, chip === item.id && { backgroundColor: colors.ink, borderColor: colors.ink }]}>
            <Text style={{ fontFamily: font.bold, fontSize: 14, color: chip === item.id ? colors.onBrand : colors.ink }}>{item.label}</Text>
          </Pressable>
        )} />

      {loading ? (
        <View style={{ flexDirection: row, gap: 12, padding: 16 }}><ProductCardSkeleton width={colW} /><ProductCardSkeleton width={colW} /></View>
      ) : error ? (
        <Empty icon="cloud-offline-outline" text={L('تعذّر التحميل', 'Could not load')} action={{ label: L('إعادة المحاولة', 'Try again'), onPress: reload }} />
      ) : !shown.length ? (
        <Empty icon="search-outline" text={L('لا توجد قطع بهذا الاختيار', 'No pieces for this choice')} />
      ) : (<>
        <View style={[a.head, { flexDirection: row }]}>
          <Text style={a.h2}>{L('اختيارات الهواة', 'Collector picks')}</Text>
        </View>
        <FlatList horizontal inverted={flip} data={picks} keyExtractor={(p) => p.id} showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}
          renderItem={({ item, index }) => <PieceCard p={item} n={index + 1} pick width={184} onOpen={onOpen} />} />

        <View style={a.redCard}>
          <Text style={[a.redTitle, { textAlign: al }]}>{L('كيف نعرف أنها أصلية', 'How we know it is original')}</Text>
          {steps.map(([h, b], i) => (
            <View key={h} style={{ flexDirection: row, gap: 14, alignItems: 'flex-start' }}>
              <View style={a.num}><Text style={a.numTxt}>{pad2(i + 1)}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={[a.stepH, { textAlign: al }]}>{h}</Text>
                <Text style={[a.stepB, { textAlign: al }]}>{b}</Text>
              </View>
            </View>
          ))}
        </View>

        {rest.length > 0 ? <View style={[a.head, { flexDirection: row, paddingBottom: 0 }]}><Text style={a.h2}>{L('خزانة الكلاسيكيات', 'The classics vault')}</Text></View> : null}
      </>)}
    </View>
  );

  const footer = (
    <View style={{ gap: 16, paddingTop: 8 }}>
      {!loading && !error && (hasNext || shown.length > 18) ? (
        <Pressable testID="antique-all" onPress={onAll} accessibilityRole="button" style={a.all}>
          <Text style={{ fontFamily: font.bold, fontSize: 16, color: colors.ink }}>{L('عرض كل القطع', 'See all pieces')}</Text>
        </Pressable>
      ) : null}
      {!loading && !error ? (
        <Pressable testID="antique-branches" onPress={() => Linking.openURL(`tel:${(CONTACT.hotlineDisplay || '800 124 8882').replace(/\s/g, '')}`).catch(() => {})} accessibilityRole="button"
          style={[a.branchCard, { flexDirection: row }]}>
          <View style={a.ring}><Icon name="store" size={24} color={colors.onBrand} /></View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[a.redTitle, { textAlign: al }]}>{L('شاهدها في فروعنا', 'See them in our branches')}</Text>
            <T style={{ color: colors.onBrand, fontSize: 13 }}>{L('قطع أخرى من الأنتيك معروضة في الفروع. اسأل عنها على الخط الساخن', 'More antique pieces are on show in branches. Ask about them on the hotline')}</T>
            <Text style={{ fontFamily: font.bold, fontSize: 14, color: colors.onBrand, textAlign: al, writingDirection: 'ltr' }}>{CONTACT.hotlineDisplay || '800 124 8882'}</Text>
          </View>
          <Icon name="chev" size={20} color={colors.onBrand} flip={rtl} />
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <FlatList testID="antique-landing" data={loading || error ? [] : rest} keyExtractor={(p) => p.id} numColumns={2}
      columnWrapperStyle={{ gap: 12, paddingHorizontal: 16, flexDirection: row }} contentContainerStyle={{ gap: 20, paddingBottom: 40 }}
      ListHeaderComponent={header} ListFooterComponent={footer} renderItem={renderItem}
      showsVerticalScrollIndicator={false} />
  );
}

const a = StyleSheet.create({
  heroText: { position: 'absolute', left: 16, right: 16, bottom: 18, gap: 2 },
  kicker: { fontFamily: font.bold, fontSize: 12, lineHeight: 18, color: colors.onBrand },
  title: { fontFamily: font.black, fontSize: 30, lineHeight: 42, color: colors.onBrand },
  sub: { fontFamily: font.bold, fontSize: 16, lineHeight: 24, color: colors.onBrand },
  bar: { position: 'absolute', left: 16, right: 16, alignItems: 'center' },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  chip: { height: 36, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  head: { paddingHorizontal: 16, paddingTop: 28, paddingBottom: 14, alignItems: 'center', justifyContent: 'space-between' },
  h2: { fontFamily: font.bold, fontSize: 20, lineHeight: 30, color: colors.ink },
  stage: { aspectRatio: 4 / 3, borderRadius: radius.md, backgroundColor: colors.stage, overflow: 'hidden' },
  redCard: { marginHorizontal: 16, marginTop: 24, backgroundColor: colors.red, borderRadius: radius.md, padding: 18, gap: 14 },
  redTitle: { fontFamily: font.bold, fontSize: 16, lineHeight: 24, color: colors.onBrand },
  num: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  numTxt: { fontFamily: font.bold, fontSize: 14, color: colors.onBrand },
  stepH: { fontFamily: font.bold, fontSize: 16, lineHeight: 24, color: colors.onBrand },
  stepB: { fontFamily: font.regular, fontSize: 14, lineHeight: 22, color: colors.onBrandSoft },
  branchCard: { marginHorizontal: 16, backgroundColor: colors.red, borderRadius: radius.md, padding: 16, gap: 14, alignItems: 'center' },
  all: { marginHorizontal: 16, height: 52, borderRadius: radius.md, borderWidth: 1.5, borderColor: colors.ink, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 48, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
});
