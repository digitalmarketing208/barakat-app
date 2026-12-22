import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../../theme';
import { useI18n } from '../../i18n';
import { Button, T } from '../../ui';
import { Sheet } from '../../product/motion';
import type { Product } from '../../shopify';
import { Config, Opt, Pick, powerStock, sortedPowers, variantFor } from './logic';
import { useCLS } from './strings';

/** Entry row on the product page: replaces the wall of power chips. */
export function PowerEntry({ summary, onPress }: { summary: string | null; onPress: () => void }) {
  const { row, rtl } = useI18n();
  const s = useCLS();
  return (
    <Pressable testID="cl-picker" accessibilityRole="button" accessibilityLabel={summary ?? s('pickPower')} onPress={onPress} style={[st.entry, { flexDirection: row }]}>
      <Ionicons name="eye-outline" size={22} color={colors.black} />
      <View style={{ flex: 1 }}>
        <T style={{ fontFamily: font.bold, fontSize: 14 }}>{summary ?? s('pickPower')}</T>
      </View>
      <T style={{ fontFamily: font.bold, fontSize: 12, textDecorationLine: 'underline' }}>{summary ? s('change') : ''}</T>
      <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={16} color={colors.muted} />
    </Pressable>
  );
}

type Props = {
  visible: boolean; onClose: () => void; product: Product; option: Opt; sel: Record<string, string>;
  initial: Config | null; busy?: boolean; onSubmit: (c: Config) => void;
};

export function PowerPicker({ visible, onClose, ...rest }: Props) {
  const s = useCLS();
  return (
    <Sheet visible={visible} onClose={onClose} title={s('sheetTitle')}>
      {visible ? <Body {...rest} /> : null}
    </Sheet>
  );
}

function Body({ product, option, sel, initial, busy, onSubmit }: Omit<Props, 'visible' | 'onClose'>) {
  const { row } = useI18n();
  const s = useCLS();
  const powers = useMemo(() => sortedPowers(option.values), [option]);
  const stock = useMemo(() => powerStock(product.variants, option.name, sel), [product, option, sel]);
  const [r, setR] = useState<string | null>(initial?.right?.power ?? null);
  const [l, setL] = useState<string | null>(initial?.left?.power ?? null);
  const [same, setSame] = useState(!!initial?.right && initial.right.variantId === initial.left?.variantId);
  const [bR, setBR] = useState(initial?.boxesR ?? 1);
  const [bL, setBL] = useState(initial?.boxesL ?? 1);

  const left = same ? r : l;
  const pickOf = (v: string | null): Pick | null => {
    if (!v) return null;
    const x = variantFor(product.variants, option.name, v, sel);
    return x ? { variantId: x.id, power: v, price: Number(x.price.amount) } : null;
  };
  const cfg: Config = { right: pickOf(r), left: pickOf(left), boxesR: bR, boxesL: same ? bL : bL };
  // No preselection: every eye must be chosen by the customer (with "same for both eyes" the right pick covers both).
  const ready = !!(cfg.right && cfg.left);
  const reason = ready ? null : !cfg.right && !cfg.left ? s('pickFirst') : !cfg.right ? s('pickRightFirst') : s('pickLeftFirst');

  const col = (eye: 'right' | 'left', value: string | null, set: (v: string) => void, boxes: number, setBoxes: (n: number) => void, dim: boolean) => (
    <View testID={`cl-${eye}`} style={[{ flex: 1, gap: 8 }, dim && { opacity: 0.4 }]} pointerEvents={dim ? 'none' : 'auto'}>
      <T style={{ fontFamily: font.bold, fontSize: 14 }}>{same && eye === 'right' ? s('both') : s(eye)}</T>
      <ScrollView nestedScrollEnabled style={st.list} contentContainerStyle={{ padding: 4, gap: 4 }}>
        {powers.map((p) => {
          const on = value === p, out = stock[p] === false;
          return (
            <Pressable key={p} testID={`cl-${eye}-opt`} accessibilityRole="radio" accessibilityState={{ checked: on, disabled: out }} accessibilityLabel={out ? `${p}, ${s('soldPower')}` : p}
              onPress={() => set(p)} style={[st.opt, on && { backgroundColor: colors.black }, out && !on && { backgroundColor: colors.surfaceAlt }]}>
              <Text style={{ fontFamily: font.bold, fontSize: 14, writingDirection: 'ltr', color: on ? colors.onBrand : out ? colors.muted : colors.text, textDecorationLine: out ? 'line-through' : 'none' }}>{p}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between' }}>
        <T style={{ color: colors.muted, fontSize: 12 }}>{s('boxes')}</T>
        <View style={{ flexDirection: row, alignItems: 'center' }}>
          <Pressable accessibilityRole="button" accessibilityLabel={s('minus')} onPress={() => setBoxes(Math.max(1, boxes - 1))} style={st.step}><Ionicons name="remove" size={18} color={colors.text} /></Pressable>
          <T style={{ fontFamily: font.bold, minWidth: 18, textAlign: 'center' }}>{boxes}</T>
          <Pressable accessibilityRole="button" accessibilityLabel={s('plus')} onPress={() => setBoxes(Math.min(6, boxes + 1))} style={st.step}><Ionicons name="add" size={18} color={colors.text} /></Pressable>
        </View>
      </View>
    </View>
  );

  return (
    <>
      <View style={{ flexDirection: row, gap: 12 }}>
        {col('right', r, setR, bR, setBR, false)}
        {col('left', left, setL, bL, setBL, same)}
      </View>
      <View style={{ flexDirection: row, alignItems: 'center', gap: 12, minHeight: 44 }}>
        <T style={{ flex: 1, fontFamily: font.medium, fontSize: 14 }}>{s('same')}</T>
        <Switch testID="cl-same" value={same} onValueChange={(v) => { setSame(v); if (v && !r && l) setR(l); }} accessibilityLabel={s('same')}
          trackColor={{ true: colors.black, false: colors.line }} thumbColor={colors.card} />
      </View>
      <View testID="cl-add"><Button title={reason ?? s('add')} icon="bag-add-outline" onPress={() => onSubmit(cfg)} disabled={!ready} loading={busy} /></View>
    </>
  );
}

const st = StyleSheet.create({
  entry: { alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  list: { height: 224, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, backgroundColor: colors.card },
  opt: { minHeight: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  step: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
