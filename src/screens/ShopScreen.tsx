import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Platform, Pressable, RefreshControl, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Ionicons from '../kit/Ion';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius, shadow } from '../theme';
import { useI18n } from '../i18n';
import { Button, Chip, Empty, ErrorState, ProductCard, ProductCardSkeleton, ProductRow, ProductRowSkeleton, T } from '../ui';
import { CATEGORIES, GENDERS, SHAPES, SORTS } from '../catalog';
import { BRANDS } from '../siteData';
import type { Product } from '../shopify';
import type { RootParams, TabParams } from '../types';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ShopLanding } from '../discovery/ShopLanding';
import { AppBar, BetaTag, IconButton, Tag } from '../ui';
import { useLensAddons } from '../LensPicker';
import { LENS_TRYON } from '../config';
import { Icon } from '../kit/Icon';
import { useCatalog } from '../discovery/useCatalog';
import { Filters, NO_FILTERS, SIZES, countActive, hasSizeFilter, sizeOf } from '../discovery/filters';
import { fetchCollectionPage } from '../discovery/api';
import { CompareCheck } from '../features/compare/CompareAdd';
import { CompareBar } from '../features/compare/CompareBar';
import { CompareSheet } from '../features/compare/CompareSheet';
import { useCS } from '../features/compare/strings';
import { FilterSheet, usePriceLabel } from '../discovery/FilterSheet';
import { SortSheet } from '../discovery/SortSheet';
import { SearchField, SearchOverlay } from '../discovery/SearchOverlay';
import { setLastBrowse, setViewMode, useDiscoveryStore } from '../discovery/storage';
import { Enter, PressableScale, haptic } from '../discovery/motion';
import { useDir } from '../discovery/dir';
import { useD } from '../discovery/strings';
import { alpha, white } from '../discovery/tint';
import { AntiqueLanding, isAntique } from '../ui/new-a/AntiqueLanding';

type CatItem = { id: string | null; label: string; icon?: keyof typeof Ionicons.glyphMap };

export default function ShopScreen() {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const route = useRoute<RouteProp<TabParams, 'Shop'>>();
  const { t, lang } = useI18n();
  const insets = useSafeAreaInsets();
  const { row, flip } = useDir();
  const cs = useCS();
  const { width: winW } = useWindowDimensions();
  // Follows rotation, fold / unfold and split screen (a module-level Dimensions read did not).
  const COL_W = (winW - 16 * 2 - 12) / 2;
  const d = useD();
  const priceLabel = usePriceLabel();
  const { view } = useDiscoveryStore();

  const [text, setText] = useState(route.params?.query ?? '');
  const [cat, setCat] = useState<string | null>(route.params?.categoryId ?? null);
  const [filters, setFilters] = useState<Filters>({ ...NO_FILTERS, shapes: route.params?.shapeIds ?? [], gender: route.params?.gender ?? 'all', price: route.params?.price ?? null });
  const [sortId, setSortId] = useState('web');
  const [col, setCol] = useState<string | null>(route.params?.collection ?? null);
  const [colTitle, setColTitle] = useState(route.params?.title ?? '');
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState<'filters' | 'sort' | 'search' | null>(null);
  const listRef = useRef<FlatList<Product>>(null);
  const [compareOn, setCompareOn] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [note, setNote] = useState('');
  // A collection link that does not resolve (or has nothing in it) gets an honest message, not a fake list under its title.
  const [gone, setGone] = useState<string | null>(null);
  // Antique: the landing until "see all" opens the plain list for that collection.
  const [antiqueList, setAntiqueList] = useState<string | null>(null);
  useEffect(() => {
    if (!col) return;
    let alive = true;
    fetchCollectionPage(col, { first: 1, after: null, sort: 'COLLECTION_DEFAULT', reverse: false, filters: [], lang: lang === 'ar' ? 'AR' : 'EN' })
      .then((r) => { if (alive) { setGone(r.missing || !r.products.length ? col : null); if (r.title) setColTitle((v) => v || r.title!); } })
      .catch(() => { if (alive) setGone(null); });
    return () => { alive = false; };
  }, [col, lang]);
  const missing = !!col && gone === col && !text;

  // Every navigation into this tab (home search, tiles, brands, finder results) is a fresh intent.
  const [seen, setSeen] = useState(route.params);
  if (route.params !== seen) {
    setSeen(route.params);
    const p = route.params;
    if (p) {
      setSortId('web');
      setCol(p.collection ?? null); setColTitle(p.collection ? p.title ?? '' : '');
      setText(p.collection ? '' : p.query ?? ''); setCat(p.collection ? null : p.categoryId ?? null);
      setFilters(p.collection ? NO_FILTERS : { ...NO_FILTERS, shapes: p.shapeIds ?? [], gender: p.gender ?? 'all', price: p.price ?? null });
    }
  }

  const { items, loading, more, error, hasNext, gen, loadMore, reload, refresh } = useCatalog({ text, cat, collection: col, filters, sortId });
  // Size data is mostly missing in the catalog: offer the size group only when enough of the current list has it
  // (or a size is already applied, so it can always be removed).
  const showSize = (cat ? hasSizeFilter(cat) : true) && (!!filters.sizes?.length || (items.length > 0 && items.filter((p) => sizeOf(p)).length / items.length >= 0.3));
  const sort = SORTS.find((x) => x.id === sortId) ?? SORTS[0];
  const active = countActive(filters);

  // Back to the top whenever the list is a different list.
  const listKey = `${text}|${cat}|${col}|${sortId}|${JSON.stringify(filters)}`;
  useEffect(() => { listRef.current?.scrollToOffset({ offset: 0, animated: false }); }, [listKey]);

  // Remember what was being browsed so Home can offer "continue where you left off".
  useEffect(() => {
    if (col) setLastBrowse({ collection: col, title: colTitle || undefined });
    else if (text) setLastBrowse({ query: text, categoryId: cat ?? undefined });
    else if (cat) { const c = CATEGORIES.find((x) => x.id === cat); if (c) setLastBrowse({ categoryId: cat, title: t(c.label) }); }
  }, [col, colTitle, text, cat, t]);

  const onRefresh = useCallback(async () => { setRefreshing(true); try { await refresh(); } finally { setRefreshing(false); } }, [refresh]);
  const openProduct = useCallback((handle: string) => nav.navigate('Product', { handle }), [nav]);
  const closeSheet = useCallback(() => setSheet(null), []);

  const pickCat = (id: string | null) => { setCol(null); setColTitle(''); setCat(id); };
  const submitSearch = (q: string) => { setSheet(null); setCol(null); setColTitle(''); setText(q); };

  // Brand choices: the exact vendor names seen in the current list first, then the store's brand list.
  const brandOptions = useMemo(() => {
    const seen = new Map<string, string>();
    for (const b of filters.brands) seen.set(b.toLowerCase(), b);
    for (const p of items) if (p.vendor && !seen.has(p.vendor.toLowerCase())) seen.set(p.vendor.toLowerCase(), p.vendor);
    for (const b of BRANDS) {
      const k = b.name.toLowerCase();
      if (![...seen.keys()].some((x) => x.startsWith(k))) seen.set(k, b.name);
    }
    return [...seen.values()].slice(0, 28);
  }, [items, filters.brands]);

  const chips = useMemo(() => {
    const out: { key: string; label: string; off: () => void }[] = [];
        if (text) out.push({ key: 'q', label: `“${text}”`, off: () => setText('') });
    const g = GENDERS.find((x) => x.id === filters.gender);
    if (g && g.id !== 'all') out.push({ key: 'g', label: t(g.label), off: () => setFilters((p) => ({ ...p, gender: 'all' })) });
    for (const x of SHAPES) if (filters.shapes.includes(x.id)) out.push({ key: `s${x.id}`, label: t(x.label), off: () => setFilters((p) => ({ ...p, shapes: p.shapes.filter((y) => y !== x.id) })) });
    if (filters.price) out.push({ key: 'p', label: priceLabel(filters.price), off: () => setFilters((p) => ({ ...p, price: null })) });
    for (const b of filters.brands) out.push({ key: `b${b}`, label: b, off: () => setFilters((p) => ({ ...p, brands: p.brands.filter((y) => y !== b) })) });
    for (const z of SIZES) if (filters.sizes?.includes(z.id)) out.push({ key: `z${z.id}`, label: z[lang === 'ar' ? 'ar' : 'en'], off: () => setFilters((p) => ({ ...p, sizes: (p.sizes ?? []).filter((y) => y !== z.id) })) });
    if (filters.inStock) out.push({ key: 'a', label: d('inStockOnly'), off: () => setFilters((p) => ({ ...p, inStock: false })) });
    return out;
  }, [text, filters, t, d, priceLabel, lang]);
  const clearAll = () => { haptic.light(); setCol(null); setColTitle(''); setText(''); setCat(null); setFilters(NO_FILTERS); };


  // The toolbar gains a shadow once the list scrolls under it.
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { y.value = e.contentOffset.y; });
  const lift = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, 24], [0, 1], 'clamp') }));

  // Stagger-in only right after a fresh list arrives (not when cells remount while scrolling back).
  const [settled, setSettled] = useState(0);
  useEffect(() => { const id = setTimeout(() => setSettled(gen), 900); return () => clearTimeout(id); }, [gen]);
  const fresh = settled !== gen;

  const grid = view === 'grid';
  // Nothing chosen yet: the Shop landing (categories, sale, brands). Anything chosen: the product list (PLP).
  const landing = !text && !cat && !col && active === 0;
  const lensList = cat === 'lenses' || /colou?red|lensme|contact-lens/i.test(col ?? '');
  // Eyeglasses lists carry the one lens price rule (design 05-plp): frame price here, lenses from the live lowest package.
  const eyeList = cat === 'eyeglasses' || /eyeglass|optical|طبية/i.test(col ?? '');
  const addons = useLensAddons(eyeList);
  const lensFrom = addons ? Math.min(...Object.values(addons).filter((a): a is NonNullable<typeof a> => !!a && a.price > 0).map((a) => a.price), Infinity) : 0;
  const plpTitle = col ? colTitle || t('tabShop') : cat ? t(CATEGORIES.find((c) => c.id === cat)?.label ?? 'tabShop') : text ? `“${text}”` : t('tabShop');
  const renderItem = useCallback(({ item, index }: { item: Product; index: number }) => {
    const base = grid ? <ProductCard p={item} width={COL_W} onOpen={openProduct} /> : <ProductRow p={item} onOpen={openProduct} />;
    const node = compareOn ? (
      <View style={grid ? { width: COL_W } : undefined}>{base}<CompareCheck handle={item.handle} onFull={() => setNote(cs('full'))} /></View>
    ) : base;
    return index < 8 ? <Enter on={fresh} delay={index * 45}>{node}</Enter> : node;
  }, [grid, openProduct, fresh, COL_W, compareOn, cs]);

  const skeleton = grid ? (
    <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 12, paddingHorizontal: 16 }}>
      {[0, 1, 2, 3, 4, 5].map((i) => <ProductCardSkeleton key={i} width={COL_W} />)}
    </View>
  ) : (
    <View style={{ gap: 12 }}>{[0, 1, 2, 3, 4].map((i) => <ProductRowSkeleton key={i} />)}</View>
  );

  const footer = more && items.length > 0 ? (
    <View style={{ gap: 12 }}>
      {grid ? (
        <View style={{ flexDirection: row, gap: 12, paddingHorizontal: 16 }}><ProductCardSkeleton width={COL_W} /><ProductCardSkeleton width={COL_W} /></View>
      ) : <ProductRowSkeleton />}
      <ActivityIndicator color={colors.red} style={{ marginVertical: 8 }} />
    </View>
  ) : !hasNext && items.length > 6 ? (
    <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 18 }}>
      <Ionicons name="checkmark-circle-outline" size={16} color={colors.muted} />
      <T style={{ color: colors.muted, fontSize: 12.5 }}>{d('endOfList')}</T>
    </View>
  ) : null;

  if (landing) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <View style={{ paddingTop: insets.top }}>
          <AppBar title={t('tabShop')} right={<IconButton name="heart" label={t('wishlist')} onPress={() => nav.navigate('Wishlist')} testID="header-wishlist" />} />
          <View style={{ paddingHorizontal: 16, paddingBottom: 4 }}><SearchField value={text} onPress={() => setSheet('search')} onClear={() => setText('')} /></View>
        </View>
        <ShopLanding onCategory={pickCat} onPrice={(id) => setFilters({ ...NO_FILTERS, price: id })} onCollection={(h, title) => { setFilters(NO_FILTERS); setSortId('web'); setCol(h); setColTitle(title); }} />
        <SearchOverlay visible={sheet === 'search'} initial={text} onClose={closeSheet}
          onSubmit={submitSearch}
          onProduct={(h) => { setSheet(null); openProduct(h); }}
          onCollection={(h, title) => { setSheet(null); setText(''); setCat(null); setFilters(NO_FILTERS); setSortId('web'); setCol(h); setColTitle(title); }}
          onCategory={(id) => { setSheet(null); setText(''); pickCat(id); }} />
      </View>
    );
  }

  // Antique AlBarakat (design 14-antique): its own landing instead of a plain list, until a filter or search is used.
  if (isAntique(col) && !text && active === 0 && antiqueList !== col) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <AntiqueLanding onAll={() => setAntiqueList(col)} onBack={clearAll} onSearch={() => setSheet('search')} onWishlist={() => nav.navigate('Wishlist')} onOpen={openProduct} />
        <SearchOverlay visible={sheet === 'search'} initial={text} onClose={closeSheet}
          onSubmit={submitSearch}
          onProduct={(h) => { setSheet(null); openProduct(h); }}
          onCollection={(h, title) => { setSheet(null); setText(''); setCat(null); setFilters(NO_FILTERS); setSortId('web'); setCol(h); setColTitle(title); }}
          onCategory={(id) => { setSheet(null); setText(''); pickCat(id); }} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {/* PLP header (design 05-plp): back to the Shop landing, centred title, search. */}
      <View style={{ paddingTop: insets.top }}>
        <AppBar testID="plp-bar" title={plpTitle} onBack={clearAll}
          right={<IconButton name="search" label={d('search')} onPress={() => setSheet('search')} testID="plp-search" />} />
      </View>

      {/* Sticky toolbar: two wide buttons (filters with a count, sort), then the applied-filter chips. */}
      <View style={{ zIndex: 2, backgroundColor: colors.bg }}>
        <View style={{ flexDirection: row, alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 }}>
          <PressableScale testID="shop-filter" haptics onPress={() => setSheet('filters')} accessibilityRole="button"
            accessibilityLabel={active ? `${t('filters')} (${active})` : t('filters')} style={[s.tool, { flexDirection: row }]}>
            <Icon name="filter" size={18} color={colors.ink} />
            <Text style={s.toolText}>{d('filtersTitle')}</Text>
            {active > 0 && <View style={s.count}><Text style={{ color: white, fontFamily: font.bold, fontSize: 11, lineHeight: 14 }}>{active}</Text></View>}
          </PressableScale>
          <PressableScale testID="shop-sort" haptics onPress={() => setSheet('sort')} accessibilityRole="button" accessibilityLabel={`${t('sort')}: ${t(sort.label)}`}
            style={[s.tool, { flexDirection: row }]}>
            <Icon name="sort" size={18} color={colors.ink} />
            <Text numberOfLines={1} style={s.toolText}>{t(sort.label)}</Text>
          </PressableScale>
          <PressableScale testID="compare-toggle" haptics onPress={() => { setCompareOn((v) => !v); setNote(''); }} accessibilityRole="button" accessibilityState={{ selected: compareOn }}
            accessibilityLabel={cs('compare')} style={[s.toolSq, compareOn && { borderColor: colors.red }]}>
            <Icon name="compare" size={18} color={compareOn ? colors.red : colors.ink} />
          </PressableScale>
        </View>
        {chips.length > 0 && (
          <FlatList horizontal inverted={flip} data={chips} keyExtractor={(c) => c.key} showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingBottom: 6 }} keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => <Chip label={item.label} active onRemove onPress={item.off} />}
            ListFooterComponent={chips.length > 1 ? <Chip label={d('resetAll')} icon="trash-outline" onPress={clearAll} /> : null} />
        )}
        {!loading && items.length > 0 ? (
          <View style={{ flexDirection: row, alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingBottom: 8 }}>
            <Text testID="plp-count" style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.muted, textAlign: flip ? 'right' : 'left' }}>
              {lang === 'ar' ? `${items.length}${hasNext ? '+' : ''} نظارة` : `${items.length}${hasNext ? '+' : ''} items`}
            </Text>
            <View style={{ flex: 1 }} />
            {eyeList && Number.isFinite(lensFrom) && lensFrom > 0 ? (<>
              <Text testID="plp-lens-note" numberOfLines={1} style={{ flexShrink: 1, fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.muted }}>
                {lang === 'ar' ? 'سعر الإطار · العدسات من ' : 'Frame price · lenses from '}<Text style={{ fontFamily: font.bold, color: colors.ink }}>{lensFrom}</Text>
              </Text>
              <Tag label={lang === 'ar' ? 'حصري أونلاين' : 'Online only'} tone="web" />
            </>) : null}
          </View>
        ) : null}
        <Animated.View style={[s.lift, lift]} />
      </View>

      {!!note && <Text accessibilityLiveRegion="polite" style={{ textAlign: 'center', color: colors.red, fontFamily: font.medium, fontSize: 13, paddingBottom: 6 }}>{note}</Text>}
      {missing ? (
        <View testID="shop-missing" style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24, gap: 16 }}>
          <Empty icon="albums-outline" text={d('missingTitle')} />
          <Button title={d('missingCta')} onPress={() => { setCol(null); setColTitle(''); setCat(null); }} />
        </View>
      ) : error ? <ErrorState message={t('loadError')} config={error === 'config'} where="shop" onRetry={reload} /> : (
        <Animated.FlatList
          testID="shop-list" ref={listRef} key={`${view}-${Math.round(winW)}`}
          data={loading ? [] : items} keyExtractor={(p) => p.id} numColumns={grid ? 2 : 1}
          columnWrapperStyle={grid ? { gap: 12, paddingHorizontal: 16, flexDirection: row } : undefined}
          contentContainerStyle={{ gap: 20, paddingBottom: 40, paddingTop: 4 }}
          onScroll={onScroll} scrollEventThrottle={16}
          onEndReached={loadMore} onEndReachedThreshold={0.7}
          initialNumToRender={6} maxToRenderPerBatch={8} windowSize={9} removeClippedSubviews={Platform.OS === 'android'}
          ListHeaderComponent={lensList && LENS_TRYON ? (
            <Pressable testID="plp-lens-tryon" onPress={() => nav.navigate('LensTryOn', { handle: 'colored-contact-lenses-lensme-honey' })} accessibilityRole="button"
              style={{ marginHorizontal: 16, padding: 14, borderRadius: radius.md, backgroundColor: colors.red, flexDirection: row, alignItems: 'center', gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}><Icon name="eye" size={24} color={colors.red} /></View>
              <View style={{ flex: 1, gap: 2 }}>
                <View style={{ flexDirection: row, alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 24, color: white }}>{lang === 'ar' ? 'جرّب اللون على عينك' : 'Try the colour on your eye'}</Text>
                  <BetaTag onDark />
                </View>
                <Text style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: white, textAlign: flip ? 'right' : 'left' }}>{lang === 'ar' ? 'بصورة سيلفي، قبل أن تطلب' : 'With a selfie, before you order'}</Text>
              </View>
              <View style={{ height: 44, paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: font.bold, fontSize: 15, color: colors.ink }}>{lang === 'ar' ? 'جرّب الآن' : 'Try now'}</Text></View>
            </Pressable>
          ) : null}
          renderItem={renderItem}
          ListEmptyComponent={loading ? skeleton : <Empty icon="search-outline" text={t('noResults')} sub={d('tryOther')} />}
          ListFooterComponent={footer}
          keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.red} colors={[colors.red]} progressBackgroundColor={colors.card} />}
        />
      )}

      <FilterSheet showSize={showSize} visible={sheet === 'filters'} value={filters} brands={brandOptions} onClose={closeSheet}
        onApply={(f) => { setFilters(f); setSheet(null); }} />
      <CompareBar bottom={16} onCompare={() => setCompareOpen(true)} />
      <CompareSheet visible={compareOpen} onClose={() => setCompareOpen(false)} onOpenProduct={openProduct} />
      <SortSheet visible={sheet === 'sort'} value={sortId} onClose={closeSheet} onPick={(id) => { setSortId(id); setSheet(null); }} />
      <SearchOverlay visible={sheet === 'search'} initial={text} onClose={closeSheet}
        onSubmit={submitSearch}
        onProduct={(h) => { setSheet(null); openProduct(h); }}
        onCollection={(h, title) => { setSheet(null); setText(''); setCat(null); setFilters(NO_FILTERS); setSortId('web'); setCol(h); setColTitle(title); }}
        onCategory={(id) => { setSheet(null); setText(''); pickCat(id); }} />
    </View>
  );
}

const s = StyleSheet.create({
  tool: { flex: 1, height: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center', gap: 8 },
  toolSq: { width: 44, height: 44, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center' },
  toolText: { fontFamily: font.bold, fontSize: 15, lineHeight: 22, color: colors.ink, flexShrink: 1 },
  count: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  lift: { position: 'absolute', left: 0, right: 0, bottom: -1, height: 1, backgroundColor: colors.line, ...shadow },
});
