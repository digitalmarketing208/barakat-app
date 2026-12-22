import React, { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { useStore, useWishlist } from '../store';
import { Product, sized } from '../shopify';
import { Chip, Price, ProductCard, ProductCardSkeleton, T } from '../ui';
import { CATEGORIES } from '../catalog';
import { fetchByHandles } from './api';
import { fetchCards } from '../product/api';
import { visible } from '../catalog/visibility';
import { useWatch } from '../features/watch/watch';
import { WatchBadge } from '../features/watch/WatchBadge';
import { LastBrowse, useDiscoveryStore } from './storage';
import { Enter, PressableScale, Shimmer, haptic } from './motion';
import { useDir } from './dir';
import { useD } from './strings';

/** Card data for the user's recently viewed handles; keeps the previous list on screen while refreshing. */
function useRecentProducts() {
  const { recent: all } = useStore();
  // Internal lens add-ons never show, even if one was opened by a deep link before.
  const recent = all.filter((h) => !/^lens-addon-/.test(h));
  const { lang } = useI18n();
  const [data, setData] = useState<{ key: string; items: Product[] }>({ key: '', items: [] });
  const seq = useRef(0);
  const key = `${lang}|${recent.join('|')}`;
  useEffect(() => {
    if (!recent.length) return;
    const id = ++seq.current;
    fetchByHandles(recent, lang === 'ar' ? 'AR' : 'EN')
      .then((r) => { if (id === seq.current) setData({ key, items: visible(r) }); })
      // Personal rails are optional: stay hidden when offline with nothing saved.
      .catch(() => { if (id === seq.current) setData((p) => ({ key, items: p.items })); });
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  // Keep only products that are still in the recent list, in its order (the newest view comes first at once).
  const items = recent.map((h) => data.items.find((p) => p.handle === h)).filter((p): p is Product => !!p);
  return { items, loading: recent.length > 0 && data.key !== key, count: recent.length };
}

/** Saved items whose price fell since they were saved (F2). Up to 6, hidden when there are none. */
function PriceDrops({ onOpen }: { onOpen: (handle: string) => void }) {
  const { lang } = useI18n();
  const { flip } = useDir();
  const d = useD();
  const { wishlist } = useWishlist();
  const w = useWatch(wishlist, lang === 'ar' ? 'ar' : 'en');
  const handles = wishlist.filter((h) => !/^lens-addon-/.test(h) && w.status(h).drop > 0).slice(0, 6);
  const key = handles.join(',');
  const [cards, setCards] = useState<Product[]>([]);
  useEffect(() => {
    if (!key) return;
    let alive = true;
    fetchCards(key.split(','), lang === 'ar' ? 'AR' : 'EN').then((r) => { if (alive) setCards(visible(r)); }).catch(() => {});
    return () => { alive = false; };
  }, [key, lang]);
  if (!handles.length || !cards.length) return null;
  const shown = cards.filter((p) => handles.includes(p.handle));
  return (
    <View>
      <View style={{ paddingHorizontal: 16, marginTop: 24, marginBottom: 12 }}>
        <T style={{ fontFamily: font.black, fontSize: 19 }} accessibilityRole="header">{d('dropsTitle')}</T>
        <T style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>{d('dropsSub')}</T>
      </View>
      <FlatList horizontal inverted={flip} data={shown} keyExtractor={(p) => p.id} showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 12 }}
        renderItem={({ item }) => (
          <View style={{ width: 150, gap: 6 }}>
            <ProductCard p={item} width={150} onOpen={onOpen} />
            <WatchBadge status={w.status(item.handle)} />
          </View>
        )} />
    </View>
  );
}

/** Cart reminder: shown while the cart has items. */
function CartReminder({ onCart }: { onCart: () => void }) {
  const { cart } = useStore();
  const { row, arrow } = useDir();
  const d = useD();
  const n = cart?.totalQuantity ?? 0;
  if (!n) return null;
  return (
    <View style={{ paddingHorizontal: 16, marginTop: 24 }}>
      <PressableScale testID="home-cart-reminder" to={0.98} onPress={() => { haptic.tap(); onCart(); }} accessibilityRole="button"
        accessibilityLabel={`${d('cartReminder')}. ${d('cartReminderSub', { n })}`} style={[s.card, { flexDirection: row, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
        <View style={[s.go, { backgroundColor: colors.redSoft }]}><Ionicons name="bag-handle-outline" size={22} color={colors.red} /></View>
        <View style={{ flex: 1, gap: 2 }}>
          <T style={{ fontFamily: font.bold, fontSize: 15 }}>{d('cartReminder')}</T>
          <T style={{ color: colors.muted, fontSize: 13 }}>{d('cartReminderSub', { n })}</T>
        </View>
        <View style={s.go}><Ionicons name={arrow} size={18} color={colors.onBrand} /></View>
      </PressableScale>
    </View>
  );
}

/**
 * "Continue where you left off" (last viewed frame + a shortcut back to the last list browsed)
 * followed by the "Recently viewed" rail. Renders nothing for a first-time user.
 */
export function PersonalSections({ onOpen, onResume, onCart, extra }: {
  onOpen: (handle: string) => void; onResume: (b: LastBrowse) => void; onCart?: () => void;
  /** Optional card placed after the cart reminder (the "my lenses" card from the product package). */
  extra?: React.ReactNode;
}) {
  const { t } = useI18n();
  const { row, flip, arrow } = useDir();
  const d = useD();
  const { items, loading, count } = useRecentProducts();
  const { browse } = useDiscoveryStore();
  const first = items[0];
  const rest = items.slice(1);
  // Category names are translated live; a collection keeps the title it was opened with.
  const catKey = browse?.categoryId ? CATEGORIES.find((c) => c.id === browse.categoryId)?.label : undefined;
  const place = browse?.collection ? browse.title || t('collectionLabel') : catKey ? t(catKey) : undefined;
  const resumeLabel = !browse ? null : browse.query ? d('searchFor', { x: browse.query }) : place ? d('backTo', { x: place }) : null;
  const { wishlist } = useWishlist();
  const { cart } = useStore();
  if (!count && !resumeLabel && !(cart?.totalQuantity) && !wishlist.length && !extra) return null;

  return (
    <View testID="home-personal">
      {onCart ? <CartReminder onCart={onCart} /> : null}
      {extra}
      {(count > 0 || !!resumeLabel) && (
        <View style={{ paddingHorizontal: 16, marginTop: 24 }}>
          <T style={{ fontFamily: font.black, fontSize: 19, marginBottom: 12 }} accessibilityRole="header">{d('continueTitle')}</T>
          {count > 0 && !first && loading && (
            <View style={[s.card, { flexDirection: row }]}>
              <Shimmer style={{ width: 96, height: 96, borderRadius: radius.sm }} />
              <View style={{ flex: 1, gap: 9, justifyContent: 'center' }}>
                <Shimmer style={{ height: 10, width: '35%', borderRadius: 5 }} />
                <Shimmer style={{ height: 13, borderRadius: 6 }} />
                <Shimmer style={{ height: 16, width: '40%', borderRadius: 8 }} />
              </View>
            </View>
          )}
          {!!first && (
            <Enter>
              <PressableScale to={0.98} onPress={() => { haptic.tap(); onOpen(first.handle); }} accessibilityRole="button"
                accessibilityLabel={`${d('continueTitle')}: ${first.title}`} style={[s.card, { flexDirection: row, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>
                <View style={s.img}>
                  {!!first.featuredImage?.url && <Image source={sized(first.featuredImage.url, 320)} style={StyleSheet.absoluteFill} contentFit="contain" cachePolicy="memory-disk" transition={200} />}
                </View>
                <View style={{ flex: 1, gap: 3, justifyContent: 'center' }}>
                  <View style={{ flexDirection: row, alignItems: 'center', gap: 5 }}>
                    <Ionicons name="time-outline" size={13} color={colors.red} />
                    <Text style={{ fontFamily: font.bold, fontSize: 12, color: colors.red }}>{d('lastViewed')}</Text>
                  </View>
                  <T numberOfLines={2} style={{ fontFamily: font.medium, fontSize: 14 }}>{first.title}</T>
                  <Price p={first} size={15} />
                </View>
                <View style={s.go}><Ionicons name={arrow} size={18} color={colors.card} /></View>
              </PressableScale>
            </Enter>
          )}
          {!!resumeLabel && browse && (
            <View style={{ flexDirection: row, marginTop: 10 }}>
              <Chip icon="return-down-forward-outline" label={resumeLabel} onPress={() => onResume(browse)} />
            </View>
          )}
        </View>
      )}

      {(rest.length > 0 || (loading && count > 1 && !items.length)) && (
        <View>
          <View style={{ paddingHorizontal: 16, marginTop: 24, marginBottom: 12 }}>
            <T style={{ fontFamily: font.black, fontSize: 19 }} accessibilityRole="header">{t('recentlyViewed')}</T>
            <T style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>{d('recentSub')}</T>
          </View>
          {rest.length > 0 ? (
            <FlatList horizontal inverted={flip} data={rest} keyExtractor={(p) => p.id} showsHorizontalScrollIndicator={false}
              initialNumToRender={3} windowSize={5}
              contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingBottom: 12 }}
              renderItem={({ item }) => <ProductCard p={item} width={150} onOpen={onOpen} />} />
          ) : (
            <View style={{ flexDirection: row, paddingHorizontal: 16, gap: 12 }}>
              {[0, 1, 2].map((i) => <ProductCardSkeleton key={i} width={150} />)}
            </View>
          )}
        </View>
      )}
      <PriceDrops onOpen={onOpen} />
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.md, padding: 10, gap: 12, alignItems: 'center' },
  img: { width: 96, height: 96, borderRadius: radius.sm, backgroundColor: colors.card, overflow: 'hidden' },
  go: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
});
