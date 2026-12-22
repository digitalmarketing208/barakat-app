import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { colors, font, radius } from '../../theme';
import { useDir } from '../../discovery/dir';
import { clearCompare, useCompare } from './compareStore';
import { useCS } from './strings';

/** Bar that sits above the tab bar while frames are selected. "قارن" needs 2 or 3. */
export function CompareBar({ onCompare, bottom = 12 }: { onCompare: () => void; bottom?: number }) {
  const c = useCS();
  const { row } = useDir();
  const list = useCompare();
  if (!list.length) return null;
  const ok = list.length >= 2;
  return (
    <View testID="compare-bar" style={{ position: 'absolute', left: 16, right: 16, bottom, flexDirection: row, alignItems: 'center', gap: 8, padding: 8, borderRadius: radius.pill, backgroundColor: colors.black }}>
      <Text style={{ flex: 1, paddingHorizontal: 10, fontFamily: font.medium, fontSize: 13, color: colors.onBrand }}>{ok ? `${list.length}/3` : c('pickTwo')}</Text>
      <Pressable onPress={clearCompare} accessibilityRole="button" accessibilityLabel={c('clear')} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 10 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 13, color: colors.onBrand }}>{c('clear')}</Text>
      </Pressable>
      <Pressable testID="compare-go" disabled={!ok} onPress={onCompare} accessibilityRole="button" accessibilityState={{ disabled: !ok }}
        style={{ minHeight: 44, paddingHorizontal: 18, borderRadius: radius.pill, backgroundColor: ok ? colors.red : colors.muted, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: font.bold, fontSize: 14, color: colors.onBrand }}>{c('compareN', { n: list.length })}</Text>
      </Pressable>
    </View>
  );
}
