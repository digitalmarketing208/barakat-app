import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../../theme';
import { useI18n } from '../../i18n';
import { T } from '../../ui';
import type { Fit } from '../../product/fit';
import { MyFitSheet } from './MyFitSheet';
import { useMyFit } from './store';
import { verdictFor } from './verdict';
import { useFitS } from './strings';

/**
 * One line under the options. No saved size: a prompt row. Saved size and a frame with size data: the verdict.
 * A frame with no size data shows the saved size and a note instead of a verdict (never nothing).
 */
export function FitAnswer({ fit, onGuide }: { fit: Fit | null; onGuide: () => void }) {
  const { row, rtl } = useI18n();
  const f = useFitS();
  const mine = useMyFit();
  const [open, setOpen] = useState(false);
  if (mine === undefined) return null;
  const v = verdictFor(mine?.size ?? null, fit);
  const sheet = <MyFitSheet key={String(open)} visible={open} onClose={() => setOpen(false)} current={mine} />;
  if (!mine) {
    return (
      <>
        <Pressable testID="pdp-fit-prompt" accessibilityRole="button" accessibilityLabel={f('prompt')} onPress={() => setOpen(true)} style={[st.card, { flexDirection: row }]}>
          <Ionicons name="resize-outline" size={22} color={colors.black} />
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: font.bold, fontSize: 14 }}>{f('prompt')}</T>
            <T style={{ color: colors.muted, fontSize: 12 }}>{f('promptSub')}</T>
          </View>
          <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={16} color={colors.muted} />
        </Pressable>
        {sheet}
      </>
    );
  }
  if (!v) {
    // Saved size but no lens-width data on this frame: say so, keep the saved size visible and editable.
    return (
      <>
        <View testID="pdp-fit-nodata" accessibilityRole="text" accessibilityLabel={`${f('mySize')}: ${f(mine.size)}. ${f('noData')}`} style={[st.card, { flexDirection: row }]}>
          <Ionicons name="resize-outline" size={22} color={colors.black} />
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: font.bold, fontSize: 14 }}>{f('mySize')}: {f(mine.size)}</T>
            <T style={{ color: colors.muted, fontSize: 12 }}>{f('noData')}</T>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={f('change')} onPress={() => setOpen(true)} style={st.link}><Text style={[st.linkTxt, { color: colors.muted }]}>{f('change')}</Text></Pressable>
        </View>
        {sheet}
      </>
    );
  }
  return (
    <>
      <View testID="pdp-fit-verdict" accessibilityRole="text" accessibilityLabel={`${f(v)}. ${f('note')}`} style={[st.card, { flexDirection: row }]}>
        <Ionicons name={v === 'fits' ? 'checkmark-circle' : 'information-circle-outline'} size={22} color={v === 'fits' ? colors.success : colors.warn} />
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: font.bold, fontSize: 14 }}>{f(v)}</T>
          <T style={{ color: colors.muted, fontSize: 12 }}>{f('note')}</T>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Pressable accessibilityRole="button" accessibilityLabel={f('guide')} onPress={onGuide} style={st.link}><Text style={st.linkTxt}>{f('guide')}</Text></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={f('change')} onPress={() => setOpen(true)} style={st.link}><Text style={[st.linkTxt, { color: colors.muted }]}>{f('change')}</Text></Pressable>
        </View>
      </View>
      {sheet}
    </>
  );
}

const st = StyleSheet.create({
  card: { alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  linkTxt: { fontFamily: font.bold, fontSize: 12, color: colors.black, textDecorationLine: 'underline' },
});
