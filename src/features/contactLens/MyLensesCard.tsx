import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { colors, font, radius } from '../../theme';
import { useI18n } from '../../i18n';
import { useStore } from '../../store';
import { Button, T } from '../../ui';
import { fetchProduct, money, sized } from '../../shopify';
import type { RootParams } from '../../types';
import { buildLines } from './logic';
import { useSavedLenses } from './store';
import { useCLS } from './strings';

/**
 * One-tap reorder of the lenses this shopper configured last. Renders nothing without saved lenses.
 * `handle` limits it to that product (product page); without it the newest saved lenses show (Home).
 */
export function MyLensesCard({ handle }: { handle?: string }) {
  const nav = useNavigation<NativeStackNavigationProp<RootParams>>();
  const { lang, row, t } = useI18n();
  const s = useCLS();
  const { addLines } = useStore();
  const saved = useSavedLenses();
  const item = handle ? saved.find((x) => x.handle === handle) : saved[0];
  const [soldKey, setSoldKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [doneKey, setDoneKey] = useState('');
  const key = item ? `${item.handle}|${item.savedAt}` : '';
  const sold = soldKey === key, done = doneKey === key;

  useEffect(() => {
    if (!item) return;
    let alive = true;
    fetchProduct(item.handle, lang === 'ar' ? 'AR' : 'EN').then((p) => {
      if (!alive || !p) return;
      const ids = [item.cfg.right?.variantId, item.cfg.left?.variantId].filter((x): x is string => !!x);
      if (ids.some((id) => p.variants.find((v) => v.id === id)?.availableForSale === false)) setSoldKey(key);
    }).catch(() => {});
    return () => { alive = false; };
  }, [key, lang]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!item) return null;

  const { right, left } = item.cfg;
  const summary = right && left ? s('summary', { r: right.power, l: left.power }) : s('summaryOne', { e: s(right ? 'r' : 'l'), p: (right ?? left)!.power });
  const total = (right ? right.price * item.cfg.boxesR : 0) + (left ? left.price * item.cfg.boxesL : 0);
  const add = async () => {
    if (busy) return;
    setBusy(true);
    try { await addLines(buildLines(item.cfg, item.supplyDays)); setDoneKey(key); } catch { /* the cart shows its own error */ } finally { setBusy(false); }
  };
  return (
    <View testID="my-lenses-card" style={[st.card, { flexDirection: row }]}>
      {item.image ? <Image source={sized(item.image, 160)} style={st.img} contentFit="contain" accessibilityIgnoresInvertColors /> : <View style={st.img} />}
      <View style={{ flex: 1, gap: 4 }}>
        <T style={{ color: colors.muted, fontSize: 12 }}>{handle ? s('myLenses') : s('reorder')}</T>
        <T numberOfLines={2} style={{ fontFamily: font.bold, fontSize: 14 }}>{item.title}</T>
        <T style={{ fontSize: 12, color: colors.muted }}>{summary}</T>
        {total > 0 && <T style={{ fontFamily: font.black, fontSize: 14 }}>{money({ amount: String(total) })} {t('sar')}</T>}
        {sold ? (
          <>
            <T style={{ fontSize: 12, color: colors.warn, fontFamily: font.bold }}>{s('soldCard')}</T>
            <View testID="my-lenses-view"><Button title={s('view')} variant="ghost" onPress={() => nav.navigate('Product', { handle: item.handle })} /></View>
          </>
        ) : (
          <View testID="my-lenses-add"><Button title={done ? s('added') : s('addCard')} icon={done ? 'checkmark' : 'bag-add-outline'} onPress={add} loading={busy} /></View>
        )}
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { gap: 12, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'flex-start' },
  img: { width: 72, height: 72, borderRadius: radius.sm, backgroundColor: colors.surfaceAlt },
});
