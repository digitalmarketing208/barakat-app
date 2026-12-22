import React, { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius } from '../../theme';
import { useI18n } from '../../i18n';
import { useStore } from '../../store';
import { Price, T } from '../../ui';
import { Product, sized } from '../../shopify';
import { fetchCards, quickVariant } from '../../product/api';
import { parseFit } from '../../product/fit';
import { useDir } from '../../discovery/dir';
import { visible } from '../../catalog/visibility';
import { verdictFor } from '../fit/verdict';
import { useMyFit } from '../fit/store';
import { clearCompare, useCompare } from './compareStore';
import { useCS } from './strings';

const dash = '–';
const fitOf = (p: Product) => parseFit({ tags: p.tags, texts: [p.title, p.description], sizeOption: p.options.find((o) => /size|مقاس/i.test(o.name))?.values[0] });
const colorsOf = (p: Product) => p.options.find((o) => /colou?r|لون/i.test(o.name))?.values.slice(0, 4).join('، ') ?? '';

/** Side by side table for 2 or 3 frames. Empty values show a dash, never a blank cell. */
export function CompareSheet({ visible: open, onClose, onOpenProduct }: { visible: boolean; onClose: () => void; onOpenProduct: (h: string) => void }) {
  const c = useCS();
  const insets = useSafeAreaInsets();
  const { lang } = useI18n();
  const { row } = useDir();
  const list = useCompare();
  const mine = useMyFit();
  const { addToCart } = useStore();
  const [cards, setCards] = useState<Product[]>([]);
  const key = list.join(',');
  useEffect(() => {
    if (!open || !key) return;
    let alive = true;
    fetchCards(key.split(','), lang === 'ar' ? 'AR' : 'EN').then((r) => { if (alive) setCards(visible(r)); }).catch(() => {});
    return () => { alive = false; };
  }, [open, key, lang]);
  const items = list.map((h) => cards.find((p) => p.handle === h)).filter((p): p is Product => !!p);
  const add = async (p: Product) => {
    const v = quickVariant(p);
    if (!v) { onClose(); onOpenProduct(p.handle); return; } // options or lenses are chosen on the product page
    try { await addToCart(v.id); } catch { /* the cart shows its own error */ }
  };
  // A spec row where no compared product has data is hidden instead of showing a column of dashes.
  const spec = (label: string, val: (p: Product) => string | number | undefined | null) =>
    items.some((p) => { const v = val(p); return !!v || v === 0; }) ? rows(label, (p) => txt(val(p))) : null;
  const rows = (label: string, cell: (p: Product) => React.ReactNode) => (
    <View key={label || 'cta'} style={{ flexDirection: row, borderTopWidth: 1, borderColor: colors.line, paddingVertical: 10 }}>
      <View style={{ width: 70, justifyContent: 'center' }}><T style={{ fontSize: 12, color: colors.muted }}>{label}</T></View>
      {items.map((p) => <View key={p.id} style={{ flex: 1, paddingHorizontal: 4, justifyContent: 'center' }}>{cell(p)}</View>)}
    </View>
  );
  const txt = (s: string | number | undefined | null) => <T style={{ fontSize: 12.5, fontFamily: font.medium }}>{s || s === 0 ? s : dash}</T>;
  const mm = (n?: number) => (n ? `${n} ${c('mm')}` : '');
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <View testID="compare-sheet" style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top + 8 }}>
        <View style={{ flexDirection: row, alignItems: 'center', paddingHorizontal: 16, gap: 8, paddingBottom: 8 }}>
          <T style={{ flex: 1, fontFamily: font.black, fontSize: 19 }} accessibilityRole="header">{c('title')}</T>
          <Pressable onPress={() => { clearCompare(); onClose(); }} accessibilityRole="button" style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}>
            <Text style={{ fontFamily: font.bold, color: colors.red }}>{c('clear')}</Text>
          </Pressable>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={c('close')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 24 }}>
          <View style={{ flexDirection: row }}>
            <View style={{ width: 70 }} />
            {items.map((p) => (
              <Pressable key={p.id} onPress={() => { onClose(); onOpenProduct(p.handle); }} accessibilityRole="button" accessibilityLabel={p.title} style={{ flex: 1, paddingHorizontal: 4, gap: 6 }}>
                <View style={{ height: 90, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.line, overflow: 'hidden' }}>
                  {!!p.featuredImage?.url && <Image source={sized(p.featuredImage.url, 240)} style={{ flex: 1 }} contentFit="contain" />}
                </View>
                <T numberOfLines={2} style={{ fontSize: 12, fontFamily: font.medium, minHeight: 32 }}>{p.title}</T>
              </Pressable>
            ))}
          </View>
          <View style={{ marginTop: 8 }}>
            {rows(c('price'), (p) => <Price p={p} size={13} />)}
            {spec(c('lens'), (p) => mm(fitOf(p)?.lens))}
            {spec(c('bridge'), (p) => mm(fitOf(p)?.bridge))}
            {spec(c('temple'), (p) => mm(fitOf(p)?.temple))}
            {!!mine && spec(c('fit'), (p) => ((v) => (v ? c(v) : ''))(verdictFor(mine.size, fitOf(p))))}
            {spec(c('colors'), colorsOf)}
            {rows('', (p) => {
              const sold = !p.availableForSale;
              return (
                <Pressable testID="compare-add-cart" disabled={sold} onPress={() => add(p)} accessibilityRole="button"
                  style={{ minHeight: 44, borderRadius: radius.pill, backgroundColor: sold ? colors.surfaceAlt : colors.red, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 12.5, color: sold ? colors.muted : colors.onBrand }}>{sold ? c('sold') : quickVariant(p) ? c('addCart') : c('choose')}</Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
