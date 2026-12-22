// Persistent "send us your prescription" card shown inside a cart group (replaces the old add-time alert).
import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { colors, font, hit, radius } from '../theme';
import { useI18n } from '../i18n';
import { storeKey } from '../config';
import { whatsapp } from '../links';
import { T } from '../ui';
import { useCS } from './strings';

const KEY = () => storeKey('rxSent.v1');

/** Group keys whose prescription the shopper already sent (kept on the device, per store). */
export function useRxSent(): [Set<string>, (key: string) => void] {
  const [sent, setSent] = useState<Set<string>>(new Set());
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(KEY()).then((v) => { if (alive && v) { try { setSent(new Set(JSON.parse(v) as string[])); } catch { /* corrupt entry */ } } }).catch(() => {});
    return () => { alive = false; };
  }, []);
  const mark = useCallback((key: string) => {
    setSent((cur) => {
      const n = new Set(cur).add(key);
      AsyncStorage.setItem(KEY(), JSON.stringify([...n].slice(-40))).catch(() => {});
      return n;
    });
  }, []);
  return [sent, mark];
}

export function RxReminderCard({ onDone }: { onDone: () => void }) {
  const { row } = useI18n();
  const cs = useCS();
  return (
    <View testID="cart-rx-reminder" style={{ gap: 10, backgroundColor: colors.redSoft, borderRadius: radius.sm, padding: 12 }}>
      <View style={{ flexDirection: row, gap: 10, alignItems: 'flex-start' }}>
        <Ionicons name="document-text-outline" size={22} color={colors.red} />
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: font.bold, fontSize: 14 }}>{cs('rxTitle')}</T>
          <T style={{ color: colors.muted, fontSize: 12 }}>{cs('rxBody')}</T>
        </View>
      </View>
      <Pressable testID="cart-rx-send" accessibilityRole="button" accessibilityLabel={cs('rxSend')} onPress={() => { onDone(); void whatsapp(cs('rxMsg')).catch(() => {}); }}
        style={{ minHeight: hit.min, borderRadius: radius.pill, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center', flexDirection: row, gap: 8, paddingHorizontal: 16 }}>
        <Ionicons name="logo-whatsapp" size={18} color={colors.onBrand} />
        <T style={{ color: colors.onBrand, fontFamily: font.bold, fontSize: 14 }}>{cs('rxSend')}</T>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={cs('rxSent')} onPress={onDone} style={{ minHeight: hit.min, justifyContent: 'center', alignItems: 'center' }}>
        <T style={{ color: colors.muted, fontSize: 12, textDecorationLine: 'underline' }}>{cs('rxSent')}</T>
      </Pressable>
    </View>
  );
}
