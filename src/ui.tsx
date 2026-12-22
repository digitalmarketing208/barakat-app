import React, { memo, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Switch, SwitchProps, Text, TextStyle, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { NavigationContext } from '@react-navigation/native';
import { border, colors, font, gutter, hit, radius, shadow } from './theme';
import { useI18n } from './i18n';
import { Product, money, sized } from './shopify';
import { currencyLabel } from './country/money';
import { useWishlist } from './store';
import { PressableScale, Shimmer, haptic } from './discovery/motion';
import { useDir } from './discovery/dir';
import { alpha, white } from './discovery/tint';
import { displayPrice, offerForProduct, useOfferNow } from './offers';
import { whatsapp } from './links';
import { logError } from './boot/errorLog';

export const T = ({ style, children, ...p }: React.ComponentProps<typeof Text>) => {
  const { align, rtl } = useI18n();
  const fs = (StyleSheet.flatten(style) as TextStyle | undefined)?.fontSize ?? 14;
  // Explicit line height so Arabic never clips: at least 1.6 times the size in Arabic. No letterSpacing anywhere.
  return <Text {...p} style={[{ fontFamily: font.regular, color: colors.text, textAlign: align, writingDirection: rtl ? 'rtl' : 'ltr', fontSize: fs, lineHeight: Math.round(fs * (rtl ? 1.65 : 1.5)) }, style]}>{children}</Text>;
};

/**
 * Status-bar icon colour for the screen that renders it, applied only while that screen is focused
 * (tab and stack screens stay mounted when covered, so an always-on StatusBar would leak to other screens).
 * `dark` icons on white or light headers, `light` icons on black / red / photo headers.
 * Outside a navigator (onboarding, error screens) it is always applied.
 */
export function FocusedStatusBar({ style }: { style: 'light' | 'dark' }) {
  const nav = useContext(NavigationContext);
  const [focused, setFocused] = useState(() => nav?.isFocused() ?? true);
  useEffect(() => {
    if (!nav) return;
    const offFocus = nav.addListener('focus', () => setFocused(true));
    const offBlur = nav.addListener('blur', () => setFocused(false));
    return () => { offFocus(); offBlur(); };
  }, [nav]);
  return focused ? <StatusBar style={style} /> : null;
}

export function Button({ title, onPress, icon, variant = 'primary', loading, disabled, style, testID }: {
  title: string; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap;
  /** primary: red (one per screen). secondary / ghost: white with a black border. dark: black. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'dark';
  loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const { row } = useDir();
  const [pressed, setPressed] = useState(false);
  const outline = variant === 'secondary' || variant === 'ghost';
  const bg = variant === 'primary' ? (pressed ? colors.redPressed : colors.red) : variant === 'dark' ? colors.black : colors.card;
  // Disabled: solid grey with dark text (about 6:1 contrast) rather than a faded colour.
  const fg = disabled ? colors.mutedOnBeige : outline ? colors.black : white;
  return (
    <PressableScale
      testID={testID} onPress={onPress} onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)} disabled={disabled || loading} to={0.97}
      style={[styles.btn, { backgroundColor: disabled ? colors.line : bg, flexDirection: row },
        outline && { borderWidth: 1.5, borderColor: disabled ? colors.line : colors.black }, style]}
      accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}>
      {loading ? <ActivityIndicator color={fg} /> : (<>
        {icon && <Ionicons name={icon} size={20} color={fg} />}
        <Text style={{ color: fg, fontFamily: font.bold, fontSize: 16, lineHeight: 26 }}>{title}</Text>
      </>)}
    </PressableScale>
  );
}

/** Black bold 14 link with a chevron. Red only for destructive or sale links (`tone="red"`). */
export function TextLink({ title, onPress, tone = 'black', testID }: { title: string; onPress: () => void; tone?: 'black' | 'red'; testID?: string }) {
  const { row, fwd } = useDir();
  const c = tone === 'red' ? colors.red : colors.black;
  return (
    <Pressable testID={testID} accessibilityLabel={title} onPress={onPress} hitSlop={4} accessibilityRole="button" style={{ minHeight: hit.min, flexDirection: row, alignItems: 'center', gap: 2 }}>
      <Text style={{ fontFamily: font.bold, fontSize: 14, lineHeight: 24, color: c }}>{title}</Text>
      <Ionicons name={fwd} size={16} color={c} />
    </Pressable>
  );
}

export function Chip({ label, active, onPress, icon, onRemove, sale, testID }: {
  label: string; active?: boolean; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap;
  /** Shows a close mark: the chip represents an applied filter that a tap removes. */
  onRemove?: boolean;
  /** Sale chips only: selected state is red instead of black. */
  sale?: boolean; testID?: string;
}) {
  const { row } = useDir();
  const fg = active ? white : colors.text;
  return (
    <PressableScale testID={testID} onPress={onPress} to={0.94} haptics accessibilityRole="button" accessibilityState={{ selected: !!active }} accessibilityLabel={label}
      style={[styles.chip, { flexDirection: row }, active && { backgroundColor: sale ? colors.red : colors.black, borderColor: sale ? colors.red : colors.black }]}>
      {icon && <Ionicons name={icon} size={15} color={fg} />}
      <Text style={{ fontFamily: font.regular, color: fg, fontSize: 14, lineHeight: 24 }}>{label}</Text>
      {onRemove && <Ionicons name="close" size={15} color={fg} />}
    </PressableScale>
  );
}

export function SectionHeader({ title, action, onAction, testID }: { title: string; action?: string; onAction?: () => void; testID?: string }) {
  const { row } = useDir();
  // 24 between sections, 12 between the heading and its content.
  return (
    <View style={{ flexDirection: row, justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: gutter, marginTop: 24, marginBottom: 12, minHeight: hit.min }}>
      <T testID={testID} accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 18, flexShrink: 1 }}>{title}</T>
      {action && onAction && <TextLink title={action} onPress={onAction} />}
    </View>
  );
}

/** Shimmer placeholder block (kept under its old name so every screen gets the new shimmer). */
export const Skeleton = Shimmer;

/** Placeholder with the exact footprint of ProductCard, so lists do not jump when data arrives. */
export function ProductCardSkeleton({ width }: { width?: number }) {
  return (
    <View style={[styles.card, border, width ? { width } : { flex: 1 }]}>
      <Shimmer style={{ height: 150, margin: 8, marginBottom: 0, borderRadius: radius.sm }} />
      <View style={{ padding: 12, gap: 8 }}>
        <Shimmer style={{ height: 12, borderRadius: 6 }} />
        <Shimmer style={{ height: 12, width: '60%', borderRadius: 6 }} />
        <Shimmer style={{ height: 16, width: '45%', borderRadius: 8, marginTop: 4 }} />
      </View>
    </View>
  );
}

export function ProductRowSkeleton() {
  const { row } = useDir();
  return (
    <View style={[styles.rowCard, border, { flexDirection: row }]}>
      <Shimmer style={{ width: 104, height: 104, borderRadius: radius.sm }} />
      <View style={{ flex: 1, gap: 9, justifyContent: 'center' }}>
        <Shimmer style={{ height: 10, width: '30%', borderRadius: 5 }} />
        <Shimmer style={{ height: 12, borderRadius: 6 }} />
        <Shimmer style={{ height: 12, width: '70%', borderRadius: 6 }} />
        <Shimmer style={{ height: 16, width: '40%', borderRadius: 8 }} />
      </View>
    </View>
  );
}

export function ErrorState({ message, onRetry, config, where = 'products' }: {
  message: string; onRetry?: () => void;
  /** The store is not configured (developer issue): show a friendly message + WhatsApp help to customers, log the reason. */
  config?: boolean; where?: string;
}) {
  const { t } = useI18n();
  useEffect(() => { if (config) logError(new Error('Shopify Storefront token is not set (EXPO_PUBLIC_SHOPIFY_TOKEN / config.ts)'), where); }, [config, where]);
  return (
    <View style={{ padding: 32, alignItems: 'center', gap: 14 }}>
      <Ionicons name="cloud-offline-outline" size={44} color={colors.muted} />
      <T style={{ textAlign: 'center', color: colors.muted }}>{config ? t('productsUnavailable') : message}</T>
      {onRetry && <Button title={t('retry')} onPress={onRetry} variant="ghost" />}
      {config && <Button title={t('needHelpWa')} icon="logo-whatsapp" variant="dark" onPress={() => { void whatsapp(t('needHelpWaMsg')); }} />}
    </View>
  );
}

/** Switch with the brand colours everywhere (red track, white thumb) and a 44pt touch area. `onDark` for dark gradients. */
export function BrandSwitch({ onDark, style, ...p }: SwitchProps & { onDark?: boolean }) {
  return (
    <View style={[styles.switchBox, style]}>
      <Switch hitSlop={12} {...p}
        trackColor={onDark ? { false: alpha(colors.card, 0.3), true: colors.amber } : { false: colors.line, true: colors.red }}
        thumbColor={colors.card} ios_backgroundColor={onDark ? alpha(colors.card, 0.3) : colors.line}
        {...({ activeThumbColor: colors.card, activeTrackColor: onDark ? colors.amber : colors.red } as object)} />
    </View>
  );
}

export function Empty({ icon, text, sub, action, testID }: { icon: keyof typeof Ionicons.glyphMap; text: string; sub?: string; action?: { label: string; onPress: () => void }; testID?: string }) {
  return (
    <View testID={testID} style={{ padding: 40, alignItems: 'center', gap: 10 }}>
      <View style={styles.emptyIcon}><Ionicons name={icon} size={40} color={colors.muted} /></View>
      <T style={{ color: colors.text, textAlign: 'center', fontFamily: font.bold, fontSize: 16 }}>{text}</T>
      {!!sub && <T style={{ color: colors.muted, textAlign: 'center', fontSize: 14 }}>{sub}</T>}
      {action && <Button title={action.label} onPress={action.onPress} style={{ marginTop: 6 }} />}
    </View>
  );
}

export const Price = ({ p, size = 16, testID }: { p: Product; size?: number; testID?: string }) => {
  const { t, lang } = useI18n();
  const { row } = useDir();
  const d = displayPrice(p, useOfferNow());
  const min = d.price, max = p.priceRange.maxVariantPrice;
  const was = d.compareAt;
  const onSale = !!was;
  return (
    <View testID={testID} style={{ flexDirection: row, alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
      {!d.differsFromShopify && min.amount !== max.amount && <Text style={{ fontFamily: font.regular, fontSize: Math.max(12, size - 3), color: colors.muted }}>{t('from')}</Text>}
      <Text style={{ fontFamily: font.black, fontSize: size, color: onSale ? colors.sale : colors.price }}>{money(min)} {currencyLabel(min.currencyCode || p.priceRange.minVariantPrice.currencyCode, lang)}</Text>
      {onSale && <Text style={{ fontFamily: font.regular, fontSize: Math.max(12, size - 3), color: colors.muted, textDecorationLine: 'line-through' }}>{money(was!)}</Text>}
    </View>
  );
};

/** Badge for a card: percent while a sale is live, else a live 1+1 badge. Re-renders itself at offer start/end. */
const useSaleBadge = (p: Product): string | null => {
  const { rtl, lang } = useI18n();
  const now = useOfferNow();
  const pct = displayPrice(p, now).pct;
  if (pct > 0) return rtl ? `‏${pct}%-` : `-${pct}%`;
  const b = offerForProduct(p, now, {}, ['bogo']);
  return (b && (lang === 'ar' ? b.badgeAr : b.badgeEn)) || null;
};

// Wishlist heart with a little pop when toggled. 44pt touch box around a 32pt visual circle.
function Heart({ handle, style }: { handle: string; style?: StyleProp<ViewStyle> }) {
  const { isWished, toggleWish } = useWishlist();
  const { t } = useI18n();
  const wished = isWished(handle);
  const v = useSharedValue(1);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  return (
    <Pressable
      onPress={() => { v.set(withSequence(withTiming(0.7, { duration: 90 }), withSpring(1, { damping: 9, stiffness: 320 }))); toggleWish(handle); }}
      testID="product-card-heart" hitSlop={4} style={[styles.heart, style]} accessibilityRole="button" accessibilityLabel={t('wishlist')} accessibilityState={{ selected: wished }}>
      <Animated.View style={[styles.heartDot, st]}><Ionicons name={wished ? 'heart' : 'heart-outline'} size={18} color={wished ? colors.red : colors.black} /></Animated.View>
    </Pressable>
  );
}

type CardProps = {
  p: Product; width?: number;
  onPress?: () => void;
  /** Stable alternative to onPress for long lists (lets the memoised card skip re-renders). */
  onOpen?: (handle: string) => void;
};

export const ProductCard = memo(function ProductCard({ p, onPress, onOpen, width }: CardProps) {
  const { t } = useI18n();
  const { start, end } = useDir();
  const badge = useSaleBadge(p);
  return (
    <PressableScale onPress={() => { haptic.tap(); if (onOpen) onOpen(p.handle); else onPress?.(); }}
      testID="product-card" style={[styles.card, border, width ? { width } : { flex: 1 }]} accessibilityRole="button" accessibilityLabel={p.title}>
      <View style={styles.cardImg}>
        {!!p.featuredImage?.url && <Image source={sized(p.featuredImage.url, 480)} style={StyleSheet.absoluteFill} contentFit="contain" transition={200} cachePolicy="memory-disk" recyclingKey={p.id} />}
        {!p.availableForSale && (
          <View style={[styles.soldTag, start(6)]}><Text style={{ color: white, fontFamily: font.bold, fontSize: 11, lineHeight: 16 }}>{t('soldOut')}</Text></View>
        )}
        {!!badge && <View style={[styles.saleTag, start(8)]}><Text style={{ color: white, fontFamily: font.bold, fontSize: 11, lineHeight: 16 }}>{badge}</Text></View>}
        <Heart handle={p.handle} style={end(2)} />
      </View>
      <View style={{ padding: 12, gap: 4 }}>
        {!!p.vendor && <T numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 11, color: colors.muted }}>{p.vendor}</T>}
        <T numberOfLines={2} style={{ fontFamily: font.regular, fontSize: 14, minHeight: 46 }}>{p.title}</T>
        <Price p={p} size={16} testID="product-card-price" />
      </View>
    </PressableScale>
  );
});

/** Full-width list row: bigger text, brand and stock at a glance. */
export const ProductRow = memo(function ProductRow({ p, onOpen }: { p: Product; onOpen: (handle: string) => void }) {
  const { t } = useI18n();
  const { row, start, end } = useDir();
  const badge = useSaleBadge(p);
  return (
    <PressableScale onPress={() => { haptic.tap(); onOpen(p.handle); }} to={0.98}
      testID="product-card" style={[styles.rowCard, border, { flexDirection: row }]} accessibilityRole="button" accessibilityLabel={p.title}>
      <View style={styles.rowImg}>
        {!!p.featuredImage?.url && <Image source={sized(p.featuredImage.url, 320)} style={StyleSheet.absoluteFill} contentFit="contain" transition={200} cachePolicy="memory-disk" recyclingKey={p.id} />}
        {!!badge && <View style={[styles.saleTag, { top: 4 }, start(4)]}><Text style={{ color: white, fontFamily: font.bold, fontSize: 11, lineHeight: 16 }}>{badge}</Text></View>}
      </View>
      <View style={{ flex: 1, gap: 3, justifyContent: 'center' }}>
        {!!p.vendor && <T numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 11, color: colors.muted }}>{p.vendor}</T>}
        <T numberOfLines={2} style={{ fontFamily: font.regular, fontSize: 14 }}>{p.title}</T>
        <Price p={p} size={16} testID="product-card-price" />
        <View style={{ flexDirection: row, alignItems: 'center', gap: 5 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: p.availableForSale ? colors.success : colors.muted }} />
          <T style={{ fontSize: 12, color: colors.muted }}>{p.availableForSale ? t('inStock') : t('soldOut')}</T>
        </View>
      </View>
      <Heart handle={p.handle} style={[{ top: 4 }, end(4)]} />
    </PressableScale>
  );
});

export function Hero({ title, sub, onPress, icon }: { title: string; sub: string; onPress: () => void; icon: keyof typeof Ionicons.glyphMap }) {
  const { row } = useDir();
  return (
    <PressableScale onPress={onPress} to={0.98} haptics accessibilityRole="button" accessibilityLabel={title} style={[{ marginHorizontal: gutter, borderRadius: radius.lg, overflow: 'hidden' }, shadow]}>
      <LinearGradient colors={[colors.red, colors.black]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 20, flexDirection: row, alignItems: 'center', gap: 14 }}>
        <View style={{ flex: 1 }}>
          <T style={{ color: white, fontFamily: font.black, fontSize: 18 }}>{title}</T>
          <T style={{ color: alpha(colors.card, 0.86), fontSize: 14, marginTop: 4 }}>{sub}</T>
        </View>
        <View style={styles.heroIcon}><Ionicons name={icon} size={30} color={colors.amber} /></View>
      </LinearGradient>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: hit.primary, paddingVertical: 8, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 22 },
  switchBox: { minWidth: 52, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  chip: { paddingHorizontal: 16, minHeight: hit.min, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', gap: 6 },
  card: { backgroundColor: colors.card, borderRadius: radius.md },
  cardImg: { height: 150, backgroundColor: colors.surfaceAlt, margin: 8, marginBottom: 0, borderRadius: radius.sm, overflow: 'hidden' },
  rowCard: { backgroundColor: colors.card, borderRadius: radius.md, padding: 10, gap: 12, marginHorizontal: gutter },
  rowImg: { width: 104, height: 104, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt, overflow: 'hidden' },
  // Same visual spot as before (circle 8pt from the corner); the 44pt box adds 6pt of touch area on each side.
  heart: { position: 'absolute', top: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heartDot: { width: 32, height: 32, borderRadius: 16, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', ...border },
  saleTag: { position: 'absolute', top: 8, minWidth: 40, height: 24, paddingHorizontal: 7, borderRadius: 12, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  soldTag: { position: 'absolute', bottom: 6, backgroundColor: colors.mutedOnBeige, borderRadius: 8, paddingHorizontal: 6 },
  heroIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: alpha(colors.card, 0.14), alignItems: 'center', justifyContent: 'center' },
  emptyIcon: { width: 84, height: 84, borderRadius: 42, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' },
});
