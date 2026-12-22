import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, font, radius } from '../../theme';
import { useI18n } from '../../i18n';
import { Button, T } from '../../ui';
import { Sheet } from '../../product/motion';
import { MyFit, Size, sizeOfLens, validLens } from './verdict';
import { saveMyFit } from './store';
import { useFitS } from './strings';

const SIZES: Size[] = ['narrow', 'medium', 'wide'];
const SIZE_D = { narrow: 'narrowD', medium: 'mediumD', wide: 'wideD' } as const;

/** Two ways to tell us the size: the three printed numbers, or small / medium / wide. */
export function MyFitSheet({ visible, onClose, current }: { visible: boolean; onClose: () => void; current: MyFit | null }) {
  const { row, align } = useI18n();
  const f = useFitS();
  const [pick, setPick] = useState<Size | null>(current?.size ?? null);
  const [lens, setLens] = useState(current?.lens ? String(current.lens) : '');
  const [bridge, setBridge] = useState(current?.bridge ? String(current.bridge) : '');
  const [temple, setTemple] = useState(current?.temple ? String(current.temple) : '');
  const lensN = Number(lens);
  const typed = lens.trim() !== '' && validLens(lensN);
  const size: Size | null = typed ? sizeOfLens(lensN) : pick;

  const save = async () => {
    if (!size) return;
    const n = (s: string) => { const v = Number(s); return Number.isFinite(v) && v > 0 ? v : undefined; };
    await saveMyFit({ size, lens: typed ? lensN : undefined, bridge: n(bridge), temple: n(temple) });
    onClose();
  };
  const field = (label: string, v: string, set: (s: string) => void, id: string) => (
    <View style={{ flex: 1, gap: 4 }}>
      <T numberOfLines={1} style={{ color: colors.muted, fontSize: 12 }}>{label}</T>
      <TextInput testID={id} value={v} onChangeText={(x) => set(x.replace(/[^0-9]/g, '').slice(0, 3))} keyboardType="number-pad" maxLength={3}
        accessibilityLabel={label} placeholder={f('mm')} placeholderTextColor={colors.muted}
        style={[st.input, { textAlign: align, writingDirection: 'ltr' }]} />
    </View>
  );
  return (
    <Sheet visible={visible} onClose={onClose} title={f('sheetTitle')}>
      <T style={{ fontFamily: font.bold, fontSize: 14 }}>{f('byNumbers')}</T>
      <T style={{ color: colors.muted, fontSize: 12 }}>{f('numbersHint')}</T>
      <View style={{ flexDirection: row, gap: 8 }}>
        {field(f('lens'), lens, setLens, 'fit-lens')}
        {field(f('bridge'), bridge, setBridge, 'fit-bridge')}
        {field(f('temple'), temple, setTemple, 'fit-temple')}
      </View>
      <T style={{ fontFamily: font.bold, fontSize: 14, marginTop: 4 }}>{f('byFace')}</T>
      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        {SIZES.map((k) => {
          const on = !typed && pick === k;
          return (
            <Pressable key={k} testID={`fit-size-${k}`} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${f(k)}. ${f(SIZE_D[k])}`}
              onPress={() => { setPick(k); setLens(''); }} style={[st.opt, { flexDirection: row }, on && st.optOn]}>
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: font.bold, fontSize: 14, color: on ? colors.onBrand : colors.text }}>{f(k)}</T>
                <T style={{ fontSize: 12, color: on ? colors.onBrandSoft : colors.muted }}>{f(SIZE_D[k])}</T>
              </View>
            </Pressable>
          );
        })}
      </View>
      <View testID="fit-save"><Button title={f('save')} onPress={save} disabled={!size} /></View>
      {!size && <T style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>{f('pick')}</T>}
    </Sheet>
  );
}

const st = StyleSheet.create({
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.line, borderRadius: radius.sm, paddingHorizontal: 12, fontSize: 16, fontFamily: font.regular, color: colors.text, backgroundColor: colors.surfaceAlt },
  opt: { minHeight: 56, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 8, alignItems: 'center', backgroundColor: colors.card },
  optOn: { backgroundColor: colors.black, borderColor: colors.black },
});
