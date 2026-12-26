import React from 'react';
import { Pressable, View } from 'react-native';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { T } from '../ui';
import { SORTS } from '../catalog';
import { Sheet } from './Sheet';
import { useDir } from './dir';
import { useD } from './strings';
import { haptic } from './motion';
import { alpha } from './tint';

export function SortSheet({ visible, value, onPick, onClose }: { visible: boolean; value: string; onPick: (id: string) => void; onClose: () => void }) {
  const { t } = useI18n();
  const { row } = useDir();
  const d = useD();
  return (
    <Sheet visible={visible} onClose={onClose} title={d('sortTitle')} action={value !== SORTS[0].id ? { label: d('resetAll'), onPress: () => { haptic.light(); onPick(SORTS[0].id); } } : undefined}>
      <View accessibilityRole="radiogroup" style={{ gap: 8, paddingTop: 8, paddingBottom: 8 }}>
        {SORTS.map((x) => {
          const on = x.id === value;
          return (
            <Pressable accessibilityLabel={t(x.label)} key={x.id} onPress={() => { haptic.tap(); onPick(x.id); }} accessibilityRole="radio" accessibilityState={{ checked: on }}
              style={{ flexDirection: row, alignItems: 'center', gap: 12, height: 54, paddingHorizontal: 16, borderRadius: radius.md, borderWidth: 1, borderColor: on ? colors.red : colors.line2, backgroundColor: on ? colors.red : colors.card }}>
              <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, borderColor: on ? colors.onBrand : colors.line2, backgroundColor: on ? colors.onBrand : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {on ? <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: colors.red }} /> : null}
              </View>
              <T style={{ flex: 1, fontFamily: font.bold, fontSize: 16, color: on ? colors.onBrand : colors.ink }}>{t(x.label)}</T>
            </Pressable>
          );
        })}
      </View>
    </Sheet>
  );
}
