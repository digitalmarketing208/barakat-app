// Lowest lens package price ("lenses from …") for product cards: one tagged Storefront query, shared by every card.
import { useEffect, useState } from 'react';
import { fetchProducts } from './shopify';
import { getLang } from './i18n';

/** Same tag as LensPicker.LENS_TAG (kept here so ui.tsx does not import the lens flow). */
const TAG = 'app-lens-addon';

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
    pending = fetchProducts({ query: `tag:${TAG}`, first: 20, lang: getLang() === 'ar' ? 'AR' : 'EN' })
      .then(({ products }) => lowestLensPrice(products.filter((p) => p.availableForSale !== false).map((p) => Number(p.priceRange.minVariantPrice.amount))))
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
