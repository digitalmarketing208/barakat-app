// Orders in the design (acct 02, 03): status tag, thumbnail, card, one-tap reorder (same logic as AccountSections).
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { colors, font } from '../../theme';
import { useStore } from '../../store';
import { money, sized } from '../../shopify';
import type { NewLine } from '../../shopify';
import type { Order } from '../../auth/customerApi';
import { fromShopify } from '../../central/orderStatus';
import { useDir } from '../../discovery/dir';
import { G, Num, Tx } from './kit';

export type L = <V>(ar: V, en: V) => V;

export const fmtDay = (iso: string, lang: 'ar' | 'en', withYear = true) => {
  try {
    return new Date(iso).toLocaleDateString(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB',
      { day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}), timeZone: 'Asia/Riyadh' });
  } catch { return iso.slice(0, 10); }
};

export type OrderGroup = 'open' | 'done' | 'cancelled';
export function orderStage(o: Order) { return fromShopify(o).stage; }
export function orderGroup(o: Order): OrderGroup {
  const st = orderStage(o);
  return st === 'cancelled' ? 'cancelled' : st === 'delivered' ? 'done' : 'open';
}

/** Tag for an order: payment still pending first, then the delivery stage. */
export function orderTag(o: Order, L: L): { label: string; tone: 'ok' | 'warn' | 'quiet' | 'ink' } {
  const st = orderStage(o);
  if (st === 'cancelled') return { label: L('ملغي', 'Cancelled'), tone: 'ink' };
  if (o.financialStatus === 'PENDING' || o.financialStatus === 'AUTHORIZED') return { label: L('بانتظار الدفع', 'Awaiting payment'), tone: 'warn' };
  if (o.financialStatus === 'REFUNDED') return { label: L('مسترد', 'Refunded'), tone: 'quiet' };
  if (st === 'shipped') return { label: L('تم الشحن', 'Shipped'), tone: 'ok' };
  if (st === 'processing') return { label: L('قيد التجهيز', 'Being prepared'), tone: 'warn' };
  if (st === 'delivered') return { label: L('تم التوصيل', 'Delivered'), tone: 'ok' };
  return { label: L('تم الطلب', 'Ordered'), tone: 'quiet' };
}
/** 0..1 progress for the "on the way" bar. */
export const orderProgress = (o: Order) => ({ received: 0.25, processing: 0.5, ready: 0.75, shipped: 0.75, delivered: 1, cancelled: 0 } as Record<string, number>)[orderStage(o)] ?? 0.25;

export const priceText = (o: Order, L: L) => `${money(o.total)} ${L('ر.س', 'SAR')}`;
const amount = (o: Order) => { const n = Number(o.total.amount); return Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 }) : money(o.total); };
/** Price as in the spec (.pr): always left to right, Outfit 600 amount and a small currency after it. */
export function OrderPrice({ o, L, size = 17 }: { o: Order; L: L; size?: number }) {
  return (
    <Text style={{ writingDirection: 'ltr', fontFamily: font.bold, fontSize: size, lineHeight: size + 6, color: colors.ink }}>
      {'\u2066'}{amount(o)}<Text style={{ fontFamily: font.regular, fontSize: 12, color: colors.text }}>{' '}{L('ر.س', 'SAR')}</Text>{'\u2069'}
    </Text>
  );
}

/** 72x56 stage thumbnail of the first line. */
export function Thumb({ o, w = 72, h = 56 }: { o: Order; w?: number; h?: number }) {
  const img = o.lines.find((l) => l.image)?.image;
  return (
    <View style={[st.thumb, { width: w, height: h }]}>
      {img ? <Image source={sized(img, 200)} style={StyleSheet.absoluteFill} contentFit="contain" cachePolicy="memory-disk" accessibilityLabel={o.lines[0]?.title} />
        : <G name="glasses" size={30} color={colors.ink} />}
    </View>
  );
}

/** "#BO-10482 · 22 December 2026" on one line, the order id kept left to right. */
export function OrderMeta({ o, lang, extra }: { o: Order; lang: 'ar' | 'en'; extra?: string }) {
  return <Tx v="sm" numberOfLines={2}><Num>{o.name}</Num>{' · '}{extra ?? fmtDay(o.processedAt, lang)}</Tx>;
}

/** Same reorder as AccountSections: frame + lens pairs stay together; unavailable items are skipped. */
export function useReorder(onCart: () => void, L: L) {
  const { addLines } = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ id: string; text: string; tone: 'ok' | 'bad' } | null>(null);
  const reorder = async (o: Order) => {
    const stamp = Date.now().toString(36);
    const lines: NewLine[] = o.lines.filter((l) => !!l.variantId).map((l) => ({
      variantId: l.variantId as string, quantity: l.quantity,
      attributes: l.attributes.length ? l.attributes.map((a) => (a.key === '_group' ? { key: a.key, value: `${a.value}-${stamp}` } : a)) : undefined,
    }));
    const none = L('هذه المنتجات غير متوفرة حالياً', 'These items are unavailable right now');
    if (!lines.length) { setMsg({ id: o.id, text: none, tone: 'bad' }); return; }
    setBusy(o.id); setMsg(null);
    let added = 0;
    try { await addLines(lines); added = lines.length; }
    catch {
      const groupOf = (l: NewLine) => l.attributes?.find((a) => a.key === '_group')?.value;
      const sets = new Map<string, NewLine[]>();
      lines.forEach((l, i) => { const key = groupOf(l) ?? `#${i}`; sets.set(key, [...(sets.get(key) ?? []), l]); });
      for (const set of sets.values()) { try { await addLines(set); added += set.length; } catch { /* skip unavailable */ } }
    }
    setBusy(null);
    if (added === 0) { setMsg({ id: o.id, text: none, tone: 'bad' }); return; }
    setMsg({ id: o.id, text: added === lines.length ? L('أُضيفت المنتجات إلى السلة', 'Items added to your cart') : L(`أُضيف ${added} من ${lines.length}. الباقي غير متوفر حالياً`, `Added ${added} of ${lines.length}. The rest is unavailable right now`), tone: 'ok' });
    if (added === lines.length) onCart();
  };
  return { reorder, busy, msg };
}

/** Line under the title: "22 December 2026 · 2 items". */
export function OrderLine({ o, lang, L }: { o: Order; lang: 'ar' | 'en'; L: L }) {
  const n = o.lines.reduce((a, l) => a + l.quantity, 0);
  return <Tx v="sm">{fmtDay(o.processedAt, lang)} · {L(n === 1 ? 'منتج' : n === 2 ? 'منتجان' : `${n} منتجات`, n === 1 ? '1 item' : `${n} items`)}</Tx>;
}

export function useRowDir() { return useDir().row; }

const st = StyleSheet.create({
  thumb: { borderRadius: 10, backgroundColor: colors.stage, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
});
