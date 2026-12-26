import { hasBranches } from '../branches';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, LayoutChangeEvent, Linking, ListRenderItem, Pressable, RefreshControl, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedScrollHandler, useSharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useIsFocused, useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Ionicons from '../kit/Ion';
import { useL } from '../account/kit';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { TopBar } from '../TopBar';
import { ErrorState, ProductCard, ProductCardSkeleton } from '../ui';
import { BranchesRail, GUTTER, GamerPromo, HeroCarousel, InsuranceBanner, RailHeading, Reviews, SiteFooter, SlimBanner } from '../HomeSections';
import { GAMER_COLLECTION, Go } from '../siteData';
import { useProducts } from '../useProducts';
import { useNearest } from '../useNearest';
import { CONTACT, feature, showGame, showInsuranceCheck, showInsuranceGuide, showSpin } from '../config';
import type { Product } from '../shopify';
import type { RootParams } from '../types';
import { MyLensesCard } from '../features/contactLens/MyLensesCard';
import { PersonalSections } from '../discovery/HomePersonal';
import { SearchField, SearchOverlay } from '../discovery/SearchOverlay';
import type { LastBrowse } from '../discovery/storage';
import { Enter } from '../discovery/motion';
import { useDir } from '../discovery/dir';
import { GameCard } from '../game/GameCard';
import { LensGameCard } from '../lensgame/LensGameCard';
import { SpinEntryCard } from '../spin';
import { useHomeFeed } from '../home/feed';
import type { HomeSection, Link, RailSection } from '../home/types';
import { SaleBlock } from '../home/SaleBlock';
import { ViewportContext } from '../home/HomeVideo';
import { CategoryCircles, DesignRail, EyeTestCard, GenderTiles, HouseBrands, LensPriceBanner, PriceChips, TryOnCard } from '../home/Design';

type Nav = NativeStackNavigationProp<RootParams>;
const CARD_W = 165;

/**
 * One rail: heading, optional gamer promo and cards. Strict: a missing, unpublished or empty collection hides
 * the whole block (heading, promo and gap) instead of showing unrelated products.
 */
function Rail({ sec, title, tick, onOpen, onAll }: { sec: RailSection; title: string; tick: number; onOpen: (h: string) => void; onAll: () => void }) {
  const { t, lang } = useI18n();
  const { row, flip } = useDir();
  const sort = sec.sort ?? (/new-arrivals/.test(sec.collection) ? 'new' : 'best');
  const limit = Math.max(4, Math.min(sec.limit ?? 10, 20));
  const isNew = sort === 'new';
  const { items, loading, error, reload, empty } = useProducts('available_for_sale:true', isNew ? 'CREATED_AT' : 'BEST_SELLING', isNew, limit, sec.collection, { strict: true });
  // Pull-to-refresh bumps `tick`: reload in place (the list stays on screen).
  const seen = useRef(tick);
  useEffect(() => { if (tick !== seen.current) { seen.current = tick; reload(); } }, [tick, reload]);
  // Stable renderItem so the rail does not re-render every card when the parent re-renders.
  const renderItem = useCallback<ListRenderItem<Product>>(({ item }) => <ProductCard p={item} width={CARD_W} onOpen={onOpen} />, [onOpen]);
  if (empty || (!loading && !error && !items.length)) return null;
  return (
    <View testID="home-rail">
      {sec.collection === GAMER_COLLECTION && <Enter><GamerPromo onPress={onAll} /></Enter>}
      <RailHeading title={title} sub={sec.sub?.[lang]} onAll={onAll} titleTestID="home-rail-title" />
      {error ? <ErrorState message={t('loadError')} config={error === 'config'} where="home" onRetry={reload} />
        : loading ? (
          <View style={{ flexDirection: row, paddingHorizontal: GUTTER, gap: 12, paddingBottom: 12, overflow: 'hidden' }}>
            {[0, 1, 2].map((i) => <ProductCardSkeleton key={i} width={CARD_W} />)}
          </View>
        ) : (
          <Enter>
            <FlatList horizontal inverted={flip} data={items} keyExtractor={(p) => p.id} showsHorizontalScrollIndicator={false}
              initialNumToRender={3} maxToRenderPerBatch={4} windowSize={5}
              contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12, paddingBottom: 12 }}
              renderItem={renderItem} />
          </Enter>
        )}
    </View>
  );
}

/**
 * Renders its section once the scroll position comes within one screen of it (instead of fixed timers),
 * then keeps it mounted. The placeholder holds some height so later sections are not all "near" at once.
 */
function Near({ reach, children, min = 220 }: { reach: number; children: React.ReactNode; min?: number }) {
  const [y, setY] = useState<number | null>(null);
  const [on, setOn] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- latch: mount once, never unmount
  useEffect(() => { if (!on && y !== null && y <= reach) setOn(true); }, [on, y, reach]);
  const onLayout = useCallback((e: LayoutChangeEvent) => { if (y === null) setY(e.nativeEvent.layout.y); }, [y]);
  if (on) return <>{children}</>;
  return <View onLayout={onLayout} style={{ minHeight: min }} />;
}

export default function HomeScreen() {
  const nav = useNavigation<Nav>();
  const { t, lang, row, align } = useI18n();
  const L = useL();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const focused = useIsFocused();
  const [searching, setSearching] = useState(false);
  const { list } = useNearest();
  const { sections, refresh } = useHomeFeed();
  const [tick, setTick] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [headerH, setHeaderH] = useState(insets.top + 112);
  const [bodyH, setBodyH] = useState(0); // visible height of the scroll view (between the header and the tab bar)
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => { y.value = e.contentOffset.y; });

  // Mount-on-approach: `reach` is the content offset that is within one screen below the viewport.
  const view = Math.max(1, bodyH || height - headerH);
  const [reach, setReach] = useState(view * 2);
  useAnimatedReaction(() => Math.floor(y.value / 200), (b, prev) => {
    if (prev !== null && b <= prev) return;
    scheduleOnRN(setReach, (b + 1) * 200 + view * 2);
  }, [view]);

  const open = useCallback((handle: string) => nav.navigate('Product', { handle }), [nav]);
  const go = useCallback((g: Go) => {
    if (g.booking) return hasBranches() ? nav.navigate('Booking') : undefined;
    if (g.collection) nav.navigate('Tabs', { screen: 'Shop', params: { collection: g.collection, title: g.title } });
  }, [nav]);
  /** Every manifest link goes through here; links to switched-off features do nothing. */
  const follow = useCallback((l: Link, label?: string) => {
    const title = l.title?.[lang] || label;
    if (l.collection) return nav.navigate('Tabs', { screen: 'Shop', params: { collection: l.collection, title } });
    if (l.product) return nav.navigate('Product', { handle: l.product });
    switch (l.screen) {
      case 'Booking': if (hasBranches()) nav.navigate('Booking'); return;
      case 'Insurance': if (feature('insurance')) nav.navigate('Insurance'); return;
      case 'Rewards': if (feature('rewards')) nav.navigate('Rewards'); return;
      case 'Branches': nav.navigate('Branches'); return;
      case 'TryOn': nav.navigate('TryOn'); return;
      case 'Finder': nav.navigate('Finder'); return;
      default: return;
    }
  }, [nav, lang]);
  const resume = useCallback((b: LastBrowse) => {
    nav.navigate('Tabs', { screen: 'Shop', params: b.collection ? { collection: b.collection, title: b.title } : { query: b.query ?? '', categoryId: b.categoryId } });
  }, [nav]);
  const legal = useCallback((doc: 'privacy' | 'terms') => nav.navigate('Legal', { doc }), [nav]);
  const closeSearch = useCallback(() => setSearching(false), []);
  const nearest = list[0]?.km != null ? list[0].name : undefined;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    setTick((n) => n + 1); // rails and the sale grid reload in place
    const min = new Promise((r) => setTimeout(r, 700));
    await Promise.all([refresh().catch(() => false), min]);
    setRefreshing(false);
  }, [refresh]);

  const railTitle = (r: RailSection) => r.title[lang];
  const renderSection = (sec: HomeSection): React.ReactNode => {
    switch (sec.type) {
      case 'hero': return <HeroCarousel slides={sec.slides} onLink={follow} scrollY={y} />;
      case 'video': return <SaleBlock section={sec} tick={tick} onLink={follow} onOpen={open} />;
      case 'tiles': return null; // replaced by the category circles
      case 'banner': return <SlimBanner image={sec.image} ratio={sec.ratio} link={sec.link} onLink={follow} />;
      case 'rail': {
        const title = railTitle(sec);
        return <Rail sec={sec} title={title} tick={tick} onOpen={open}
          onAll={() => follow({ collection: sec.collection }, sec.collection === GAMER_COLLECTION ? t('gamer') : title)} />;
      }
      case 'builtin':
        switch (sec.key) {
          case 'quickActions': return (
            <>
              {/* Renders nothing while the spin wheel is off. */}
              {showSpin && feature('rewards') ? <View style={{ marginHorizontal: GUTTER }}><SpinEntryCard /></View> : null}
            </>
          );
          case 'personal': return <PersonalSections onOpen={open} onResume={resume} onCart={() => nav.navigate('Cart')} extra={<MyLensesCard />} />;
          case 'promises': return null; // 2.6.0: the design home has no promises strip
          case 'brands': return null;   // replaced by "Barakat brands" chips + rail
          case 'reviews': return <Reviews />;
          case 'branches': return hasBranches() ? <BranchesRail list={list} onAll={() => nav.navigate('Branches')} /> : null;
          case 'eyeTest': return null; // the eye-test card sits under the hero
          case 'insurance': return feature('insurance') ? <InsuranceBanner onPress={() => nav.navigate('Insurance')} /> : null;
          default: return null;
        }
      default: return null; // unknown section types are skipped
    }
  };

  // The first sections paint at once; the rest mount as the user scrolls towards them.
  const eager = useMemo(() => {
    let n = 0;
    for (const s of sections) { n++; if (s.type === 'video') break; }
    return Math.max(3, Math.min(n, 4));
  }, [sections]);

  const hero = sections.find((x) => x.type === 'hero');
  const rest = sections.filter((x) => x !== hero && !(x.type === 'rail' && x.collection === 'selfie'));
  void eager;
  const viewport = useMemo(() => ({ y, top: headerH, bottom: headerH + (bodyH || height - headerH - insets.bottom - 62) }), [y, headerH, bodyH, height, insets.bottom]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {focused && <StatusBar style="dark" />}
      {/* Pinned header: logo, wishlist, cart and search stay on screen (white header, dark status-bar icons). */}
      <View onLayout={(e) => setHeaderH(e.nativeEvent.layout.height)}>
        <TopBar compact assistant>
          <SearchField onPress={() => setSearching(true)} />
        </TopBar>
      </View>
      <ViewportContext.Provider value={viewport}>
        <Animated.ScrollView onLayout={(e) => setBodyH(e.nativeEvent.layout.height)} onScroll={onScroll} scrollEventThrottle={16} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingTop: 4, paddingBottom: 24 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.red]} tintColor={colors.red} />}>
          <CategoryCircles onCategory={(id) => nav.navigate('Tabs', { screen: 'Shop', params: { categoryId: id } })} />
          {hero ? <View style={{ marginTop: 14 }}>{renderSection(hero)}</View> : null}
          <EyeTestCard nearest={nearest} km={list[0]?.km} onPress={() => nav.navigate('Booking')} />
          <DesignRail testID="home-rail" title={L('الأكثر طلباً من Selfie', 'Most wanted from Selfie')} query="available_for_sale:true" collection="selfie"
            onOpen={open} onAll={() => go({ collection: 'selfie', title: 'Selfie' })} />
          <LensPriceBanner onPress={() => nav.navigate('LensGuide')} />
          <GenderTiles onGender={(g) => nav.navigate('Tabs', { screen: 'Shop', params: { gender: g, title: g === 'men' ? L('رجالي', 'Men') : L('نسائي', 'Women') } })} />
          {/* uiux 03-home order: try-on entry after the men / women tiles (cards carry their own try-on button). */}
          <TryOnCard />
          <PriceChips onPrice={(id) => nav.navigate('Tabs', { screen: 'Shop', params: { price: id } })} />
          <HouseBrands onOpen={open} onAll={(h, n) => go({ collection: h, title: n })} />
          {showGame && feature('rewards') ? (
            <View testID="home-games" style={{ marginTop: 24 }}>
              <RailHeading title={L('العب مع البركات', 'Play with Barakat')} />
              <View style={{ marginHorizontal: GUTTER, gap: 12 }}>
                <GameCard onPress={() => nav.navigate('Game')} />
                <LensGameCard onPress={() => nav.navigate('LensGame')} />
              </View>
            </View>
          ) : null}
          <View style={{ marginHorizontal: GUTTER, marginTop: 24 }}><MyLensesCard /></View>
          {rest.map((sec, i) => (
            <React.Fragment key={`${sec.type}-${sec.id}`}>
              {i < 1 ? renderSection(sec) : <Near reach={reach}>{renderSection(sec)}</Near>}
            </React.Fragment>
          ))}

          {(showInsuranceCheck || showInsuranceGuide) && feature('insurance') ? (
            <Pressable onPress={() => (showInsuranceCheck ? nav.navigate('Insurance') : nav.navigate('InsuranceGuide'))} accessibilityRole="button" accessibilityLabel={L('تحقق من تغطية تأمينك', 'Check your insurance coverage')}
              style={{ marginHorizontal: GUTTER, marginTop: 20, padding: 16, minHeight: 64, borderRadius: radius.lg, backgroundColor: colors.black, flexDirection: row, alignItems: 'center', gap: 12 }}>
              <Ionicons name="shield-checkmark" size={28} color={colors.gold} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font.black, fontSize: 15, color: colors.onBrand, textAlign: align }}>{L('تحقق من تغطية تأمينك', 'Check your insurance coverage')}</Text>
                <Text style={{ fontFamily: font.regular, fontSize: 12, color: colors.onBrandSoft, textAlign: align, marginTop: 2 }}>{L('اعرف كيف تستخدم تأمينك عند نظارات البركات', 'See how to use your insurance at Barakat Optical')}</Text>
              </View>
            </Pressable>
          ) : null}
          <Near reach={reach} min={160}>
            <Enter>
              {CONTACT.hotline ? <Pressable onPress={() => Linking.openURL(`tel:${CONTACT.tollFree}`)} accessibilityRole="button" accessibilityLabel={`${t('tollFree')} ${CONTACT.hotlineDisplay}`} hitSlop={8} style={{ alignItems: 'center', justifyContent: 'center', minHeight: 44, marginTop: 22 }}>
                <Text style={{ fontFamily: font.regular, color: colors.muted, fontSize: 13 }}>{t('tollFree')}: ‎{CONTACT.hotlineDisplay}</Text>
              </Pressable> : null}
              <SiteFooter onLegal={legal} />
            </Enter>
          </Near>
        </Animated.ScrollView>
      </ViewportContext.Provider>

      <SearchOverlay visible={searching} onClose={closeSearch}
        onSubmit={(q) => { setSearching(false); nav.navigate('Tabs', { screen: 'Shop', params: { query: q } }); }}
        onProduct={(h) => { setSearching(false); open(h); }}
        onCollection={(h, title) => { setSearching(false); go({ collection: h, title }); }}
        onCategory={(id) => { setSearching(false); nav.navigate('Tabs', { screen: 'Shop', params: { categoryId: id } }); }} />
    </View>
  );
}

