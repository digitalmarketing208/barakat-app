import React, { useEffect, useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import * as N from 'expo-notifications';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../../theme';
import { useI18n } from '../../i18n';
import { useWishlist } from '../../store';
import { fetchCards } from '../../product/api';
import type { Product } from '../../shopify';
import { useDir } from '../../discovery/dir';
import { isWatching, watchProduct } from './watch';
import { useW } from './strings';

/**
 * "نبّهني إذا توفّرت" for a sold-out product. Renders nothing while the product is available.
 * Pass `product` when the page already has it; otherwise the card is fetched (cached) by handle.
 */
export function NotifyButton({ handle, product }: { handle: string; product?: Product | null }) {
  const w = useW();
  const { lang } = useI18n();
  const { row } = useDir();
  const { isWished, toggleWish } = useWishlist();
  const [fetched, setP] = useState<Product | null>(null);
  const p = product ?? fetched;
  const [on, setOn] = useState(isWatching(handle));
  useEffect(() => {
    if (product) return;
    let alive = true;
    fetchCards([handle], lang === 'ar' ? 'AR' : 'EN').then((r) => { if (alive) setP(r[0] ?? null); }).catch(() => {});
    return () => { alive = false; };
  }, [handle, product, lang]);
  if (!p || p.availableForSale) return null;

  const press = async () => {
    if (on) { await watchProduct(p, false); setOn(false); return; }
    if (!isWished(handle)) toggleWish(handle);
    await watchProduct(p, true);
    setOn(true);
    if (Platform.OS !== 'web') {
      // Asked in context, right after the shopper tapped. A refusal still leaves the in-app badge.
      try { const cur = await N.getPermissionsAsync(); if (!cur.granted && cur.canAskAgain !== false) await N.requestPermissionsAsync(); } catch { /* ignore */ }
    }
  };
  return (
    <View style={{ gap: 4, alignSelf: 'stretch' }}>
      <Pressable testID="pdp-notify" onPress={press} accessibilityRole="button" accessibilityState={{ selected: on }}
        accessibilityLabel={on ? w('notifyOff') : w('notify')}
        style={{ flexDirection: row, alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 52, paddingHorizontal: 14, alignSelf: 'stretch', borderRadius: radius.pill, backgroundColor: on ? colors.surfaceAlt : colors.red }}>
        <Ionicons name={on ? 'notifications' : 'notifications-outline'} size={18} color={on ? colors.text : colors.onBrand} />
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{ flexShrink: 1, fontFamily: font.bold, fontSize: 15, color: on ? colors.text : colors.onBrand }}>{on ? w('notifyOff') : w('notify')}</Text>
      </Pressable>
      <Text numberOfLines={2} style={{ fontFamily: font.regular, fontSize: 12, color: colors.muted, textAlign: 'center' }}>{on ? w('notifyOn') : w('notifyHint')}</Text>
    </View>
  );
}
