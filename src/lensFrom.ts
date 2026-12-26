// Lowest lens package price ("lenses from …") for product cards: one tagged Storefront query, shared by every card.
import { useEffect, useState } from 'react';
import { fetchProduct } from './shopify';
import { getLang } from './i18n';

/** The lens package handles of LensPicker.LENSES (kept here so ui.tsx does not import the lens flow). The packages are
 *  hidden from listings (catalog/visibility), so they are read one by one like the lens flow does (same cached queries). */
const HANDLES = ['lens-addon-uv', 'lens-addon-blue-cut', 'lens-addon-gamers', 'lens-addon-night-driving'];

let value: number | null = null;
let pending: Promise<number | null> | null = null;
const subs = new Set<(n: number | null) => void>();

/** Lowest price above 0 among the lens packages, or null when none could be read. */
export const lowestLensPrice = (prices: number[]): number | null => {
  const ok = prices.filter((n) => Number.isFinite(n) && n > 0);
  return ok.length ? Math.min(...ok) : null;
};

const load = (): Promise<number | null> => {
  if (value != null) return Promise.resolve(value);
  if (!pending) {
    const lang = getLang() === 'ar' ? 'AR' : 'EN';
    pending = Promise.all(HANDLES.map((h) => fetchProduct(h, lang).catch(() => null)))
      .then((list) => lowestLensPrice(list.map((p) => {
        const v = p?.variants.find((x) => x.availableForSale) ?? p?.variants[0];
        return v ? Number(v.price.amount) : NaN;
      })))
      .catch(() => null)
      .then((n) => { value = n; if (n == null) pending = null; subs.forEach((f) => f(n)); return n; });
  }
  return pending;
};

/** Lowest lens package price, live from Shopify; null until loaded (the card hides the line meanwhile). */
export function useLensFrom(enabled = true): number | null {
  const [n, setN] = useState<number | null>(value);
  useEffect(() => {
    if (!enabled) return;
    subs.add(setN);
    void load().then((x) => { if (subs.has(setN)) setN(x); });
    return () => { subs.delete(setN); };
  }, [enabled]);
  return enabled ? n : null;
}
