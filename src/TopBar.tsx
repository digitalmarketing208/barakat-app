import { ASSISTANT } from './config';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Image } from 'expo-image';
import { colors, font, gutter, hit } from './theme';
import { useI18n } from './i18n';
import { useStore } from './store';
import type { RootParams } from './types';
import { PressableScale } from './discovery/motion';
import { useDir } from './discovery/dir';
import { white } from './discovery/tint';
import { FocusedStatusBar } from './ui';

// Cart badge that pops whenever the count changes, so adding to cart is felt everywhere.
function Badge({ count }: { count: number }) {
  const { end } = useDir();
  const v = useSharedValue(1);
  useEffect(() => {
    if (count > 0) v.set(withSequence(withTiming(1.35, { duration: 120 }), withSpring(1, { damping: 8, stiffness: 300 })));
  }, [count, v]);
  const st = useAnimatedStyle(() => ({ transform: [{ scale: v.value }] }));
  if (count <= 0) return null;
  return (
    <Animated.View testID="header-cart-badge" style={[s.badge, end(2), st]}>
      <Text style={{ color: white, fontSize: 11, lineHeight: 16, fontFamily: font.bold }}>{count > 99 ? '99+' : count}</Text>
    </Animated.View>
  );
}

export function TopBar({ children, compact, scrolled, assistant }: {
  /** Home: Barakat assistant icon with a green dot (2.5.0, flag ASSISTANT). */
  assistant?: boolean;
  children?: React.ReactNode;
  /** Hide the tagline for a shorter bar (kept for old callers; the white header has no tagline). */
  compact?: boolean;
  /** Hairline under the header: pass false until the content has scrolled. Default shows it. */
  scrolled?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { t, lang } = useI18n();
  const { row, end } = useDir();
  const { cart, wishlist } = useStore();
  const count = cart?.totalQuantity ?? 0;
  // Minimum lockup width 150dp; on 320dp phones it shrinks to the minimum so both buttons stay on screen.
  const narrow = useWindowDimensions().width < 360;
  const logoW = narrow ? 150 : 190;
  return (
    <View style={{ backgroundColor: colors.card, paddingTop: insets.top + 8, paddingBottom: compact ? 8 : 12, paddingHorizontal: narrow ? 12 : gutter, borderBottomWidth: scrolled === false ? 0 : 1, borderBottomColor: colors.line }}>
      {/* White header: dark status-bar icons while this screen is focused. */}
      <FocusedStatusBar style="dark" />
      <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: hit.min }}>
        <View style={{ flexShrink: 1, minWidth: 0 }}>
          <Image testID="header-logo" source={require('../assets/brand/logo-lockup-color.png')} style={{ width: logoW, maxWidth: '100%', height: 24 }} contentFit="contain" accessibilityLabel={t('a11yLogo')} />
        </View>
        <View style={{ flexDirection: row, gap: 0, flexShrink: 0 }}>
          {assistant && ASSISTANT && (
            <PressableScale testID="header-assistant" haptics to={0.9} onPress={() => nav.navigate('Assistant')} style={s.icon} accessibilityRole="button" accessibilityLabel={lang === 'ar' ? 'مساعد البركات' : 'Barakat assistant'}>
              <Ionicons name="chatbubble-ellipses-outline" size={24} color={colors.black} />
              <View style={[s.dot, end(8), { backgroundColor: colors.success }]} />
            </PressableScale>
          )}
          <PressableScale testID="header-wishlist" haptics to={0.9} onPress={() => nav.navigate('Wishlist')} style={s.icon} accessibilityRole="button" accessibilityLabel={t('wishlist')}>
            <Ionicons name="heart-outline" size={24} color={colors.black} />
            {wishlist.length > 0 && <View style={[s.dot, end(8)]} />}
          </PressableScale>
          <PressableScale testID="header-cart" haptics to={0.9} onPress={() => nav.navigate('Cart')} style={s.icon} accessibilityRole="button" accessibilityLabel={t('cart')}>
            <Ionicons name="bag-outline" size={24} color={colors.black} />
            <Badge count={count} />
          </PressableScale>
        </View>
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  dot: { position: 'absolute', top: 8, width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red },
});
