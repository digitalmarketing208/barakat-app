// Up-sell slots (2.5.0, designs app 22 / 23): lens upgrade nudge, "complete your order" tick boxes, "pairs well with",
// post-add sheet and the cart lens upgrade. Prices come from Shopify; no timers, no scarcity text, no case.
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { colors, font, radius } from '../theme';
import { useI18n } from '../i18n';
import { Button, ProductCard, T } from '../ui';
import { useDir } from '../discovery/dir';
import { Sheet } from '../product/motion';
import { Product, money, sized } from '../shopify';
import { quickVariant } from '../product/api';
import { allLenses, lensName, type Addons, type Lens } from '../LensPicker';
import { nextLens, upgradeDiff } from './logic';
import { Source, fetchAddonTicks, fetchPairs, fetchPostAdd } from './api';

type L = 'ar' | 'en';
const tx = (lang: string, ar: string, en: string) => (lang === 'ar' ? ar : en);
const fmtN = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
export const lensByHandle = (h: string): Lens | undefined => allLenses().find((l) => l.handle === h);

/** PDP: after a lens is picked, offer the next lens on the ladder (never GAMERS). */
export function LensNudge({ current, addons, onSwitch }: { current: Lens | null; addons: Addons | null; onSwitch: (l: Lens) => void }) {
  const { lang, row } = useI18n();
  const toH = nextLens(current?.handle);
  const to = toH ? lensByHandle(toH) : undefined;
  const a = current ? addons?.[current.handle] : null;
  const b = toH ? addons?.[toH] : null;
  const d = a && b ? upgradeDiff(a.price, b.price) : null;
  if (!current || !to || !d) return null;
  const desc = lang === 'ar' ? to.descAr : to.descEn;
  return (
    <View testID="lens-nudge" style={[st.nudge, { flexDirection: row }]}>
      <Ionicons name="sparkles-outline" size={20} color={colors.red} />
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontFamily: font.bold, fontSize: 14 }}>{tx(lang, `بفرق ${fmtN(d.diff)} ر.س: ${lensName(to, lang)}`, `For SAR ${fmtN(d.diff)} more: ${lensName(to, lang)}`)}</T>
        {!!desc && <T style={{ color: colors.muted, fontSize: 12 }}>{desc}</T>}
        <T style={{ color: colors.muted, fontSize: 12 }}>{tx(lang, `أو 4 دفعات × ${fmtN(d.quarter)} ر.س مع tabby أو tamara`, `or 4 payments × SAR ${fmtN(d.quarter)} with tabby or tamara`)}</T>
      </View>
      <Pressable testID="lens-nudge-switch" onPress={() => onSwitch(to)} accessibilityRole="button" style={st.nudgeBtn}>
        <Text style={st.nudgeBtnTxt}>{tx(lang, 'رقِّ العدسة', 'Upgrade')}</Text>
      </Pressable>
    </View>
  );
}

export type Tick = { product: Product; variantId: string; price: number; source: Source };
/** PDP "Complete your order" tick boxes. Reports the ticked ones to the parent (added together with the product). */
export function AddonTicks({ product, kind, onChange }: { product: Product; kind: 'frame' | 'contact' | 'other'; onChange: (ticked: Tick[]) => void }) {
  const { lang, row } = useI18n();
  const key = `${product.handle}|${kind}|${lang}`;
  const [got, setGot] = useState<{ key: string; items: Tick[] }>({ key: '', items: [] });
  const [onK, setOnK] = useState<{ key: string; set: Set<string> }>({ key: '', set: new Set() });
  const items = useMemo(() => (got.key === key ? got.items : []), [got, key]);
  const on = useMemo(() => (onK.key === key ? onK.set : new Set<string>()), [onK, key]);
  const setOn = (f: (s: Set<string>) => Set<string>) => setOnK({ key, set: f(on) });
  useEffect(() => {
    let alive = true;
    fetchAddonTicks(product, kind, lang === 'ar' ? 'AR' : 'EN').then((r) => {
      if (!alive) return;
      setGot({ key, items: r.map((x) => { const v = quickVariant(x.product); return v ? { product: x.product, variantId: v.id, price: Number(v.price.amount), source: x.source } : null; }).filter((x): x is Tick => !!x) });
    }).catch(() => {});
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { onChange(items.filter((x) => on.has(x.variantId))); }, [on, items]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!items.length) return null;
  return (
    <View testID="addon-ticks" style={st.ticks}>
      <T accessibilityRole="header" style={{ fontFamily: font.black, fontSize: 17 }}>{tx(lang, 'أكمل طلبك', 'Complete your order')}</T>
      {items.map((x, i) => {
        const checked = on.has(x.variantId);
        return (
          <Pressable key={x.variantId} testID="addon-tick" accessibilityRole="checkbox" accessibilityState={{ checked }}
            onPress={() => setOn((s) => { const n = new Set(s); if (n.has(x.variantId)) n.delete(x.variantId); else n.add(x.variantId); return n; })}
            style={[{ flexDirection: row, alignItems: 'center', gap: 12, minHeight: 64 }, i > 0 && st.tickSep]}>
            <View style={[st.box, checked && st.boxOn]}>{checked && <Ionicons name="checkmark" size={16} color={colors.onBrand} />}</View>
            {!!x.product.featuredImage?.url && <Image source={{ uri: sized(x.product.featuredImage.url, 160) }} style={st.thumb} contentFit="contain" />}
            <T style={{ flex: 1, fontSize: 14 }} numberOfLines={2}>{x.product.title}</T>
            <T style={{ fontFamily: font.bold, fontSize: 14 }}>+{fmtN(x.price)} {tx(lang, 'ر.س', 'SAR')}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** PDP "Pairs well with" rail: the other frame type, Selfie first. */
export function PairsRail({ product, onOpen }: { product: Product; onOpen: (handle: string) => void }) {
  const { lang } = useI18n();
  const { flip } = useDir();
  const key = `${product.handle}|${lang}`;
  const [got, setGot] = useState<{ key: string; list: Product[] }>({ key: '', list: [] });
  const list = got.key === key ? got.list : [];
  useEffect(() => {
    let alive = true;
    fetchPairs(product, lang === 'ar' ? 'AR' : 'EN').then((r) => { if (alive) setGot({ key, list: r.list }); }).catch(() => {});
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (list.length < 2) return null;
  const sun = /sunglass/i.test(list[0].productType);
  return (
    <View testID="pairs-rail" style={{ marginHorizontal: -16, gap: 4, marginTop: 8 }}>
      <View style={{ paddingHorizontal: 16 }}>
        <T accessibilityRole="header" style={{ fontFamily: font.black, fontSize: 19 }}>{tx(lang, 'يليق معها', 'Pairs well with')}</T>
        <T style={{ color: colors.muted, fontSize: 13 }}>{sun ? tx(lang, 'نظارات شمسية', 'Sunglasses') : tx(lang, 'نظارات طبية', 'Eyeglasses')}{product.vendor ? ` ${tx(lang, 'من', 'from')} ${product.vendor}` : ''}</T>
      </View>
      <FlatList horizontal inverted={flip} data={list} keyExtractor={(x) => x.id} showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12, paddingVertical: 8 }}
        renderItem={({ item }) => <ProductCard p={item} width={160} onPress={() => onOpen(item.handle)} />} />
    </View>
  );
}

/** Light sheet after add to cart: "Added to cart · goes with your order", up to 3 one-tap add-ons. Never blocks checkout. */
export function PostAddSheet({ visible, product, kind, onClose, onAdd, onCart }: {
  visible: boolean; product: Product | null; kind: 'frame' | 'contact' | 'other'; onClose: () => void;
  onAdd: (t: Tick) => Promise<void>; onCart: () => void;
}) {
  const { lang, row } = useI18n();
  const key = `${product?.handle ?? ''}|${kind}|${lang}`;
  const [got, setGot] = useState<{ key: string; items: Tick[] } | null>(null);
  const items = got && got.key === key ? got.items : null;
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    if (!visible || !product) return;
    let alive = true;
    fetchPostAdd(product, kind, lang === 'ar' ? 'AR' : 'EN').then((r) => {
      if (alive) setGot({ key, items: r.map((x) => { const v = quickVariant(x.product); return v ? { product: x.product, variantId: v.id, price: Number(v.price.amount), source: x.source } : null; }).filter((x): x is Tick => !!x) });
    }).catch(() => { if (alive) setGot({ key, items: [] }); });
    return () => { alive = false; };
  }, [visible, key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!visible || !product) return null;
  return (
    <Sheet visible={visible} onClose={onClose} title={tx(lang, 'أُضيف إلى السلة', 'Added to cart')}>
      {items && items.length > 0 && <T style={{ color: colors.muted, fontSize: 13 }}>{tx(lang, 'يكمل طلبك', 'Goes with your order')}</T>}
      {(items ?? []).map((x) => (
        <View key={x.variantId} style={{ flexDirection: row, alignItems: 'center', gap: 12, minHeight: 60 }}>
          {!!x.product.featuredImage?.url && <Image source={{ uri: sized(x.product.featuredImage.url, 160) }} style={st.thumb} contentFit="contain" />}
          <View style={{ flex: 1 }}>
            <T numberOfLines={2} style={{ fontSize: 14 }}>{x.product.title}</T>
            <T style={{ fontFamily: font.bold, fontSize: 14 }}>{money({ amount: String(x.price) })} {tx(lang, 'ر.س', 'SAR')}</T>
          </View>
          <Pressable testID="postadd-add" disabled={added.has(x.variantId) || !!busy} accessibilityRole="button"
            onPress={async () => { setBusy(x.variantId); try { await onAdd(x); setAdded((s) => new Set(s).add(x.variantId)); } catch { /* the cart shows the error */ } finally { setBusy(null); } }}
            style={[st.addBtn, added.has(x.variantId) && { borderColor: colors.success }]}>
            <Text style={[st.addTxt, added.has(x.variantId) && { color: colors.success }]}>{added.has(x.variantId) ? tx(lang, 'أُضيف', 'Added') : busy === x.variantId ? '…' : tx(lang, 'أضف', 'Add')}</Text>
          </Pressable>
        </View>
      ))}
      <Button testID="postadd-cart" title={tx(lang, 'الذهاب إلى السلة', 'Go to cart')} icon="bag-outline" onPress={onCart} />
      <Button title={tx(lang, 'متابعة التسوق', 'Keep shopping')} variant="ghost" onPress={onClose} />
    </Sheet>
  );
}

/** Cart: "Upgrade your lenses to BLUE CUT for 251 SAR more" on a frame group with a lens that has a next step. */
export function CartLensUpgrade({ lensHandle, fromPrice, toPrice, busy, onUpgrade }: { lensHandle: string; fromPrice: number; toPrice: number | null; busy: boolean; onUpgrade: () => void }) {
  const { lang, row } = useI18n();
  const to = nextLens(lensHandle);
  const lens = to ? lensByHandle(to) : undefined;
  const d = toPrice != null ? upgradeDiff(fromPrice, toPrice) : null;
  if (!lens || !d) return null;
  return (
    <View testID="cart-lens-upgrade" style={[st.nudge, { flexDirection: row, marginTop: 8 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <T style={{ fontFamily: font.bold, fontSize: 14 }}>{tx(lang, `رقِّ عدساتك إلى ${lensName(lens, lang)} بفرق ${fmtN(d.diff)} ر.س`, `Upgrade your lenses to ${lensName(lens, lang)} for SAR ${fmtN(d.diff)} more`)}</T>
        <T style={{ color: colors.muted, fontSize: 12 }}>{tx(lang, `أو 4 دفعات × ${fmtN(d.quarter)} ر.س مع tabby أو tamara`, `or 4 payments × SAR ${fmtN(d.quarter)} with tabby or tamara`)}</T>
      </View>
      <Pressable testID="cart-lens-upgrade-btn" onPress={onUpgrade} disabled={busy} accessibilityRole="button" style={[st.nudgeBtn, busy && { opacity: 0.6 }]}>
        <Text style={st.nudgeBtnTxt}>{tx(lang, 'رقِّ العدسة', 'Upgrade lens')}</Text>
      </Pressable>
    </View>
  );
}

export type { L };
const st = StyleSheet.create({
  nudge: { alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.redSoft },
  nudgeBtn: { minHeight: 44, paddingHorizontal: 14, borderRadius: radius.sm, backgroundColor: colors.red, alignItems: 'center', justifyContent: 'center' },
  nudgeBtnTxt: { fontFamily: font.bold, fontSize: 13, color: colors.onBrand },
  ticks: { backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: 14, gap: 4 },
  tickSep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  box: { width: 26, height: 26, borderRadius: 6, borderWidth: 1.5, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card },
  boxOn: { backgroundColor: colors.red, borderColor: colors.red },
  thumb: { width: 52, height: 52, borderRadius: radius.sm, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.line },
  addBtn: { minHeight: 40, minWidth: 64, paddingHorizontal: 12, borderRadius: radius.sm, borderWidth: 1.5, borderColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  addTxt: { fontFamily: font.bold, fontSize: 13, color: colors.text },
});
