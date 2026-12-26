import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Ionicons from '../kit/Ion';
import Animated, { FadeIn, FadeOut, SlideInDown, ZoomIn, interpolateColor, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { colors, font, radius, shadow } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import { money } from '../shopify';
import { AnimatedNumber, Bouncy } from './motion';
import { useS } from './strings';

/**
 * Sticky add-to-cart bar. The total is live (frame + chosen lens) and counts to its new value; after a
 * successful add the button turns green and becomes a shortcut to the cart for a moment.
 */
export function StickyBar({ framePrice, lensPrice, extraPrice = 0, extraLabel, canBuy, busy, added, error, onAdd, onViewCart, onWhatsApp, onAlternative, notify, label, top, bottomInset, onHeight, was, sub }: {
  framePrice: number; lensPrice: number;
  /** Ticked add-ons ("complete your order"), added together with the product. */
  extraPrice?: number; extraLabel?: string;
  canBuy: boolean; busy: boolean; added: boolean; error: boolean;
  onAdd: () => void; onViewCart: () => void; onWhatsApp: () => void; bottomInset: number; onHeight?: (h: number) => void;
  /** Sold out: the notify button (WP-C) takes the place of the add button, with WhatsApp "ask for an alternative" beside it. */
  notify?: React.ReactNode; onAlternative?: () => void;
  /** Replaces the add label while the lens choice is incomplete (the button stays tappable and shows the inline message). */
  label?: string;
  /** Slim line above the bar (free-delivery gap). */
  top?: React.ReactNode;
  /** Struck compare-at price beside the total (design 06). */
  was?: string | null;
  /** Caption under the total when nothing else is chosen yet (e.g. «الإطار · العدسات من 249»). */
  sub?: string;
}) {
  const { t, row } = useI18n();
  const s = useS();
  const ok = useSharedValue(0);
  useEffect(() => { ok.value = withTiming(added ? 1 : 0, { duration: 220 }); }, [added, ok]);
  const btn = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(ok.value, [0, 1], [colors.red, colors.success]) }));
  const total = framePrice + lensPrice + extraPrice;
  const withLens = lensPrice > 0;
  const withExtra = extraPrice > 0;
  const fmt = (n: number) => money({ amount: String(n) });
  return (
    <Animated.View entering={SlideInDown.duration(320)} onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)}
      style={[b.bar, shadow, { paddingBottom: bottomInset + 12 }]}>
      {top}
      {error && <Animated.View entering={FadeIn} exiting={FadeOut}><T style={{ color: colors.red, textAlign: 'center', marginBottom: 8, fontSize: 13 }}>{s('addFailed')}</T></Animated.View>}
      <View style={{ flexDirection: row, alignItems: 'center', gap: 10 }}>
        {/* Sold out: no total to pay, so the notify button gets the full width. */}
        {(canBuy || !notify) && <View style={{ flex: 1, minWidth: 86 }}>
          {(withExtra || withLens) && <T numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={{ color: colors.muted, fontSize: 12 }}>{withExtra && extraLabel ? extraLabel : `${s('frame')} + ${s('lens')}`}</T>}
          <View style={{ flexDirection: row, alignItems: 'baseline', gap: 6 }}>
            <View testID="pdp-total"><AnimatedNumber value={total} style={b.total} /></View>
            <Text style={{ fontFamily: font.regular, fontSize: 13, color: colors.ink }}>{t('sar')}</Text>
            {!!was && !withLens && !withExtra && <Text style={{ fontFamily: font.regular, fontSize: 13, color: colors.muted, textDecorationLine: 'line-through' }}>{was}</Text>}
          </View>
          {!!sub && !withLens && !withExtra && <T numberOfLines={1} style={{ color: colors.muted, fontSize: 12 }}>{sub}</T>}
          {withLens && (
            <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)}>
              <T numberOfLines={1} style={{ color: colors.muted, fontSize: 12 }}>{fmt(framePrice)} + {fmt(lensPrice)}{withExtra ? ` + ${fmt(extraPrice)}` : ''}</T>
            </Animated.View>
          )}
        </View>}
        {canBuy ? (
        <Bouncy testID="pdp-add" onPress={added ? onViewCart : onAdd} disabled={busy} accessibilityRole="button"
          accessibilityLabel={added ? s('viewCart') : label ?? t('addToCart')} accessibilityState={{ disabled: busy, busy }}
          style={[b.btn, { flexDirection: row }, btn]}>
          {busy ? <ActivityIndicator color={colors.card} /> : added ? (
            <Animated.View key="ok" entering={ZoomIn.springify().damping(12)} style={{ flexDirection: row, alignItems: 'center', gap: 8, flexShrink: 1, maxWidth: '100%' }}>
              <Ionicons name="checkmark-circle" size={20} color={colors.card} />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={b.label}>{s('addedView')}</Text>
            </Animated.View>
          ) : (
            <Animated.View key="add" entering={FadeIn.duration(160)} style={{ flexDirection: row, alignItems: 'center', gap: 8, flexShrink: 1, maxWidth: '100%' }}>
              <Ionicons name="bag-add-outline" size={20} color={colors.card} />
              <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} style={b.label}>{label ?? t('addToCart')}</Text>
            </Animated.View>
          )}
        </Bouncy>
        ) : (
          <View style={{ flex: 1, flexDirection: row, alignItems: 'center', gap: 8 }}>
            {/* Notify takes all the free width (full button); "ask for an alternative" is the round WhatsApp button, as when in stock. */}
            <View testID="pdp-notify" style={{ flex: 1, minWidth: 0 }}>{notify}</View>
            <Bouncy onPress={onAlternative ?? onWhatsApp} style={b.wa} accessibilityRole="button" accessibilityLabel={s('askAlt')}>
              <Ionicons name="logo-whatsapp" size={22} color={colors.ink} />
            </Bouncy>
          </View>
        )}
      </View>
    </Animated.View>
  );
}

const b = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 20, backgroundColor: colors.card, paddingTop: 12, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: colors.line },
  total: { fontFamily: font.bold, fontSize: 22, lineHeight: 28, color: colors.ink },
  btn: { width: '50%', height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
  label: { color: colors.card, fontFamily: font.bold, fontSize: 16, flexShrink: 1 },
  wa: { width: 52, height: 52, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1.5, borderColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
});
