import { ASSISTANT } from './config';
import React, { useEffect } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Image } from 'expo-image';
import { colors, font, gutter } from './theme';
import { useI18n } from './i18n';
import { useStore } from './store';
import type { RootParams } from './types';
import { useDir } from './discovery/dir';
import { white } from './discovery/tint';
import { FocusedStatusBar, IconButton } from './ui';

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
      <Text style={{ color: white, fontSize: 10.5, lineHeight: 13, fontFamily: font.bold }}>{count > 99 ? '99+' : count}</Text>
    </Animated.View>
  );
}

export function TopBar({ children, compact, scrolled, assistant, cart: showCart }: {
  /** Home: Barakat assistant icon with a green dot (flag ASSISTANT). */
  assistant?: boolean;
  children?: React.ReactNode;
  /** Kept for old callers; the bar is always the 56dp design header. */
  compact?: boolean;
  /** Hairline under the header once the content has scrolled. Default: none (the design header sits on the canvas). */
  scrolled?: boolean;
  /** Screens outside the tab bar show the cart here; on tab roots the cart lives in the tab bar. */
  cart?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { t, lang } = useI18n();
  const { row } = useDir();
  const { cart, wishlist } = useStore();
  const count = cart?.totalQuantity ?? 0;
  const narrow = useWindowDimensions().width < 360;
  void compact;
  return (
    <View style={{ backgroundColor: colors.bg, paddingTop: insets.top, paddingBottom: children ? 10 : 0, borderBottomWidth: scrolled ? 1 : 0, borderBottomColor: colors.line }}>
      <FocusedStatusBar style="dark" />
      <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', height: 56, paddingStart: 0, paddingHorizontal: 6 }}>
        <View style={{ flexShrink: 1, minWidth: 0, paddingHorizontal: 10 }}>
          <Image testID="header-logo" source={require('../assets/brand/logo-lockup-color.png')} style={{ width: narrow ? 140 : 164, maxWidth: '100%', height: 20 }} contentFit="contain" accessibilityLabel={t('a11yLogo')} />
        </View>
        <View style={{ flexDirection: row, flexShrink: 0 }}>
          {assistant && ASSISTANT ? <IconButton testID="header-assistant" name="bot" dot="green" label={lang === 'ar' ? 'مساعد البركات' : 'Barakat assistant'} onPress={() => nav.navigate('Assistant')} /> : null}
          <IconButton testID="header-wishlist" name="heart" dot={wishlist.length > 0 ? 'red' : undefined} label={t('wishlist')} onPress={() => nav.navigate('Wishlist')} />
          {showCart ? (
            <View>
              <IconButton testID="header-cart" name="bag" label={t('cart')} onPress={() => nav.navigate('Cart')} />
              <Badge count={count} />
            </View>
          ) : null}
        </View>
      </View>
      {children ? <View style={{ paddingHorizontal: gutter }}>{children}</View> : null}
    </View>
  );
}

const s = StyleSheet.create({
  badge: { position: 'absolute', top: 3, minWidth: 16, height: 16, borderRadius: 9, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, borderWidth: 1.5, borderColor: colors.card },
});
