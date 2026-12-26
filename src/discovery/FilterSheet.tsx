import React, { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import Ionicons from '../kit/Ion';
import { colors, font } from '../theme';
import { useI18n } from '../i18n';
import { Button, Chip, T } from '../ui';
import { GENDERS, SHAPES } from '../catalog';
import { Sheet } from './Sheet';
import { Filters, NO_FILTERS, SIZES, countActive, prices } from './filters';
import { activeStore } from '../config';
import { currencyLabel } from '../country/money';
import { useDir } from './dir';
import { useD } from './strings';
import { haptic } from './motion';
import { alpha } from './tint';

export function usePriceLabel() {
  const { lang } = useI18n();
  const d = useD();
  const cur = currencyLabel(activeStore().currency, lang);
  return (id: string) => {
    const p = prices().find((x) => x.id === id);
    if (!p) return '';
    if (p.min == null) return `${d('under', { n: p.max! })} ${cur}`;
    if (p.max == null) return `${d('over', { n: p.min })} ${cur}`;
    return `${p.min} – ${p.max} ${cur}`;
  };
}

// Design 32-filters: each group is a hairline-separated section with a collapse mark; chips show a tick when on.
function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const { row } = useDir();
  const [open, setOpen] = useState(true);
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: open ? 14 : 0 }}>
      <Pressable onPress={() => setOpen((o) => !o)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={title}
        style={{ flexDirection: row, alignItems: 'center', minHeight: 52 }}>
        <T style={{ flex: 1, fontFamily: font.bold, fontSize: 16 }}>{title}</T>
        <Ionicons name={open ? 'remove' : 'add'} size={20} color={colors.ink} />
      </Pressable>
      {open && <View style={{ flexDirection: row, flexWrap: 'wrap', gap: 8 }}>{children}</View>}
    </View>
  );
}

export function FilterSheet({ visible, value, brands, onApply, onClose, showSize = false }: {
  visible: boolean; value: Filters; brands: string[]; onApply: (f: Filters) => void; onClose: () => void;
  /** Frame categories only: adds the size group (small / medium / wide). */
  showSize?: boolean;
}) {
  const { t, lang } = useI18n();
  const { row } = useDir();
  const d = useD();
  const priceLabel = usePriceLabel();
  // Edits stay in a draft until "Show results", so the list behind does not refetch on every tap.
  const [f, setF] = useState<Filters>(value);
  const [was, setWas] = useState(visible);
  if (was !== visible) { setWas(visible); if (visible) setF(value); }
  const toggle = (k: 'shapes' | 'brands' | 'sizes', id: string) => setF((p) => ({ ...p, [k]: (p[k] ?? []).includes(id) ? (p[k] ?? []).filter((x) => x !== id) : [...(p[k] ?? []), id] }));
  const n = countActive(f);

  return (
    <Sheet visible={visible} onClose={onClose} title={d('filtersTitle')}
      action={{ label: d('resetAll'), onPress: () => { haptic.light(); setF(NO_FILTERS); } }}
      footer={<Button title={n > 0 ? `${d('showResults')} (${n})` : d('showResults')} onPress={() => { haptic.success(); onApply(f); }} />}>
      <Group title={d('gender')}>
        {GENDERS.map((g) => <Chip key={g.id} label={t(g.label)} active={f.gender === g.id} icon={(f.gender === g.id) ? 'checkmark' : undefined} onPress={() => setF((p) => ({ ...p, gender: g.id }))} />)}
      </Group>
      <Group title={d('shape')}>
        {SHAPES.map((x) => <Chip key={x.id} label={t(x.label)} active={f.shapes.includes(x.id)} icon={(f.shapes.includes(x.id)) ? 'checkmark' : undefined} onPress={() => toggle('shapes', x.id)} />)}
      </Group>
      {showSize && (
        <Group title={d('sizeTitle')}>
          {SIZES.map((x) => (
            <View key={x.id} testID={`filter-size-${x.id === 'small' ? 'narrow' : x.id}`}>
              <Chip label={x[lang === 'ar' ? 'ar' : 'en']} active={(f.sizes ?? []).includes(x.id)} icon={((f.sizes ?? []).includes(x.id)) ? 'checkmark' : undefined} onPress={() => toggle('sizes', x.id)} />
            </View>
          ))}
        </Group>
      )}
      <Group title={d('priceRange')}>
        {prices().map((x) => <Chip key={x.id} label={priceLabel(x.id)} active={f.price === x.id} icon={(f.price === x.id) ? 'checkmark' : undefined} onPress={() => setF((p) => ({ ...p, price: p.price === x.id ? null : x.id }))} />)}
      </Group>
      {brands.length > 0 && (
        <Group title={d('brand')}>
          {brands.map((b) => <Chip key={b} label={b} active={f.brands.includes(b)} icon={(f.brands.includes(b)) ? 'checkmark' : undefined} onPress={() => toggle('brands', b)} />)}
        </Group>
      )}
      <View style={{ flexDirection: row, alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 }}>
        <View style={{ flex: 1 }}>
          <T style={{ fontFamily: font.bold, fontSize: 14 }}>{d('availability')}</T>
          <T style={{ color: colors.muted, fontSize: 12.5 }}>{d('inStockOnly')}</T>
        </View>
        <Switch value={f.inStock} onValueChange={(v) => { haptic.tap(); setF((p) => ({ ...p, inStock: v })); }}
          trackColor={{ true: colors.stage, false: colors.line }} thumbColor={f.inStock ? colors.red : colors.card}
          accessibilityLabel={d('inStockOnly')} />
      </View>
    </Sheet>
  );
}
