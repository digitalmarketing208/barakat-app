// Collapsible branch picker (nearest first when location is allowed). Used by booking and Qitaf.
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import { branchName, cityName } from '../branches';
import type { Located } from '../useNearest';
import { tap } from '../account/kit';
import { useC } from './strings';

export function BranchPicker({ list, value, onChange, placeholder }: {
  list: Located[]; value: string | null; onChange: (code: string) => void; placeholder: string;
}) {
  const { row, rtl } = useI18n();
  const c = useC();
  const [open, setOpen] = useState(false);
  const cur = list.find((b) => b.code === value);
  return (
    <View style={{ gap: 8 }}>
      <Pressable onPress={() => { tap(); setOpen((x) => !x); }} accessibilityRole="button" accessibilityState={{ expanded: open }}
        accessibilityLabel={cur ? `${branchName(cur, rtl)}, ${cityName(cur, rtl)}` : placeholder}
        style={[s.head, { flexDirection: row }]}>
        <Ionicons name={cur?.type === 'hearing' ? 'ear-outline' : 'location'} size={20} color={colors.red} />
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: font.bold }}>{cur ? branchName(cur, rtl) : placeholder}</T>
          {cur ? <T style={{ color: colors.muted, fontSize: 12 }}>{cityName(cur, rtl)}</T> : null}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {open ? (
        <View style={s.list}>
          <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {list.map((b) => {
              const sel = b.code === value;
              const km = b.km == null ? '' : `  ·  ${b.km < 10 ? b.km.toFixed(1) : Math.round(b.km)} ${c('km')}`;
              return (
                <Pressable accessibilityLabel={`${branchName(b, rtl)}. ${cityName(b, rtl) + km}`} key={b.code} onPress={() => { tap(); onChange(b.code); setOpen(false); }} accessibilityRole="button" accessibilityState={{ selected: sel }}
                  style={({ pressed }) => [s.item, { flexDirection: row, opacity: pressed ? 0.8 : 1 }]}>
                  <View style={{ flex: 1 }}>
                    <T style={{ fontFamily: sel ? font.bold : font.regular }}>{branchName(b, rtl)}</T>
                    <T style={{ color: colors.muted, fontSize: 12 }}>{cityName(b, rtl) + km}</T>
                  </View>
                  {sel ? <Ionicons name="checkmark" size={18} color={colors.red} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  head: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, alignItems: 'center', gap: 10, minHeight: 56, borderWidth: 1.5, borderColor: colors.line },
  list: { backgroundColor: colors.card, borderRadius: radius.md, maxHeight: 300, overflow: 'hidden', borderWidth: 1, borderColor: colors.line },
  item: { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line, minHeight: 52, alignItems: 'center', gap: 8 },
});
