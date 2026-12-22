import React, { useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, font, radius } from '../../theme';
import { useI18n } from '../../i18n';
import { Button, T } from '../../ui';
import { Sheet } from '../../product/motion';
import { CONTACT } from '../../config';
import { Branch, branchName, cityName, findBranch, hasBranches } from '../../branches';
import { useNearest } from '../../useNearest';
import { useBranchStock } from '../../erp/useBranchStock';
import { reserveUrl } from './message';
import { useReserveS } from './strings';

/** Product-page row. Absent when the store has no branches (UAE today). */
export function ReserveRow({ onPress }: { onPress: () => void }) {
  const { row, rtl } = useI18n();
  const s = useReserveS();
  if (!hasBranches()) return null;
  return (
    <Pressable testID="pdp-reserve" accessibilityRole="button" accessibilityLabel={s('row')} onPress={onPress} style={[st.row, { flexDirection: row }]}>
      <Ionicons name="storefront-outline" size={22} color={colors.black} />
      <View style={{ flex: 1 }}>
        <T style={{ fontFamily: font.bold, fontSize: 14 }}>{s('row')}</T>
        <T style={{ color: colors.muted, fontSize: 12 }}>{s('rowSub')}</T>
      </View>
      <Ionicons name={rtl ? 'chevron-back' : 'chevron-forward'} size={16} color={colors.muted} />
    </Pressable>
  );
}

type Item = { variant?: string | null; title: string; url: string; handle: string };

/** Location is only requested once the sheet opens (useNearest asks on mount). */
export function ReserveSheet({ visible, onClose, item }: { visible: boolean; onClose: () => void; item: Item }) {
  const s = useReserveS();
  return (
    <Sheet visible={visible} onClose={onClose} title={s('title')}>
      {visible ? <Body item={item} onClose={onClose} /> : null}
    </Sheet>
  );
}

function Body({ item, onClose }: { item: Item; onClose: () => void }) {
  const { row, lang, rtl } = useI18n();
  const s = useReserveS();
  const ar = lang === 'ar';
  const { list } = useNearest('optical');
  const stock = useBranchStock(item.handle);
  const [code, setCode] = useState<string | null>(null);

  const inStock = useMemo(() => {
    const set = new Set<string>();
    for (const q of stock.data ?? []) if (q.qty > 0) { const b = findBranch(q.branchId); if (b) set.add(b.code); }
    return set;
  }, [stock.data]);
  // In-stock branches first (when the gateway has data), then nearest first (list is already by distance when location is known).
  const sorted = useMemo(() => (inStock.size ? [...list].sort((a, b) => Number(inStock.has(b.code)) - Number(inStock.has(a.code))) : list), [list, inStock]);
  const chosen: Branch | undefined = sorted.find((b) => b.code === code);

  const send = () => {
    if (!chosen) return;
    Linking.openURL(reserveUrl(CONTACT.whatsapp, { lang: ar ? 'ar' : 'en', title: item.title, variant: item.variant, url: item.url, branch: branchName(chosen, ar) })).catch(() => {});
    onClose();
  };
  return (
    <>
      <T style={{ color: colors.muted, fontSize: 12 }}>{s('sub')}</T>
      <View accessibilityRole="radiogroup" style={{ gap: 8 }}>
        {sorted.map((b) => {
          const on = b.code === code;
          return (
            <Pressable key={b.code} testID="reserve-branch" accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${branchName(b, ar)}, ${cityName(b, ar)}`}
              onPress={() => setCode(b.code)} style={[st.branch, { flexDirection: row }, on && st.branchOn]}>
              <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.onBrand : colors.muted} />
              <View style={{ flex: 1 }}>
                <T style={{ fontFamily: font.bold, fontSize: 14, color: on ? colors.onBrand : colors.text }}>{branchName(b, ar)}</T>
                <T style={{ fontSize: 12, color: on ? colors.onBrandSoft : colors.muted }}>{cityName(b, ar)}{b.km != null ? ` · ${s('away', { n: Math.round(b.km) })}` : ''}</T>
              </View>
              {inStock.has(b.code) && <View style={st.tag}><Text style={st.tagTxt}>{s('inStock')}</Text></View>}
            </Pressable>
          );
        })}
      </View>
      <View testID="reserve-send"><Button title={chosen ? s('send') : s('pickFirst')} icon="logo-whatsapp" variant="dark" onPress={send} disabled={!chosen} /></View>
      {!!CONTACT.hotlineDisplay && (
        <T style={{ color: colors.muted, fontSize: 12, textAlign: 'center' }}>
          {s('or')} {s('hotline')} <Text style={{ writingDirection: 'ltr', fontFamily: font.bold }}>{rtl ? '‎' : ''}{CONTACT.hotlineDisplay}</Text>
        </T>
      )}
    </>
  );
}

const st = StyleSheet.create({
  row: { alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 14, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  branch: { alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 14, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card },
  branchOn: { backgroundColor: colors.black, borderColor: colors.black },
  tag: { paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  tagTxt: { fontFamily: font.bold, fontSize: 11, color: colors.black },
});
