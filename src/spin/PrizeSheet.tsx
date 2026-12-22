// Bottom sheet that shows a prize the server awarded: points, a single-use discount code, or the eye-test perk.
import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import { fmtDate } from '../rewards/strings';
import type { SpinResult } from './api';
import { CREAM, GOLD, GOLD_LIGHT } from './palette';
import { SpinStrings, fmt } from './strings';

export interface PrizeSheetProps {
  result: SpinResult | null;
  t: SpinStrings;
  onClose: () => void;
  onCopy: (code: string) => Promise<'copied' | 'shared' | 'failed'>;
  onApply: (code: string) => void;
  /** omitted when the store has no branches to book at */
  onBook?: () => void;
  onPoints: () => void;
}

const nf = (n: number | undefined) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });

export function SheetButton({ label, icon, onPress, kind = 'red', disabled }: { label: string; icon?: keyof typeof Ionicons.glyphMap; onPress: () => void; kind?: 'red' | 'line'; disabled?: boolean }) {
  const { row } = useI18n();
  const fg = kind === 'red' ? colors.card : colors.maroon;
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [s.btn, { flexDirection: row }, kind === 'red' ? { backgroundColor: colors.red } : s.btnLine, pressed && { opacity: 0.85 }, disabled && { opacity: 0.45 }]}>
      {icon ? <Ionicons name={icon} size={19} color={fg} /> : null}
      <Text style={{ color: fg, fontFamily: font.bold, fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

export function prizeTitle(r: SpinResult, t: SpinStrings, lang: 'ar' | 'en'): string {
  const p = r.prize;
  if (p.kind === 'points' && p.points) return fmt(t.pointsWon, { n: nf(p.points) });
  if (p.kind === 'discount' && p.sar) return fmt(t.discountWon, { v: nf(p.sar) });
  if (p.kind === 'perk' && p.perk === 'eyetest') return t.perkWon;
  return (lang === 'ar' ? p.label_ar || p.label_en : p.label_en || p.label_ar) || t[`kind_${p.kind}`];
}

export const prizeIcon = (kind: string): keyof typeof Ionicons.glyphMap =>
  kind === 'points' ? 'star' : kind === 'discount' ? 'pricetag' : 'eye';

export function PrizeSheet({ result, t, onClose, onCopy, onApply, onBook, onPoints }: PrizeSheetProps) {
  const { lang, row } = useI18n();
  const insets = useSafeAreaInsets();
  const [copied, setCopied] = useState<{ id: string; state: 'copied' | 'shared' } | null>(null);
  // the copy confirmation belongs to one prize: opening another prize starts without it
  const copyState = copied && result && copied.id === result.id ? copied.state : '';
  const p = result?.prize;
  const code = p?.discount_code || '';
  const title = result ? prizeTitle(result, t, lang) : '';
  return (
    <Modal visible={!!result} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no" />
        {result && p ? (
          <View style={[s.sheet, { paddingBottom: insets.bottom + 20 }]} accessibilityViewIsModal onAccessibilityEscape={onClose}>
            <View style={s.grab} />
            <View style={s.badge}><Ionicons name={prizeIcon(p.kind)} size={34} color={colors.card} /></View>
            <T style={s.won} accessibilityRole="header">{t.youWon}</T>
            <T style={s.title} accessibilityLiveRegion="polite">{title}</T>

            {p.kind === 'points' ? (
              <>
                <T style={s.body}>{t.pointsBody}</T>
                <SheetButton label={t.viewPoints} icon="star-outline" onPress={onPoints} />
              </>
            ) : null}

            {p.kind === 'discount' ? (
              <>
                {p.min_order_sar ? <T style={s.body}>{fmt(t.minOrder, { m: nf(p.min_order_sar) })}</T> : null}
                {code ? (
                  <View style={[s.codeBox, { flexDirection: row }]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T style={s.codeLabel}>{t.yourCode} · {t.singleUse}</T>
                      <Text selectable style={s.code} accessibilityLabel={`${t.yourCode} ${code.split('').join(' ')}`}>{code}</Text>
                    </View>
                    <Pressable hitSlop={8} style={s.copyBtn} accessibilityRole="button" accessibilityLabel={t.copy}
                      onPress={async () => { const r = await onCopy(code); setCopied(r === 'failed' ? null : { id: result.id, state: r }); }}>
                      <Ionicons name={copyState === 'copied' ? 'checkmark' : 'copy-outline'} size={22} color={colors.maroon} />
                    </Pressable>
                  </View>
                ) : null}
                {copyState ? <T style={s.ok} accessibilityLiveRegion="polite">{copyState === 'copied' ? t.copied : t.shared}</T> : null}
                {code ? <SheetButton label={t.applyCart} icon="cart-outline" onPress={() => onApply(code)} /> : null}
                {code ? <T style={s.hint}>{t.applyHint}</T> : null}
              </>
            ) : null}

            {p.kind === 'perk' ? (
              <>
                <T style={s.body}>{t.perkBody}</T>
                {onBook ? <SheetButton label={t.bookCta} icon="calendar-outline" onPress={onBook} /> : null}
              </>
            ) : null}

            {p.expires_at ? <T style={s.hint}>{fmt(t.expires, { d: fmtDate(p.expires_at, lang) })}</T> : null}
            <SheetButton label={t.close} kind="line" onPress={onClose} />
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(30,20,21,0.55)' },
  sheet: { backgroundColor: colors.card, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, paddingHorizontal: 22, paddingTop: 10, gap: 12, alignItems: 'stretch' },
  grab: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: colors.line, marginBottom: 6 },
  badge: { alignSelf: 'center', width: 72, height: 72, borderRadius: 36, backgroundColor: colors.red, borderWidth: 4, borderColor: GOLD, alignItems: 'center', justifyContent: 'center', marginTop: -2 },
  won: { textAlign: 'center', color: colors.muted, fontFamily: font.bold, fontSize: 15 },
  title: { textAlign: 'center', color: colors.maroon, fontFamily: font.black, fontSize: 28 },
  body: { textAlign: 'center', color: colors.text, fontSize: 15 },
  hint: { textAlign: 'center', color: colors.muted, fontSize: 13 },
  ok: { textAlign: 'center', color: colors.success, fontFamily: font.bold },
  codeBox: { alignItems: 'center', gap: 10, borderWidth: 1.5, borderStyle: 'dashed', borderColor: GOLD, backgroundColor: CREAM, borderRadius: radius.md, paddingHorizontal: 16, paddingVertical: 12 },
  codeLabel: { color: colors.muted, fontSize: 12 },
  code: { fontFamily: font.black, fontSize: 22, color: colors.maroon, letterSpacing: 1.5, textAlign: 'center', writingDirection: 'ltr' },
  copyBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: GOLD_LIGHT },
  btn: { minHeight: 52, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  btnLine: { borderWidth: 1.5, borderColor: colors.maroon, backgroundColor: colors.card },
});
