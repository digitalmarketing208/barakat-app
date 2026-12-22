// What the cart shows when the checkout browser closes (7.2): a help card when the cart is still there,
// a thank-you state when Shopify no longer has it. UI only; the URL, customer attach and note saving live in CartScreen.
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, hit, radius } from '../theme';
import { useI18n } from '../i18n';
import { whatsapp } from '../links';
import { Button, T } from '../ui';
import { ensurePermission, hasPermission } from '../account/reminders';
import { useCS } from './strings';

export type CheckoutReturnState = 'none' | 'help' | 'thanks';

/** Decides the state after the browser closed. `fresh` = result of cartGet; `failed` = the request itself failed. */
export function returnState(fresh: { totalQuantity: number } | null, failed: boolean): CheckoutReturnState {
  if (failed) return 'none'; // no answer: say nothing rather than guess
  if (!fresh || fresh.totalQuantity <= 0) return 'thanks';
  return 'help';
}

export function CheckoutHelpCard({ onRetry, onDismiss, busy }: { onRetry: () => void; onDismiss: () => void; busy?: boolean }) {
  const { row } = useI18n();
  const cs = useCS();
  return (
    <View testID="cart-return-help" accessibilityLiveRegion="polite" style={{ gap: 10, backgroundColor: colors.card, borderRadius: radius.md, padding: 14, borderWidth: 1, borderColor: colors.line }}>
      <View style={{ flexDirection: row, alignItems: 'flex-start', gap: 10 }}>
        <Ionicons name="chatbubble-ellipses-outline" size={22} color={colors.red} />
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: font.black, fontSize: 16 }}>{cs('helpTitle')}</T>
          <T style={{ color: colors.muted, fontSize: 13 }}>{cs('helpBody')}</T>
        </View>
        <Pressable onPress={onDismiss} accessibilityRole="button" accessibilityLabel={cs('helpDismiss')} style={{ width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center', marginTop: -10, marginHorizontal: -10 }}>
          <Ionicons name="close" size={20} color={colors.muted} />
        </Pressable>
      </View>
      <Button title={cs('helpWa')} icon="logo-whatsapp" variant="dark" onPress={() => { void whatsapp(cs('helpWaMsg')).catch(() => {}); }} />
      <Button title={cs('helpRetry')} variant="ghost" loading={busy} onPress={onRetry} />
    </View>
  );
}

export function CheckoutThanks({ onTrack, onDone, showPoints }: { onTrack: () => void; onDone: () => void; showPoints: boolean }) {
  const { row } = useI18n();
  const cs = useCS();
  const [notify, setNotify] = useState<'idle' | 'on'>('idle');
  React.useEffect(() => { let alive = true; void hasPermission().then((ok) => { if (alive && ok) setNotify('on'); }); return () => { alive = false; }; }, []);
  const ask = async () => { if (await ensurePermission()) setNotify('on'); };
  return (
    <View testID="cart-return-thanks" accessibilityLiveRegion="polite" style={{ alignItems: 'center', gap: 12, padding: 20 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="checkmark-circle" size={44} color={colors.success} />
      </View>
      <T style={{ fontFamily: font.black, fontSize: 22, textAlign: 'center' }} accessibilityRole="header">{cs('thanksTitle')}</T>
      <T style={{ color: colors.muted, textAlign: 'center' }}>{cs('thanksBody')}</T>
      {showPoints ? (
        <View style={{ flexDirection: row, alignItems: 'center', gap: 8, backgroundColor: colors.surfaceAlt, borderRadius: radius.pill, paddingHorizontal: 14, minHeight: 36 }}>
          <Ionicons name="gift-outline" size={16} color={colors.text} />
          <T style={{ fontSize: 12, fontFamily: font.bold }}>{cs('thanksPoints')}</T>
        </View>
      ) : null}
      <View style={{ alignSelf: 'stretch', gap: 10 }}>
        <Button title={cs('thanksTrack')} icon="cube-outline" onPress={onTrack} />
        {notify === 'on' ? (
          <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: hit.min }}>
            <Ionicons name="notifications" size={16} color={colors.success} />
            <T style={{ color: colors.success, fontSize: 13 }}>{cs('thanksNotifyOn')}</T>
          </View>
        ) : (
          <Button title={cs('thanksNotify')} icon="notifications-outline" variant="ghost" onPress={() => { void ask(); }} />
        )}
        <Pressable onPress={onDone} accessibilityRole="button" accessibilityLabel={cs('thanksDone')} style={{ minHeight: hit.min, alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ fontFamily: font.bold, fontSize: 14 }}>{cs('thanksDone')}</T>
        </Pressable>
      </View>
    </View>
  );
}
