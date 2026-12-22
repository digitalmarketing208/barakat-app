import React from 'react';
import { Pressable, Text } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../../theme';
import { useDir } from '../../discovery/dir';
import { toggleCompare, useCompare } from './compareStore';
import { useCS } from './strings';

/** "أضفها للمقارنة" button for the product page. */
export function CompareAdd({ handle }: { handle: string }) {
  const c = useCS();
  const { row } = useDir();
  const list = useCompare();
  const on = list.includes(handle);
  return (
    <Pressable testID="compare-add" onPress={() => toggleCompare(handle)} accessibilityRole="button" accessibilityState={{ selected: on }}
      accessibilityLabel={on ? c('added') : c('add')}
      style={{ flexDirection: row, alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, paddingHorizontal: 16, borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.red : colors.line }}>
      <Ionicons name={on ? 'checkmark-circle' : 'git-compare-outline'} size={18} color={on ? colors.red : colors.text} />
      <Text style={{ fontFamily: font.bold, fontSize: 14, color: on ? colors.red : colors.text }}>{on ? c('added') : c('add')}</Text>
    </Pressable>
  );
}

/** Checkbox drawn over a card in compare mode, on the corner opposite the discount badge (badge: start, check: end). Refuses a fourth selection with `onFull`. */
export function CompareCheck({ handle, onFull }: { handle: string; onFull: () => void }) {
  const c = useCS();
  const list = useCompare();
  const { end } = useDir();
  const on = list.includes(handle);
  return (
    <Pressable testID="compare-check" onPress={() => { if (toggleCompare(handle) === 'full') onFull(); }} accessibilityRole="checkbox"
      accessibilityState={{ checked: on }} accessibilityLabel={c('compare')} hitSlop={4}
      style={{ position: 'absolute', top: 6, ...end(6), width: 44, height: 44, alignItems: 'center', justifyContent: 'center', zIndex: 3 }}>
      <Ionicons name={on ? 'checkbox' : 'square-outline'} size={26} color={on ? colors.red : colors.muted} />
    </Pressable>
  );
}
