// design-a shared pieces (uiux v1.0 app screens 06, 11, 14, 22, 23): instalment line with provider chips,
// payment text chips, summary rows, section title. Built on the 2.6.0 tokens; nothing here changes data or logic.
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, font, radius } from '../../theme';
import { useI18n } from '../../i18n';
import { T } from '../../ui';
import { Sheet } from '../../discovery/Sheet';
import { useDir } from '../../discovery/dir';
import { activeCountry, activeStore } from '../../config';
import { currencyLabel } from '../../country/money';
import { PAYMENTS, PayMethod, bnplFor, perPart } from '../../kit/payments';
import { useK } from '../../kit/strings';

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));

/** Provider name as the design's small text chip (tabby mint, tamara peach). */
export function ProviderChip({ p }: { p: 'tabby' | 'tamara' }) {
  return (
    <View style={[k.chip, { backgroundColor: p === 'tabby' ? colors.tabby : colors.tamara, borderColor: 'transparent' }]}>
      <Text style={k.chipTxt}>{p}</Text>
    </View>
  );
}

/** «أو 4 دفعات بدون فوائد × 149.80 ر.س» + tabby / tamara chips. Nothing when no provider covers the amount. */
export function InstalmentLine({ amount, chips = true, short, testID = 'pay-later' }: { amount: number; chips?: boolean; short?: boolean; testID?: string }) {
  const { lang } = useI18n();
  const { row } = useDir();
  const kk = useK();
  const [open, setOpen] = useState(false);
  const cfg = PAYMENTS[activeCountry()];
  const p = bnplFor(cfg, amount);
  if (!p) return null;
  const cur = currencyLabel(activeStore().currency, lang);
  const per = fmt(perPart(amount, p.parts));
  const providers = cfg.bnpl.filter((b) => amount >= b.min && amount <= b.max).map((b) => b.provider);
  const lead = lang === 'ar' ? (short ? 'أو 4 دفعات × ' : 'أو 4 دفعات بدون فوائد × ') : (short ? 'or 4 × ' : 'or 4 interest-free payments of ');
  return (
    <>
      <Pressable testID={testID} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={kk('payLater', { amt: per, cur })}
        style={{ flexDirection: row, alignItems: 'center', gap: 8, flexWrap: 'wrap', minHeight: 28 }}>
        {lang === 'ar'
          ? <Text style={k.line}>{lead}<Text style={{ fontFamily: font.bold, color: colors.ink }}>{per}</Text>{` ${cur}`}</Text>
          : <Text style={k.line}>{lead}<Text style={{ fontFamily: font.bold, color: colors.ink }}>{`${cur} ${per}`}</Text></Text>}
        {chips && providers.map((x) => <ProviderChip key={x} p={x} />)}
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={kk('payLaterTitle')}>
        <View style={{ gap: 12, paddingBottom: 8 }}>
          <T style={{ fontSize: 14 }}>{kk('payLaterBody')}</T>
          <View style={{ borderRadius: radius.md, backgroundColor: colors.stage, padding: 12 }}>
            <T style={{ fontFamily: font.bold, fontSize: 14 }}>{kk('payLater', { amt: per, cur })}</T>
            <T style={{ color: colors.muted, fontSize: 12 }}>{kk('payLaterVia', { p: providers.join(' / ') })}</T>
          </View>
        </View>
      </Sheet>
    </>
  );
}

const LABEL: Record<PayMethod, string> = { mada: 'mada', visa: 'Visa', mastercard: 'Mastercard', applepay: 'Apple Pay', tabby: 'tabby', tamara: 'tamara', stcpay: 'stc pay', cod: 'COD' };

/** Payment marks as the design's bordered text chips, Mada first (live gateways only). */
export function PayChips({ center }: { center?: boolean }) {
  const { row } = useDir();
  const methods = PAYMENTS[activeCountry()].methods.filter((m) => m !== 'stcpay');
  if (!methods.length) return null;
  return (
    <View testID="payment-marks" accessible accessibilityLabel={methods.map((m) => LABEL[m]).join(', ')}
      style={{ flexDirection: row, flexWrap: 'wrap', gap: 6, alignItems: 'center', justifyContent: center ? 'center' : 'flex-start' }}>
      {methods.map((m) => (m === 'tabby' || m === 'tamara') ? <ProviderChip key={m} p={m} /> : (
        <View key={m} style={k.chip}><Text style={k.chipTxt}>{LABEL[m]}</Text></View>
      ))}
    </View>
  );
}

/** Label at the start, value at the end (cart totals). */
export function SumRow({ label, value, strong, tone, testID }: { label: string; value: React.ReactNode; strong?: boolean; tone?: 'ok'; testID?: string }) {
  const { row } = useDir();
  const c = tone === 'ok' ? colors.success : colors.ink;
  return (
    <View testID={testID} style={{ flexDirection: row, alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
      <T style={{ fontFamily: strong ? font.bold : font.regular, fontSize: strong ? 17 : 15, color: colors.text }}>{label}</T>
      {typeof value === 'string' ? <Text style={{ fontFamily: strong ? font.bold : font.bold, fontSize: strong ? 28 : 17, lineHeight: strong ? 36 : 24, color: c }}>{value}</Text> : value}
    </View>
  );
}

/** Money with the currency set smaller (AR «599 ر.س» order handled by the bidi of the label). */
export function Money({ amount, size = 17, color = colors.ink, testID }: { amount: string; size?: number; color?: string; testID?: string }) {
  const { lang, t } = useI18n();
  return (
    <Text testID={testID} style={{ fontFamily: font.bold, fontSize: size, lineHeight: Math.round(size * 1.3), color }}>
      {lang === 'ar' ? null : <Text style={{ fontFamily: font.regular, fontSize: Math.round(size * 0.62) }}>{t('sar')} </Text>}
      {amount}
      {lang === 'ar' ? <Text style={{ fontFamily: font.regular, fontSize: Math.round(size * 0.62) }}> {t('sar')}</Text> : null}
    </Text>
  );
}

export const k = StyleSheet.create({
  line: { fontFamily: font.regular, fontSize: 13, lineHeight: 20, color: colors.muted },
  chip: { height: 22, paddingHorizontal: 8, borderRadius: 6, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  chipTxt: { fontFamily: font.bold, fontSize: 11, lineHeight: 14, color: colors.ink },
  rule: { height: 1, backgroundColor: colors.line },
});
