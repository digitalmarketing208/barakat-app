import React, { memo, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, Switch, SwitchProps, Text, TextStyle, View, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { Image } from 'expo-image';
import Ionicons from './kit/Ion';
import { StatusBar } from 'expo-status-bar';
import { NavigationContext } from '@react-navigation/native';
import { colors, e1, font, gutter, hit, radius } from './theme';
import { Icon, IconName } from './kit/Icon';
import { hasTryOnColour, useTryOnIndex } from './tryon/index';
import { swatchOf } from './kit/swatch';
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
import { EmptyState } from './ui/new-c/kit';
import { productKind } from './catalog';
import { useLensFrom } from './lensFrom';

export const T = ({ style, children, ...p }: React.ComponentProps<typeof Text>) => {
  const { align, rtl } = useI18n();
  const fs = (StyleSheet.flatten(style) as TextStyle | undefined)?.fontSize ?? 14;
  // Explicit line height so Arabic never clips: at least 1.6 times the size in Arabic. No letterSpacing anywhere.
  return <Text {...p} style={[{ fontFamily: font.regular, color: colors.text, textAlign: align, writingDirection: rtl ? 'rtl' : 'ltr', fontSize: fs, lineHeight: Math.round(fs * (rtl ? 1.6 : 1.45)) }, style]}>{children}</Text>;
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

export function Button({ title, onPress, icon, variant = 'primary', loading, disabled, style, testID, small }: {
  title: string; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap;
  /** primary: red (one per screen). secondary / ghost: white with an ink border. dark: ink. white: white on photos. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'dark' | 'white';
  /** 44dp button with a 12 radius (.btn.sm2 in the spec). */
  small?: boolean;
  loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; testID?: string;
}) {
  const { row } = useDir();
  const outline = variant === 'secondary' || variant === 'ghost';
  const bg = variant === 'primary' ? colors.red : variant === 'dark' ? colors.ink : colors.card;
  // Disabled: beige fill with muted text (spec .btn.dis), never a faded red.
  const fg = disabled ? colors.muted : outline || variant === 'white' ? colors.ink : white;
  return (
    <PressableScale
      testID={testID} onPress={onPress} disabled={disabled || loading} to={0.97}
      style={[styles.btn, small && styles.btnSm, { backgroundColor: disabled ? colors.beige : bg, flexDirection: row },
        outline && { borderWidth: 1.5, borderColor: disabled ? colors.beige : colors.ink }, style]}
      accessibilityRole="button" accessibilityLabel={title} accessibilityState={{ disabled: !!(disabled || loading), busy: !!loading }}>
      {loading ? <ActivityIndicator color={fg} /> : (<>
        {icon && <Ionicons name={icon} size={20} color={fg} />}
        <Text numberOfLines={1} style={{ color: fg, fontFamily: font.bold, fontSize: small ? 15 : 16, lineHeight: 24 }}>{title}</Text>
      </>)}
    </PressableScale>
  );
}

/** Round 44dp icon button (.ib). `raised` = white disc with elevation 1 (on photos), `line` = hairline ring. */
export function IconButton({ name, onPress, label, raised, line, color = colors.ink, size = 24, dot, testID, style, filled }: {
  name: IconName; onPress: () => void; label: string; raised?: boolean; line?: boolean; color?: string; size?: number;
  /** Small status dot on the top end corner: red (unread) or green (online). */
  dot?: 'red' | 'green'; testID?: string; style?: StyleProp<ViewStyle>; filled?: boolean;
}) {
  const { rtl, end } = useDir();
  return (
    <PressableScale testID={testID} haptics to={0.9} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={[styles.ib, raised && [{ backgroundColor: colors.card }, e1], line && { borderWidth: 1, borderColor: colors.line }, style]}>
      <Icon name={name} size={size} color={color} flip={rtl} filled={filled} />
      {dot ? <View style={[styles.ibDot, end(10), { backgroundColor: dot === 'red' ? colors.red : colors.success }]} /> : null}
    </PressableScale>
  );
}

/** Screen header (.abar): 56dp, back on the reading-start side, centred title, optional trailing actions. */
export function AppBar({ title, onBack, right, close, start: atStart, testID }: {
  title?: string; onBack?: () => void; right?: React.ReactNode; close?: boolean;
  /** Tab roots: large title on the reading-start side, no back button. */
  start?: boolean; testID?: string;
}) {
  const { row, rtl, lang } = useDir();
  const back = lang === 'ar' ? (close ? 'إغلاق' : 'رجوع') : close ? 'Close' : 'Back';
  return (
    <View testID={testID} style={{ height: 56, flexDirection: row, alignItems: 'center', gap: 4, paddingHorizontal: 6 }}>
      {onBack ? <IconButton name={close ? 'x' : 'back'} onPress={onBack} label={back} testID="appbar-back" /> : atStart ? null : <View style={{ width: 44 }} />}
      <Text numberOfLines={1} accessibilityRole="header" style={{ flex: 1, fontFamily: font.bold, color: colors.ink, fontSize: atStart ? 22 : 17, lineHeight: atStart ? 32 : 26, textAlign: atStart ? (rtl ? 'right' : 'left') : 'center', paddingHorizontal: atStart ? 10 : 0 }}>{title}</Text>
      {right ?? (atStart ? null : <View style={{ width: 44 }} />)}
    </View>
  );
}

/** Small label (.tag): ink by default; sale = red, ok = green, gold, quiet = stage, web = white with a gold ring. */
export function Tag({ label, tone = 'ink', icon, testID }: { label: string; tone?: 'ink' | 'sale' | 'ok' | 'warn' | 'gold' | 'quiet' | 'web'; icon?: IconName; testID?: string }) {
  const { row } = useDir();
  const map = {
    ink: [colors.ink, white], sale: [colors.red, white], ok: [colors.successBg, colors.success], warn: [colors.warnBg, colors.warn],
    gold: [colors.gold, colors.ink], quiet: [colors.stage, colors.text], web: [colors.card, colors.ink],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View testID={testID} style={[styles.tag, { backgroundColor: bg, flexDirection: row }, tone === 'web' && { borderWidth: 1.2, borderColor: '#C98A1B' }]}>
      {icon ? <Icon name={icon} size={14} color={fg} /> : null}
      <Text style={{ color: fg, fontFamily: font.bold, fontSize: 11, lineHeight: 16 }}>{label}</Text>
    </View>
  );
}

/** "Beta" marker shown on both try-ons (owner rule for 2.6.0). */
export function BetaTag({ onDark }: { onDark?: boolean }) {
  const { lang } = useI18n();
  return (
    <View testID="beta-tag" style={[styles.tag, { backgroundColor: onDark ? colors.gold : colors.ink }]}>
      <Text style={{ color: onDark ? colors.ink : white, fontFamily: font.bold, fontSize: 11, lineHeight: 16 }}>{lang === 'ar' ? 'تجريبي · Beta' : 'Beta'}</Text>
    </View>
  );
}

/** Red bold link with a chevron (.btn.q). `tone="black"` for neutral links. */
export function TextLink({ title, onPress, tone = 'red', testID }: { title: string; onPress: () => void; tone?: 'black' | 'red'; testID?: string }) {
  const { row, rtl } = useDir();
  const c = tone === 'red' ? colors.red : colors.ink;
  return (
    <Pressable testID={testID} accessibilityLabel={title} onPress={onPress} hitSlop={4} accessibilityRole="button" style={{ minHeight: hit.min, flexDirection: row, alignItems: 'center', gap: 6, paddingHorizontal: 4 }}>
      <Text style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 24, color: c }}>{title}</Text>
      <View style={rtl ? { transform: [{ scaleX: -1 }] } : undefined}><Icon name="chev" size={18} color={c} /></View>
    </Pressable>
  );
}

export function Chip({ label, active, onPress, icon, onRemove, sale, testID, quiet }: {
  label: string; active?: boolean; onPress: () => void; icon?: keyof typeof Ionicons.glyphMap;
  /** Shows a close mark: the chip represents an applied filter that a tap removes. */
  onRemove?: boolean;
  /** Sale chips only: selected state is red instead of ink. */
  sale?: boolean; testID?: string;
  /** Stage-filled chip without a border (.chip.st). */
  quiet?: boolean;
}) {
  const { row } = useDir();
  const fg = active ? white : colors.ink;
  return (
    <PressableScale testID={testID} onPress={onPress} to={0.94} haptics accessibilityRole="button" accessibilityState={{ selected: !!active }} accessibilityLabel={label}
      style={[styles.chipHit, { flexDirection: row }]}>
      <View style={[styles.chip, { flexDirection: row }, quiet && { backgroundColor: colors.stage, borderColor: colors.stage }, active && { backgroundColor: sale ? colors.red : colors.ink, borderColor: sale ? colors.red : colors.ink }]}>
        {icon && <Ionicons name={icon} size={15} color={fg} />}
        <Text style={{ fontFamily: font.regular, color: fg, fontSize: 14, lineHeight: 20 }}>{label}</Text>
        {onRemove && <Ionicons name="close" size={15} color={fg} />}
      </View>
    </PressableScale>
  );
}

export function SectionHeader({ title, action, onAction, testID }: { title: string; action?: string; onAction?: () => void; testID?: string }) {
  const { row } = useDir();
  // 24 between sections, 12 between the heading and its content (.h2 + .btn.q).
  return (
    <View style={{ flexDirection: row, justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: gutter, marginTop: 24, marginBottom: 12, minHeight: hit.min }}>
      <T testID={testID} accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 20, lineHeight: 30, color: colors.ink, flexShrink: 1 }}>{title}</T>
      {action && onAction && <TextLink title={action} onPress={onAction} />}
    </View>
  );
}

/** Shimmer placeholder block (kept under its old name so every screen gets the new shimmer). */
export const Skeleton = Shimmer;

/** Placeholder with the exact footprint of ProductCard, so lists do not jump when data arrives. */
export function ProductCardSkeleton({ width }: { width?: number }) {
  return (
    <View style={[width ? { width } : { flex: 1 }, { gap: 8 }]}>
      <Shimmer style={{ aspectRatio: 4 / 3, borderRadius: radius.md }} />
      <Shimmer style={{ height: 10, width: '35%', borderRadius: 5 }} />
      <Shimmer style={{ height: 14, width: '80%', borderRadius: 6 }} />
      <Shimmer style={{ height: 16, width: '50%', borderRadius: 8 }} />
      <Shimmer style={{ height: 12, width: '70%', borderRadius: 6 }} />
    </View>
  );
}

export function ProductRowSkeleton() {
  const { row } = useDir();
  return (
    <View style={[styles.rowCard, { flexDirection: row }]}>
      <Shimmer style={{ width: 104, height: 104, borderRadius: radius.md }} />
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
  const { t, lang } = useI18n();
  useEffect(() => { if (config) logError(new Error('Shopify Storefront token is not set (EXPO_PUBLIC_SHOPIFY_TOKEN / config.ts)'), where); }, [config, where]);
  // design-c (acct 17): rings round the icon, title, one line, red retry button.
  return (
    <EmptyState testID="error-state" icon="wifi" title={config ? t('productsUnavailable') : message}
      sub={config ? undefined : lang === 'ar' ? 'سلتك ومفضلتك محفوظتان. أعد المحاولة عند عودة الاتصال' : 'Your cart and wishlist are saved. Try again when you are back online'}
      action={onRetry ? { label: t('retry'), icon: 'refresh', onPress: onRetry } : undefined}
      link={config ? { label: t('needHelpWa'), icon: 'ion:logo-whatsapp', onPress: () => { void whatsapp(t('needHelpWaMsg')); } } : undefined} />
  );
}

/** Switch in the design's colours (green when on, .tgl) with a 44pt touch area. `onDark` for dark surfaces. */
export function BrandSwitch({ onDark, style, ...p }: SwitchProps & { onDark?: boolean }) {
  return (
    <View style={[styles.switchBox, style]}>
      <Switch hitSlop={12} {...p}
        trackColor={onDark ? { false: alpha(colors.card, 0.3), true: colors.gold } : { false: colors.line2, true: colors.success }}
        thumbColor={colors.card} ios_backgroundColor={onDark ? alpha(colors.card, 0.3) : colors.line2}
        {...({ activeThumbColor: colors.card, activeTrackColor: onDark ? colors.gold : colors.success } as object)} />
    </View>
  );
}

export function Empty({ icon, text, sub, action, testID }: { icon: keyof typeof Ionicons.glyphMap; text: string; sub?: string; action?: { label: string; onPress: () => void }; testID?: string }) {
  // design-c (acct 13–15): two rings round the icon; a two-line text becomes title + line.
  const [title, ...rest] = text.split('\n');
  return <EmptyState testID={testID} icon={`ion:${icon}`} title={title} sub={sub ?? (rest.join(' ') || undefined)} action={action} />;
}

/** Price as in the spec: Outfit 600 amount, small currency after it, red only on sale, struck-through "was". */
/** Whole riyals as in the design cards (199.95 -> 200). */
export const wholeMoney = (m: { amount: string }) => String(Math.round(Number(m.amount) || 0));

export const Price = ({ p, size = 17, testID, whole }: { p: Product; size?: number; testID?: string; whole?: boolean }) => {
  const { t, lang } = useI18n();
  const { row } = useDir();
  const d = displayPrice(p, useOfferNow());
  const min = d.price, max = p.priceRange.maxVariantPrice;
  const was = d.compareAt;
  const onSale = !!was;
  const c = onSale ? colors.sale : colors.price;
  const fmt = whole ? wholeMoney : money;
  return (
    <View testID={testID} style={{ flexDirection: row, alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
      {!d.differsFromShopify && min.amount !== max.amount && <Text style={{ fontFamily: font.regular, fontSize: 13, color: colors.muted }}>{t('from')}</Text>}
      <Text style={{ fontFamily: font.bold, fontSize: size, lineHeight: Math.round(size * 1.3), color: c }}>
        {fmt(min)}<Text style={{ fontFamily: font.regular, fontSize: Math.round(size * 0.72) }}> {currencyLabel(min.currencyCode || p.priceRange.minVariantPrice.currencyCode, lang)}</Text>
      </Text>
      {onSale && <Text style={{ fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.muted, textDecorationLine: 'line-through' }}>{fmt(was!)}</Text>}
    </View>
  );
};

/** Badge for a card: percent while a sale is live, else a live 1+1 badge. Re-renders itself at offer start/end. */
const useSaleBadge = (p: Product): string | null => {
  const { lang } = useI18n();
  const now = useOfferNow();
  const pct = displayPrice(p, now).pct;
  if (pct > 0) return `-${pct}%`;
  const b = offerForProduct(p, now, {}, ['bogo']);
  return (b && (lang === 'ar' ? b.badgeAr : b.badgeEn)) || null;
};

// Wishlist heart with a little pop when toggled: a bare 24 icon in a 44pt box (spec .pc .hrt), red and filled when on.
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
      <Animated.View style={st}><Icon name="heart" size={24} color={wished ? colors.red : colors.ink} filled={wished} /></Animated.View>
    </Pressable>
  );
}

type CardProps = {
  p: Product; width?: number;
  onPress?: () => void;
  /** Stable alternative to onPress for long lists (lets the memoised card skip re-renders). */
  onOpen?: (handle: string) => void;
  /** Opens the virtual try-on for this product (shown only when a prepared try-on asset exists). */
  onTry?: (handle: string) => void;
};

/** `M · 47▫21 · 148` size pill from the product's own millimetres (custom.lens_width / bridge_width / temple_width). */
export function SizePill({ mm, fit }: { mm: [number, number, number]; fit?: boolean }) {
  const w = 2 * mm[0] + mm[1];
  const label = w < 114 ? 'S' : w <= 122 ? 'M' : 'L';
  return (
    <View style={[styles.size, fit && { backgroundColor: colors.successBg }]}>
      <Text style={{ fontFamily: font.medium, fontSize: 12, lineHeight: 18, color: fit ? colors.success : colors.ink }}>
        <Text style={{ fontFamily: font.bold }}>{label}</Text>{` · ${mm[0]}▫${mm[1]} · ${mm[2]}`}
      </Text>
    </View>
  );
}

function CardBody({ p, compact }: { p: Product; compact?: boolean }) {
  const { lang } = useI18n();
  const { row, rtl } = useDir();
  const d = displayPrice(p, useOfferNow());
  const amount = Number(d.price.amount) || 0;
  const cur = currencyLabel(d.price.currencyCode || p.priceRange.minVariantPrice.currencyCode, lang);
  const colours = (p.options.find((o) => /colou?r|اللون|لون/i.test(o.name))?.values ?? []).map(swatchOf).filter(Boolean).slice(0, 4) as string[];
  const al = rtl ? 'right' : 'left';
  // Eyeglasses: the frame price plus the one lens price rule (design 05-plp), lowest live lens package.
  const eye = productKind(p) === 'eyeglasses';
  const lensFrom = useLensFrom(eye);
  return (
    <View style={{ gap: 4 }}>
      {!!p.vendor && <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 11, lineHeight: 14, letterSpacing: 0.9, color: colors.muted, textTransform: 'uppercase', textAlign: al }}>{p.vendor}</Text>}
      <Text numberOfLines={1} style={{ fontFamily: font.bold, fontSize: 14.5, lineHeight: 22, color: colors.ink, textAlign: al }}>{p.title}</Text>
      <Price p={p} size={17} testID="product-card-price" whole />
      {eye && lensFrom != null ? (
        <Text testID="product-card-lens-from" numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 12.5, lineHeight: 18, color: colors.muted, textAlign: al }}>
          {lang === 'ar' ? 'العدسات من ' : 'Lenses from '}<Text style={{ fontFamily: font.bold, color: colors.ink }}>{Math.round(lensFrom)}</Text>{` ${cur}`}
        </Text>
      ) : null}
      {amount >= 100 && !compact ? (
        <Text numberOfLines={1} style={{ fontFamily: font.regular, fontSize: 12.5, lineHeight: 18, color: colors.muted, textAlign: al }}>
          {lang === 'ar' ? 'أو 4 دفعات × ' : 'or 4 × '}<Text style={{ fontFamily: font.bold, color: colors.ink }}>{Math.ceil(amount / 4)}</Text>{` ${cur}`}
        </Text>
      ) : null}
      {(p.mm || colours.length > 0) && !compact ? (
        <View style={{ flexDirection: row, alignItems: 'center', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
          {p.mm ? <SizePill mm={p.mm} /> : null}
          {colours.length > 0 ? <View style={{ flexDirection: row, gap: 4 }}>{colours.map((c, i) => <View key={i} style={[styles.sw, { backgroundColor: c }]} />)}</View> : null}
        </View>
      ) : null}
    </View>
  );
}

export const ProductCard = memo(function ProductCard({ p, onPress, onOpen, onTry, width }: CardProps) {
  const { t, lang } = useI18n();
  const { start, end } = useDir();
  const badge = useSaleBadge(p);
  const nav = useContext(NavigationContext);
  useTryOnIndex();
  // a card shows one colour: the button needs a listed colour among the product's own
  const tryId = p.variants.find((v) => hasTryOnColour(p.handle, v.id))?.id;
  const canTry = !!tryId;
  const tryIt = () => { haptic.tap(); if (onTry) onTry(p.handle); else (nav as unknown as { navigate: (n: string, a: object) => void } | undefined)?.navigate('TryOn', { handle: p.handle, variant: tryId }); };
  return (
    <PressableScale onPress={() => { haptic.tap(); if (onOpen) onOpen(p.handle); else onPress?.(); }}
      testID="product-card" style={[width ? { width } : { flex: 1 }, { gap: 8 }]} accessibilityRole="button" accessibilityLabel={p.title}>
      <View style={styles.cardImg}>
        {!!p.featuredImage?.url && <View style={styles.cardPhoto}><Image source={sized(p.featuredImage.url, 480)} style={styles.fill} contentFit="contain" transition={200} cachePolicy="memory-disk" recyclingKey={p.id} /></View>}
        {!p.availableForSale && (
          <View style={[styles.soldTag, start(8)]}><Tag label={t('soldOut')} tone="quiet" /></View>
        )}
        {!!badge && <View style={[{ position: 'absolute', top: 10 }, end(10)]}><Tag label={badge} tone="sale" /></View>}
        <Heart handle={p.handle} style={start(2)} />
        {canTry ? (
          <Pressable testID="product-card-try" onPress={tryIt} hitSlop={6} accessibilityRole="button" accessibilityLabel={lang === 'ar' ? 'جرّبها على وجهك' : 'Try it on your face'} style={[styles.tryBtn, end(8), e1]}>
            <Icon name="face" size={18} color={colors.ink} />
          </Pressable>
        ) : null}
      </View>
      <CardBody p={p} />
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
      testID="product-card" style={[styles.rowCard, { flexDirection: row }]} accessibilityRole="button" accessibilityLabel={p.title}>
      <View style={styles.rowImg}>
        {!!p.featuredImage?.url && <View style={styles.cardPhoto}><Image source={sized(p.featuredImage.url, 320)} style={styles.fill} contentFit="contain" transition={200} cachePolicy="memory-disk" recyclingKey={p.id} /></View>}
        {!!badge && <View style={[{ position: 'absolute', top: 6 }, start(6)]}><Tag label={badge} tone="sale" /></View>}
      </View>
      <View style={{ flex: 1, gap: 3, justifyContent: 'center' }}>
        <CardBody p={p} compact />
        <View style={{ flexDirection: row, alignItems: 'center', gap: 5 }}>
          <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: p.availableForSale ? colors.success : colors.muted }} />
          <T style={{ fontSize: 12, color: colors.muted }}>{p.availableForSale ? t('inStock') : t('soldOut')}</T>
        </View>
      </View>
      <Heart handle={p.handle} style={[{ top: 4 }, end(4)]} />
    </PressableScale>
  );
});

/** Ink promo card (no gradient: the design uses flat ink or photos). */
export function Hero({ title, sub, onPress, icon }: { title: string; sub: string; onPress: () => void; icon: keyof typeof Ionicons.glyphMap }) {
  const { row } = useDir();
  return (
    <PressableScale onPress={onPress} to={0.98} haptics accessibilityRole="button" accessibilityLabel={title} style={{ marginHorizontal: gutter, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.ink, padding: 20, flexDirection: row, alignItems: 'center', gap: 14 }}>
      <View style={{ flex: 1 }}>
        <T style={{ color: white, fontFamily: font.bold, fontSize: 20 }}>{title}</T>
        <T style={{ color: alpha(colors.card, 0.86), fontSize: 14, marginTop: 4 }}>{sub}</T>
      </View>
      <View style={styles.heroIcon}><Ionicons name={icon} size={28} color={white} /></View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  btn: { height: hit.primary, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 20 },
  btnSm: { height: 44, borderRadius: 12, paddingHorizontal: 16 },
  ib: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  ibDot: { position: 'absolute', top: 10, width: 9, height: 9, borderRadius: 5, borderWidth: 1.5, borderColor: colors.card },
  tag: { height: 22, paddingHorizontal: 8, borderRadius: 6, alignItems: 'center', justifyContent: 'center', gap: 4, alignSelf: 'flex-start' },
  switchBox: { minWidth: 52, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  // 36dp pill inside a 44dp touch box.
  chipHit: { minHeight: hit.min, alignItems: 'center', justifyContent: 'center' },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line2, alignItems: 'center', justifyContent: 'center', gap: 6 },
  cardImg: { aspectRatio: 4 / 3, backgroundColor: colors.stage, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  cardPhoto: { width: '96%', height: '90%', mixBlendMode: 'multiply' },
  fill: { width: '100%', height: '100%' },
  tryBtn: { position: 'absolute', bottom: 8, width: 36, height: 36, borderRadius: 18, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  size: { height: 26, paddingHorizontal: 9, borderRadius: radius.pill, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center' },
  sw: { width: 18, height: 18, borderRadius: 9, borderWidth: 1, borderColor: 'rgba(0,0,0,0.14)' },
  rowCard: { backgroundColor: colors.card, borderRadius: radius.md, padding: 10, gap: 12, marginHorizontal: gutter, borderWidth: 1, borderColor: colors.line },
  rowImg: { width: 104, height: 104, borderRadius: radius.md, backgroundColor: colors.stage, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  heart: { position: 'absolute', top: 2, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  soldTag: { position: 'absolute', bottom: 8 },
  heroIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: alpha(colors.card, 0.14), alignItems: 'center', justifyContent: 'center' },
  emptyIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center' },
});
