import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { trustedNow } from './offers/clock';
import { FlatList, Linking, PixelRatio, Pressable, StyleSheet, Text, View, ViewToken, useWindowDimensions } from 'react-native';
import Animated, {
  Easing, SharedValue, cancelAnimation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming,
} from 'react-native-reanimated';
import { useIsFocused } from '@react-navigation/native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as WebBrowser from 'expo-web-browser';
import { colors, font, radius, shadow } from './theme';
import { useI18n } from './i18n';
import { T } from './ui';
import { BRANDS, EYE_TEST_BACKDROP, EYE_TEST_BANNER, FOOTER_LINKS, GAMER_BACKDROP, Go, HERO, HERO_RATIO, HeroKey, REVIEWS, SOCIAL, STRAP, TILES } from './siteData';
import type { HeroSlide, L10n, Link, TileItem } from './home/types';
import { Located } from './useNearest';
import { branchAddr, branchName, cityName, hasBranches, ksaNow } from './branches';
import { SITE, feature } from './config';
import { dayHours, hoursLabel, openState } from './central/hours';
import { callBranch, directions } from './links';
import { PressableScale, Shimmer, haptic } from './discovery/motion';
import { BannerCopy, NativeBanner } from './discovery/Promos';
import { useDir } from './discovery/dir';
import { DKey, useD } from './discovery/strings';
import { alpha, white } from './discovery/tint';
import { activeOffers, useOfferNow } from './offers';
import { sized } from './shopify';
/** Website host of the active store for the footer (barakatoptical.com.sa / the UAE domain). */
const siteHost = () => SITE.base.replace(/^https?:\/\//, '').replace(/\/.*$/, '') || 'barakatoptical.com.sa';

/** One horizontal page margin for every home section. */
export const GUTTER = 16;
/** Neutral warm blurhash shown while CDN images load, so layout never jumps and there is no white flash. */
export const IMG_PLACEHOLDER = { blurhash: 'L6PZfSi_.AyE_3t7t7R**0o#DgR4' };
const open = (url: string) => WebBrowser.openBrowserAsync(url).catch(() => Linking.openURL(url));

export const SectionTitle = ({ title, sub }: { title: string; sub?: string }) => (
  <View style={{ paddingHorizontal: GUTTER, marginTop: 28, marginBottom: 12 }}>
    <T style={{ fontFamily: font.black, fontSize: 19, lineHeight: 28 }} accessibilityRole="header">{title}</T>
    {!!sub && <T style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>{sub}</T>}
  </View>
);

// Rotating promo strap, same texts as the website's top bar.
export function Strap() {
  const { lang } = useI18n();
  const { row } = useDir();
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  const a = useSharedValue(1);
  const now = useOfferNow();
  // Live strap offers first; each disappears at its end time (trusted clock), the fixed texts stay.
  const list = [...activeOffers(now, ['strap']).map((o) => (lang === 'ar' ? o.titleAr : o.titleEn)).filter(Boolean), ...STRAP[lang]];
  useEffect(() => {
    const id = setInterval(() => {
      a.set(withTiming(0, { duration: 220 }));
      setTimeout(() => { setI((n) => (n + 1) % list.length); a.set(withTiming(1, { duration: 260 })); }, reduce ? 0 : 230);
    }, 3600);
    return () => clearInterval(id);
  }, [a, list.length, reduce]);
  const st = useAnimatedStyle(() => ({ opacity: a.value, transform: [{ translateY: (1 - a.value) * 6 }] }));
  return (
    <View testID="home-strap" style={{ backgroundColor: colors.card, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line, minHeight: 36, paddingVertical: 8, alignItems: 'center', flexDirection: row, justifyContent: 'center', gap: 8 }}>
      <Ionicons name="shield-checkmark" size={15} color={colors.red} />
      <Animated.Text style={[{ color: colors.text, fontFamily: font.medium, fontSize: 13 }, st]}>{list[i % list.length]}</Animated.Text>
    </View>
  );
}

// ---- Hero carousel -------------------------------------------------------------------------------

const AUTO = 5200;     // time each slide stays before auto-advancing
const RESUME = 2600;   // auto-play restarts this long after the finger lifts
const GAP = 12;
const VIEW_CFG = { itemVisiblePercentThreshold: 60 };
const HERO_COPY: Record<HeroKey, { keys: [DKey, DKey, DKey, DKey]; icon: keyof typeof Ionicons.glyphMap; tone: 'brand' | 'gamer' }> = {
  new: { keys: ['heroNewEyebrow', 'heroNewTitle', 'heroNewSub', 'shopNow'], icon: 'sparkles', tone: 'brand' },
  eye: { keys: ['eyeEyebrow', 'eyeTitle', 'eyeSub', 'bookNow'], icon: 'eye-outline', tone: 'brand' },
  gamer: { keys: ['gamerEyebrow', 'gamerTitle', 'gamerSub', 'gamerCta'], icon: 'game-controller-outline', tone: 'gamer' },
};
const useCopy = () => {
  const d = useD();
  return (k: [DKey, DKey, DKey, DKey]): BannerCopy => ({ eyebrow: d(k[0]), title: d(k[1]), sub: d(k[2]), cta: d(k[3]) });
};

/** Old in-app link shape (siteData) to the manifest link shape. */
export const goToLink = (g: Go): Link => (g.booking ? { screen: 'Booking' } : { collection: g.collection, title: g.title ? { ar: g.title, en: g.title } : undefined });

/** Which built-in native copy (and text-free backdrop) a manifest slide falls back to when its artwork fails. */
const heroKeyOf = (id: string, link: Link): HeroKey | undefined => {
  if (link.screen === 'Booking' || /eye/i.test(id)) return 'eye';
  if (/gamer/i.test(id) || /gamer/.test(link.collection ?? '')) return 'gamer';
  if (/new/i.test(id) || /new-arrivals/.test(link.collection ?? '')) return 'new';
  return undefined;
};

type HeroItem = { key: string; img: { ar: string | null; en: string | null }; backdrop?: string; link: Link; label?: L10n; copyKey?: HeroKey; offer?: boolean; title?: string };
type SlideProps = { item: HeroItem; index: number; x: SharedValue<number>; y?: SharedValue<number>; bw: number; h: number; sign: number; onLink: (l: Link, label?: string) => void };

const Slide = React.memo(function Slide({ item, index, x, y, bw, h, sign, onLink }: SlideProps) {
  const { lang } = useI18n();
  const copy = useCopy();
  const d = useD();
  const src = item.img[lang];
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  // No artwork for this language (or it failed to load): draw the banner natively with translated text.
  const native = !item.offer && (!src || failed);
  // Artwork carries text near its edges, so it only drifts a little; text-free photos can move more.
  const px = native ? 26 : 8, py = native ? 22 : 8;
  const step = bw + GAP;
  const layer = useAnimatedStyle(() => ({
    transform: [
      { translateX: sign * interpolate(x.value, [(index - 1) * step, index * step, (index + 1) * step], [-px, 0, px], 'clamp') },
      { translateY: y ? interpolate(y.value, [0, 320], [0, py], 'clamp') : 0 },
    ],
  }));
  const card = useAnimatedStyle(() => ({
    transform: [{ scale: interpolate(x.value, [(index - 1) * step, index * step, (index + 1) * step], [0.95, 1, 0.95], 'clamp') }],
  }));
  const meta = item.copyKey ? HERO_COPY[item.copyKey] : undefined;
  const label = item.label?.[lang] || item.title || '';
  const c: BannerCopy = item.offer ? { eyebrow: '', title: label, sub: '', cta: '' }
    : meta ? copy(meta.keys) : { eyebrow: '', title: label, sub: '', cta: d('shopNow') };
  const a11y = label || `${c.title}. ${c.sub}`;
  const box = { position: 'absolute' as const, left: -px, right: -px, top: -py, bottom: 0 };
  return (
    <Animated.View style={[{ width: bw, height: h }, card]}>
      <PressableScale to={0.98} onPress={() => { haptic.tap(); onLink(item.link, label || c.title); }} accessibilityRole="button" accessibilityLabel={a11y}
        style={[{ flex: 1, borderRadius: radius.lg, backgroundColor: colors.dark }, shadow]}>
        <View style={{ flex: 1, borderRadius: radius.lg, overflow: 'hidden' }}>
          {native ? (
            <NativeBanner copy={c} icon={meta?.icon ?? 'pricetag-outline'} tone={meta?.tone ?? 'brand'} style={StyleSheet.absoluteFill}>
              {item.backdrop ? (
                <Animated.View style={[box, layer]}>
                  <Image source={item.backdrop} style={{ flex: 1 }} contentFit="cover" contentPosition="top" cachePolicy="memory-disk" transition={250} placeholder={IMG_PLACEHOLDER} />
                </Animated.View>
              ) : <View />}
            </NativeBanner>
          ) : (
            <>
              {!loaded && <Shimmer style={[StyleSheet.absoluteFill, { borderRadius: 0 }]} />}
              <Animated.View style={[box, layer]}>
                <Image source={src} style={{ flex: 1 }} contentFit="cover" cachePolicy="memory-disk" priority={index === 0 ? 'high' : 'normal'} transition={250} placeholder={IMG_PLACEHOLDER}
                  onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
              </Animated.View>
            </>
          )}
        </View>
      </PressableScale>
    </Animated.View>
  );
});

function Dot({ on, p }: { on: boolean; p: SharedValue<number> }) {
  const { alignStart } = useDir();
  const w = useSharedValue(on ? 26 : 7);
  useEffect(() => { w.set(withTiming(on ? 26 : 7, { duration: 240 })); }, [on, w]);
  const box = useAnimatedStyle(() => ({ width: w.value }));
  const fill = useAnimatedStyle(() => ({ width: `${(on ? p.value : 0) * 100}%` }));
  return (
    <Animated.View style={[s.dotBox, box, { alignItems: alignStart, backgroundColor: on ? alpha(colors.red, 0.25) : colors.line }]}>
      {on && <Animated.View style={[s.dotFill, fill]} />}
    </Animated.View>
  );
}

/** Bundled slides (siteData) in the manifest shape, used when the feed has no hero. */
// Expired slides (e.g. the sale after its end date) are left out.
const bundledHero = (): HeroItem[] => HERO.filter((x) => !('endsAt' in x && x.endsAt && Date.parse(String(x.endsAt)) <= trustedNow())).map((x) => ({ key: x.key, img: x.img, backdrop: x.backdrop, link: goToLink(x.go), copyKey: x.key }));

/**
 * Home hero: language-specific banners with a parallax drift, auto-play that pauses while touched
 * (and when the tab is not focused or the user prefers reduced motion), and progress dots.
 * Slides come from the home manifest; live banner offers join at the front.
 */
export function HeroCarousel({ slides: input, onLink, scrollY }: { slides?: HeroSlide[]; onLink: (l: Link, label?: string) => void; scrollY?: SharedValue<number> }) {
  const { row, flip, lang } = useDir();
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const focused = useIsFocused();
  const [idx, setIdx] = useState(0);
  const [held, setHeld] = useState(false);
  const ref = useRef<FlatList<HeroItem>>(null);
  const resume = useRef<ReturnType<typeof setTimeout> | null>(null);
  const x = useSharedValue(0);
  const p = useSharedValue(reduce ? 1 : 0);
  const ratio = input?.[0]?.ratio && input[0].ratio > 0 ? input[0].ratio : HERO_RATIO;
  const bw = width - GUTTER * 2, h = Math.round(bw / ratio), step = bw + GAP;
  const now = useOfferNow();
  const base = useMemo<HeroItem[]>(() => (input?.length ? input.map((sl) => {
    const k = heroKeyOf(sl.id, sl.link);
    return { key: sl.id, img: { ar: sl.image.ar || null, en: sl.image.en || null }, link: sl.link, label: sl.label, copyKey: k, backdrop: k ? HERO.find((hh) => hh.key === k)?.backdrop : undefined };
  }) : bundledHero()), [input]);
  // Banner offers (with an image) join the carousel only while live per the trusted clock.
  const slides = useMemo<HeroItem[]>(() => [
    ...activeOffers(now, ['banner']).filter((o) => o.bannerImage).map((o) => {
      // Offer banners can be full-size uploads: ask the CDN for one sized to the slide (big decode costs on low-end phones).
      const img = sized(o.bannerImage!, Math.min(1080, Math.ceil(bw * PixelRatio.get())))!;
      return { key: `offer-${o.id}`, img: { ar: img, en: img }, link: { collection: o.link?.collection }, title: lang === 'ar' ? o.titleAr : o.titleEn, offer: true } as HeroItem;
    }),
    ...base,
  ], [now, lang, bw, base]);
  const n = slides.length;
  const playing = !held && focused && !reduce && n > 1;

  useEffect(() => {
    if (!playing) { cancelAnimation(p); if (reduce) p.set(1); return; }
    p.set(0);
    p.set(withTiming(1, { duration: AUTO, easing: Easing.linear }));
    const id = setTimeout(() => {
      const m = (idx + 1) % n;
      ref.current?.scrollToIndex({ index: m, animated: true });
      setIdx(m);
    }, AUTO);
    return () => clearTimeout(id);
  }, [playing, idx, n, p, reduce]);
  useEffect(() => () => { if (resume.current) clearTimeout(resume.current); }, []);

  const hold = () => { if (resume.current) clearTimeout(resume.current); setHeld(true); };
  const release = () => {
    if (resume.current) clearTimeout(resume.current);
    resume.current = setTimeout(() => setHeld(false), RESUME);
  };
  const onScroll = useAnimatedScrollHandler((e) => { x.value = e.contentOffset.x; });
  const onViewable = useCallback(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const i = viewableItems[0]?.index;
    if (i != null) setIdx(i);
  }, []);
  // Parallax on scroll is skipped on reduce-motion (and costs nothing then).
  const renderItem = useCallback(({ item, index }: { item: HeroItem; index: number }) => (
    <Slide item={item} index={index} x={x} y={reduce ? undefined : scrollY} bw={bw} h={h} sign={flip ? -1 : 1} onLink={onLink} />
  ), [x, scrollY, bw, h, flip, onLink, reduce]);

  if (!n) return null;
  return (
    <View style={{ marginTop: 14 }} onTouchStart={hold} onTouchEnd={release} onTouchCancel={release}>
      <Animated.FlatList
        ref={ref} data={slides} keyExtractor={(it) => `${it.key}-${lang}`} renderItem={renderItem}
        horizontal inverted={flip} showsHorizontalScrollIndicator={false}
        snapToInterval={step} decelerationRate="fast" disableIntervalMomentum
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: GAP }}
        getItemLayout={(_d, i) => ({ length: step, offset: step * i, index: i })}
        onScroll={onScroll} scrollEventThrottle={16}
        onScrollBeginDrag={hold} onMomentumScrollEnd={release}
        onViewableItemsChanged={onViewable} viewabilityConfig={VIEW_CFG}
        initialNumToRender={1} maxToRenderPerBatch={2} windowSize={3}
      />
      {n > 1 && (
        <View style={{ flexDirection: row, justifyContent: 'center', gap: 6, marginTop: 12 }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          {slides.map((it, k) => <Dot key={it.key} on={k === idx} p={p} />)}
        </View>
      )}
    </View>
  );
}

type Tile = { key: string; label: string; img: string; link: Link };

/** Category tiles ("your glasses, your way"): manifest items, else the bundled set. First tile is wide. */
export function CategoryTiles({ items, onLink }: { items?: TileItem[]; onLink: (l: Link, label?: string) => void }) {
  const { t, lang } = useI18n();
  const { row, arrow } = useDir();
  const { width } = useWindowDimensions();
  const full = width - GUTTER * 2;
  const tw = (full - 12) / 2;
  const list: Tile[] = items?.length
    ? items.map((x) => ({ key: x.key, label: x.label[lang], img: x.image, link: x.link }))
    : TILES.map((x) => ({ key: x.key, label: t(x.key), img: x.img, link: goToLink(x.go) }));
  return (
    <View>
      <SectionTitle title={t('yourWay')} />
      <View style={{ flexDirection: row, flexWrap: 'wrap', paddingHorizontal: GUTTER, gap: 12 }}>
        {list.map((x, k) => {
          const wide = k === 0 || (k === list.length - 1 && list.length % 2 === 0);
          return (
            <PressableScale key={x.key} haptics onPress={() => onLink(x.link, x.label)} accessibilityRole="button" accessibilityLabel={x.label}
              style={[{ width: wide ? full : tw, height: wide ? 160 : 180, borderRadius: radius.lg, backgroundColor: colors.dark }, shadow]}>
              <View style={{ flex: 1, borderRadius: radius.lg, overflow: 'hidden' }}>
                <Image source={x.img} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={200} placeholder={IMG_PLACEHOLDER} placeholderContentFit="cover" recyclingKey={x.img} accessibilityIgnoresInvertColors />
                <View style={s.tileShade} />
                <View style={{ position: 'absolute', bottom: 12, left: 14, right: 14, flexDirection: row, alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <Text numberOfLines={2} style={{ color: white, fontFamily: font.black, fontSize: 16, flexShrink: 1 }}>{x.label}</Text>
                  <View style={s.tileArrow}><Ionicons name={arrow} size={16} color={colors.red} /></View>
                </View>
              </View>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

/** Slim campaign strip from the manifest (about 8:1). Hidden if the artwork fails. */
export function SlimBanner({ image, ratio, link, onLink }: { image: L10n; ratio: number; link?: Link; onLink: (l: Link, label?: string) => void }) {
  const { lang } = useI18n();
  const { width } = useWindowDimensions();
  const [failed, setFailed] = useState(false);
  const src = image[lang] || image.ar;
  if (!src || failed) return null;
  const bw = width - GUTTER * 2;
  const h = Math.max(44, Math.round(bw / (ratio > 0 ? ratio : 8)));
  const tappable = !!(link && (link.collection || link.product || link.screen));
  const body = <Image source={src} style={{ width: bw, height: h }} contentFit="cover" cachePolicy="memory-disk" transition={200} onError={() => setFailed(true)} accessibilityIgnoresInvertColors />;
  return (
    <View style={{ marginHorizontal: GUTTER, marginTop: 24, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.line }}>
      {tappable ? (
        <PressableScale to={0.98} haptics onPress={() => onLink(link!)} accessibilityRole="button" accessibilityLabel={link!.title?.[lang] ?? ''}>{body}</PressableScale>
      ) : body}
    </View>
  );
}

/** "Have medical insurance? Check your eyewear cover", drawn natively. Opens the Insurance screen. */
export function InsuranceBanner({ onPress }: { onPress: () => void }) {
  const d = useD();
  const c: BannerCopy = { eyebrow: d('insEyebrow'), title: d('insTitle'), sub: d('insSub'), cta: d('insCta') };
  return (
    <PressableScale to={0.98} haptics onPress={onPress} accessibilityRole="button" accessibilityLabel={`${c.title}. ${c.sub}`}
      style={[{ marginHorizontal: GUTTER, marginTop: 28, borderRadius: radius.lg, backgroundColor: colors.dark }, shadow]}>
      <View style={{ borderRadius: radius.lg, overflow: 'hidden' }}>
        <NativeBanner copy={c} icon="shield-checkmark-outline" backdrop={EYE_TEST_BACKDROP} style={{ minHeight: 210 }} />
      </View>
    </PressableScale>
  );
}

const SOCIAL_LABEL: Record<string, string> = {
  'logo-instagram': 'Instagram', 'logo-facebook': 'Facebook', 'logo-twitter': 'X', 'logo-tiktok': 'TikTok', 'logo-snapchat': 'Snapchat', 'logo-youtube': 'YouTube', 'logo-whatsapp': 'WhatsApp',
};

/** Four shortcuts under the hero: book an eye test, customer care, rewards, order tracking. */
export function QuickActions({ onGo }: { onGo: (to: 'Booking' | 'Support' | 'Rewards' | 'OrderTrack') => void }) {
  const { t } = useI18n();
  const { row } = useDir();
  const items: { to: 'Booking' | 'Support' | 'Rewards' | 'OrderTrack'; icon: keyof typeof Ionicons.glyphMap; k: 'quickEyeTest' | 'quickCare' | 'quickRewards' | 'quickTrack' }[] = [
    { to: 'Booking', icon: 'eye-outline', k: 'quickEyeTest' },
    { to: 'Support', icon: 'headset-outline', k: 'quickCare' },
    { to: 'Rewards', icon: 'gift-outline', k: 'quickRewards' },
    { to: 'OrderTrack', icon: 'cube-outline', k: 'quickTrack' },
  ].filter((x) => (x.to !== 'Rewards' || feature('rewards')) && (x.to !== 'Booking' || hasBranches())) as typeof items; // Saudi-only / branch-only actions
  return (
    <View accessibilityLabel={t('quickActions')} style={{ flexDirection: row, paddingHorizontal: GUTTER, marginTop: 20, gap: 10 }}>
      {items.map((x) => (
        <PressableScale key={x.to} haptics onPress={() => onGo(x.to)} accessibilityRole="button" accessibilityLabel={t(x.k)}
          style={[s.quick, shadow]}>
          <View style={s.quickIcon}><Ionicons name={x.icon} size={22} color={colors.red} /></View>
          <T numberOfLines={2} style={{ fontFamily: font.bold, fontSize: 12, textAlign: 'center', lineHeight: 16 }}>{t(x.k)}</T>
        </PressableScale>
      ))}
    </View>
  );
}

export function Promises() {
  const { t } = useI18n();
  const { row } = useDir();
  const items: { icon: keyof typeof Ionicons.glyphMap; a: any; b: any }[] = [
    { icon: 'ribbon-outline', a: 'p1', b: 'p1s' }, { icon: 'rocket-outline', a: 'p2', b: 'p2s' },
    { icon: 'lock-closed-outline', a: 'p3', b: 'p3s' }, { icon: 'headset-outline', a: 'p4', b: 'p4s' },
  ];
  return (
    <View>
      <SectionTitle title={t('promisesTitle')} />
      <View style={{ flexDirection: row, flexWrap: 'wrap', paddingHorizontal: GUTTER - 6 }}>
        {items.map((p) => (
          <View key={p.a} style={{ width: '50%', padding: 6 }}>
            <View style={[s.promise, shadow]}>
              <View style={s.promiseIcon}><Ionicons name={p.icon} size={22} color={colors.red} /></View>
              <T style={{ fontFamily: font.bold, fontSize: 13, textAlign: 'center' }}>{t(p.a)}</T>
              <T style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>{t(p.b)}</T>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function RailHeading({ title, sub, onAll, titleTestID }: { title: string; sub?: string; onAll?: () => void; titleTestID?: string }) {
  const { t } = useI18n();
  const { row, fwd } = useDir();
  return (
    <View style={{ flexDirection: row, justifyContent: 'space-between', alignItems: 'flex-end', paddingHorizontal: GUTTER, marginTop: 28, marginBottom: 12, gap: 12 }}>
      <View style={{ flex: 1 }}>
        <T testID={titleTestID} style={{ fontFamily: font.black, fontSize: 19, lineHeight: 28 }} accessibilityRole="header">{title}</T>
        {!!sub && <T style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>{sub}</T>}
      </View>
      {onAll && (
        <Pressable onPress={() => { haptic.tap(); onAll(); }} hitSlop={10} accessibilityRole="button" accessibilityLabel={`${t('viewAll')}: ${title}`} style={{ flexDirection: row, alignItems: 'center', gap: 2, minHeight: 44 }}>
          <Text style={{ fontFamily: font.bold, color: colors.red }}>{t('viewAll')}</Text>
          <Ionicons name={fwd} size={16} color={colors.red} />
        </Pressable>
      )}
    </View>
  );
}

/** Free eye test promo. Uses the website artwork when it exists in the active language, else a native banner. */
export function EyeTestBanner(p: { onPress: () => void; nearest?: string }) {
  const { lang } = useI18n();
  // Remount per language so the artwork's load / fail state starts clean.
  return <EyeTestArt key={lang} {...p} />;
}
function EyeTestArt({ onPress, nearest }: { onPress: () => void; nearest?: string }) {
  const { lang } = useI18n();
  const d = useD();
  const copy = useCopy();
  const src = EYE_TEST_BANNER[lang];
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const c = copy(HERO_COPY.eye.keys);
  const bw = useWindowDimensions().width - GUTTER * 2;
  return (
    <PressableScale to={0.98} haptics onPress={onPress} accessibilityRole="button" accessibilityLabel={`${c.title}. ${c.sub}`}
      style={[{ marginHorizontal: GUTTER, marginTop: 28, borderRadius: radius.lg, backgroundColor: colors.dark }, shadow]}>
      <View style={{ borderRadius: radius.lg, overflow: 'hidden' }}>
        {src && !failed ? (
          <View style={{ width: bw, height: Math.round(bw / HERO_RATIO) }}>
            {!loaded && <Shimmer style={[StyleSheet.absoluteFill, { borderRadius: 0 }]} />}
            <Image source={src} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={250} placeholder={IMG_PLACEHOLDER}
              onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />
          </View>
        ) : (
          <NativeBanner copy={c} icon="eye-outline" backdrop={EYE_TEST_BACKDROP} note={nearest ? d('eyeNearest', { x: nearest }) : undefined} style={{ width: bw, height: 230 }} />
        )}
      </View>
    </PressableScale>
  );
}

/** Gamer Vision promo: dark card with the amber (orange-lens) accent, text drawn natively in both languages. */
export function GamerPromo({ onPress }: { onPress: () => void }) {
  const copy = useCopy();
  const c = copy(HERO_COPY.gamer.keys);
  return (
    <PressableScale to={0.98} haptics onPress={onPress} accessibilityRole="button" accessibilityLabel={`${c.title}. ${c.sub}`}
      style={[{ marginHorizontal: GUTTER, marginTop: 28, borderRadius: radius.lg, backgroundColor: colors.dark }, shadow]}>
      <View style={{ borderRadius: radius.lg, overflow: 'hidden' }}>
        <NativeBanner copy={c} icon="game-controller-outline" tone="gamer" backdrop={GAMER_BACKDROP} style={{ height: 230 }} />
      </View>
    </PressableScale>
  );
}

export function Brands({ onBrand }: { onBrand: (handle: string, name: string) => void }) {
  const { t } = useI18n();
  const { flip } = useDir();
  return (
    <View>
      <SectionTitle title={t('brandsTitle')} />
      <FlatList horizontal inverted={flip} data={BRANDS} keyExtractor={(b) => b.handle} showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 10, paddingBottom: 8 }} initialNumToRender={5} windowSize={5}
        renderItem={({ item }) => (
          <PressableScale haptics onPress={() => onBrand(item.handle, item.name)} accessibilityRole="button" accessibilityLabel={item.name} style={[s.brand, shadow]}>
            <Image source={item.img} style={{ width: 84, height: 48 }} contentFit="contain" cachePolicy="memory-disk" transition={150} />
          </PressableScale>
        )} />
    </View>
  );
}

export function Reviews() {
  const { t } = useI18n();
  const { row, flip } = useDir();
  const rw = Math.round(useWindowDimensions().width * 0.78);
  return (
    <View>
      <SectionTitle title={t('reviewsTitle')} />
      <FlatList horizontal inverted={flip} data={REVIEWS} keyExtractor={(r, i) => `${i}-${r.name}`} showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12, paddingBottom: 6 }} snapToInterval={rw + 12} decelerationRate="fast"
        renderItem={({ item }) => (
          <View accessible accessibilityLabel={`${item.name}. ${item.text}`} style={[s.review, shadow, { width: rw }]}>
            <View style={{ flexDirection: row, alignItems: 'center', gap: 2, marginBottom: 8 }}>
              {[0, 1, 2, 3, 4].map((k) => <Ionicons key={k} name="star" size={15} color={colors.amber} />)}
              <View style={{ flex: 1 }} />
              <Ionicons name="logo-google" size={16} color={colors.muted} />
            </View>
            <T style={{ fontSize: 13.5, flex: 1 }} numberOfLines={5}>{item.text}</T>
            <T style={{ fontFamily: font.bold, fontSize: 13, marginTop: 10 }} numberOfLines={1}>{item.name}</T>
            <T style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>{item.where}</T>
          </View>
        )} />
    </View>
  );
}

export function BranchesRail({ list, onAll }: { list: Located[]; onAll: () => void }) {
  const { t, rtl } = useI18n();
  const { row, flip } = useDir();
  return (
    <View>
      <RailHeading title={t('ourBranches')} onAll={onAll} />
      <FlatList horizontal inverted={flip} data={list} keyExtractor={(b) => b.name} showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: GUTTER, gap: 12, paddingBottom: 6 }} initialNumToRender={4}
        renderItem={({ item: b, index }) => {
          const st = openState(b);
          return (
            <View style={[s.branch, shadow]}>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
                <Ionicons name="location" size={16} color={colors.red} />
                {index === 0 && b.km != null && <Text style={{ fontFamily: font.bold, fontSize: 12, color: colors.red }}>{t('nearest')} · {b.km.toFixed(1)} {t('km')}</Text>}
              </View>
              <T style={{ fontFamily: font.black, fontSize: 15, marginTop: 4 }} numberOfLines={1}>{branchName(b, rtl)}</T>
              <T style={{ color: colors.muted, fontSize: 12 }} numberOfLines={2}>{branchAddr(b, rtl) || cityName(b, rtl)}</T>
              <View style={{ flexDirection: row, alignItems: 'center', gap: 6, marginTop: 6 }}>
                <View style={[s.dot, { backgroundColor: st.open ? colors.success : colors.muted }]} />
                <T style={{ fontSize: 12 }}>{st.open ? t('openNow') : t('closed')} · {hoursLabel(dayHours(b, ksaNow().day), rtl, t('closed'))}</T>
              </View>
              <View style={{ flexDirection: row, gap: 8, marginTop: 10 }}>
                <Pressable style={s.mini} onPress={() => callBranch(b)} accessibilityRole="button" accessibilityLabel={`${t('call')}: ${b.name}`}><Ionicons name="call" size={14} color={white} /></Pressable>
                <Pressable style={[s.mini, { backgroundColor: colors.maroon }]} onPress={() => directions(b)} accessibilityRole="button" accessibilityLabel={`${t('directions')}: ${b.name}`}><Ionicons name="navigate" size={14} color={white} /></Pressable>
              </View>
            </View>
          );
        }} />
    </View>
  );
}

export function SiteFooter({ onLegal }: { onLegal?: (doc: 'privacy' | 'terms') => void } = {}) {
  const { t } = useI18n();
  const { row } = useDir();
  return (
    <View style={{ marginTop: 34, backgroundColor: colors.dark, paddingTop: 26, paddingBottom: 40, paddingHorizontal: GUTTER, borderTopLeftRadius: 28, borderTopRightRadius: 28 }}>
      <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>
        {FOOTER_LINKS.filter((l) => !(onLegal && (l.k === 'privacy' || l.k === 'terms'))).map((l) => (
          <Pressable key={l.k} onPress={() => open(l.url)} accessibilityRole="link" accessibilityLabel={t(l.k)} hitSlop={4} style={s.fLink}>
            <Text style={{ color: colors.beige, fontFamily: font.medium, fontSize: 13 }}>{t(l.k)}</Text>
          </Pressable>
        ))}
        {onLegal && (['privacy', 'terms'] as const).map((k) => (
          <Pressable key={k} onPress={() => onLegal(k)} accessibilityRole="link" accessibilityLabel={t(k)} hitSlop={4} style={s.fLink}>
            <Text style={{ color: colors.beige, fontFamily: font.medium, fontSize: 13 }}>{t(k)}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: row, gap: 12, marginTop: 20, justifyContent: 'center' }}>
        {SOCIAL.map((x) => (
          <Pressable key={x.icon} onPress={() => Linking.openURL(x.url)} accessibilityRole="link" accessibilityLabel={SOCIAL_LABEL[x.icon] ?? x.icon} style={s.soc}>
            <Ionicons name={x.icon} size={18} color={white} />
          </Pressable>
        ))}
      </View>
      <Text style={{ color: colors.beige, opacity: 0.7, textAlign: 'center', fontFamily: font.regular, fontSize: 12, marginTop: 18 }}>© 2026 Barakat Optical · {siteHost()}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  tileShade: { ...(StyleSheet.absoluteFill as object), backgroundColor: alpha(colors.dark, 0.3) },
  tileArrow: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  quick: { flex: 1, minHeight: 92, backgroundColor: colors.card, borderRadius: radius.md, paddingVertical: 10, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center', gap: 6 },
  quickIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: alpha(colors.red, 0.09), alignItems: 'center', justifyContent: 'center' },
  promise: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, alignItems: 'center', gap: 4, minHeight: 118 },
  promiseIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: alpha(colors.red, 0.09), alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  brand: { width: 108, height: 72, borderRadius: radius.md, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  review: { backgroundColor: colors.card, borderRadius: radius.md, padding: 16, minHeight: 170 },
  branch: { width: 236, backgroundColor: colors.card, borderRadius: radius.md, padding: 14 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  dotBox: { height: 7, borderRadius: 4, overflow: 'hidden' },
  dotFill: { height: 7, borderRadius: 4, backgroundColor: colors.red },
  mini: { flex: 1, height: 44, borderRadius: radius.pill, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  fLink: { paddingHorizontal: 14, minHeight: 44, justifyContent: 'center',  borderRadius: radius.pill, borderWidth: 1, borderColor: alpha(colors.beige, 0.28) },
  soc: { width: 44, height: 44, borderRadius: 22, backgroundColor: alpha(colors.card, 0.12), alignItems: 'center', justifyContent: 'center' },
});
