import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, hit, radius } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import { Sheet } from '../discovery/Sheet';
import { useDir } from '../discovery/dir';
import { activeCountry, activeStore } from '../config';
import { currencyLabel } from '../country/money';
import { PAYMENTS, PaymentsConfig, bnplFor, perPart } from './payments';
import { useK } from './strings';

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

/** "Split in 4" line. Renders nothing unless a configured provider covers `amount`. Never promises approval. */
export function PayLater({ amount, config }: { amount: number; /** Test override; defaults to the active store config. */ config?: PaymentsConfig }) {
  const { lang } = useI18n();
  const { row, fwd } = useDir();
  const k = useK();
  const [open, setOpen] = useState(false);
  const p = bnplFor(config ?? PAYMENTS[activeCountry()], amount);
  if (!p) return null;
  const cur = currencyLabel(activeStore().currency, lang);
  const line = k('payLater', { amt: fmt(perPart(amount, p.parts)), cur });
  const name = p.provider === 'tabby' ? 'tabby' : 'tamara';
  return (
    <>
      <Pressable testID="pay-later" onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={line}
        style={{ minHeight: hit.min, flexDirection: row, alignItems: 'center', gap: 8 }}>
        <Ionicons name="card-outline" size={18} color={colors.text} />
        <T style={{ flex: 1, fontSize: 13 }}>{line}</T>
        <T style={{ fontFamily: font.bold, fontSize: 12 }}>{name}</T>
        <Ionicons name={fwd} size={16} color={colors.muted} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={k('payLaterTitle')}>
        <View style={{ gap: 12, paddingBottom: 8 }}>
          <T style={{ fontSize: 14 }}>{k('payLaterBody')}</T>
          <View style={{ borderRadius: radius.md, backgroundColor: colors.surfaceAlt, padding: 12 }}>
            <T style={{ fontFamily: font.bold, fontSize: 14 }}>{line}</T>
            <T style={{ color: colors.muted, fontSize: 12 }}>{k('payLaterVia', { p: name })}</T>
          </View>
        </View>
      </Sheet>
    </>
  );
}
