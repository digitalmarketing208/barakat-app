// Pure helpers for the free-delivery gap (F6): no React, so they can be unit tested.
export type Priced = { price: number };

/** Amount still missing for free delivery (0 when reached or no threshold). */
export const gapAmount = (subtotal: number, threshold: number) => (threshold > 0 ? Math.max(0, Math.ceil(threshold - subtotal)) : 0);

/**
 * Orders upsells so the items that close the gap come first (cheapest of those first),
 * then the cheaper ones that do not. Stable for equal prices. At or over the threshold: unchanged.
 */
export function sortForGap<T>(items: T[], price: (x: T) => number, gap: number): T[] {
  if (gap <= 0) return items;
  const indexed = items.map((x, i) => ({ x, i, p: price(x) }));
  const closes = (p: number) => p >= gap;
  return indexed
    .sort((a, b) => {
      const ca = closes(a.p), cb = closes(b.p);
      if (ca !== cb) return ca ? -1 : 1;
      if (ca) return a.p - b.p || a.i - b.i;
      return b.p - a.p || a.i - b.i; // none closes it: the closest first
    })
    .map((r) => r.x);
}
