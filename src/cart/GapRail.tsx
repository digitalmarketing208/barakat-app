// Free-delivery gap helper (F6). `GapLine` is placed by WP-D in the product sticky area.
import React from 'react';
import { View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { useStore } from '../store';
import { CONTACT } from '../config';
import { T } from '../ui';
import { gapAmount } from './gap';
import { useCS } from './strings';

export { gapAmount, sortForGap } from './gap';

/** Slim "N SAR to go" line with a thin progress rail. Renders nothing when the cart is empty or already over the threshold. */
export function GapLine() {
  const { row } = useI18n();
  const cs = useCS();
  const { cart } = useStore();
  const goal = CONTACT.freeDeliveryOver;
  const subtotal = cart ? Number(cart.cost.subtotalAmount.amount) : 0;
  const gap = gapAmount(subtotal, goal);
  if (!cart || cart.totalQuantity <= 0 || gap <= 0) return null;
  const pct = Math.max(4, Math.min(100, (subtotal / goal) * 100));
  return (
    <View testID="gap-line" accessible accessibilityRole="progressbar" accessibilityLabel={cs('gapLine', { n: gap })}
      accessibilityValue={{ min: 0, max: goal, now: Math.min(goal, Math.round(subtotal)) }} style={{ gap: 6, paddingVertical: 4 }}>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 6 }}>
        <Ionicons name="cube-outline" size={16} color={colors.text} />
        <T style={{ flex: 1, fontFamily: font.bold, fontSize: 12 }}>{cs('gapLine', { n: gap })}</T>
      </View>
      <View style={{ height: 4, borderRadius: radius.pill, backgroundColor: colors.line, overflow: 'hidden', flexDirection: row }}>
        <View style={{ width: `${pct}%`, height: '100%', borderRadius: radius.pill, backgroundColor: colors.red }} />
      </View>
    </View>
  );
}
