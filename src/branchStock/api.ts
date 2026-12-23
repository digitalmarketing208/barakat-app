// Storefront reads for branch stock and the "Try it in branch" feed. Never throw: null = no data (the UI then falls back
// to "confirm on WhatsApp 800 124 8882"). The metafields must have Storefront access (Shopify admin > Settings > Custom data):
// product barakat.branch_stock and shop barakat.try_in_branch. Without it Storefront returns null and the fallback shows.
import { useEffect, useState } from 'react';
import { gql } from '../shopify';
import { StockMap, TryFeed, parseTryFeed, variantStock } from './data';

export type ProductStock = Record<string, StockMap | null>; // variant id -> bands

const memo = new Map<string, { at: number; job: Promise<ProductStock | null> }>();
const TTL = 5 * 60 * 1000;

export function fetchBranchStock(handle: string): Promise<ProductStock | null> {
  const hit = memo.get(handle);
  if (hit && Date.now() - hit.at < TTL) return hit.job;
  const job = gql<{ product: { metafield: { value: string } | null; variants: { nodes: { id: string; sku: string | null; metafield: { value: string } | null }[] } } | null }>(
    `query BranchStock($handle: String!) { product(handle: $handle) {
      metafield(namespace: "barakat", key: "branch_stock") { value }
      variants(first: 250) { nodes { id sku metafield(namespace: "barakat", key: "branch_stock") { value } } } } }`,
    { handle }, 'EN', { cache: 'none' })
    .then((d) => {
      if (!d.product) return null;
      const pm = d.product.metafield?.value ?? null;
      const out: ProductStock = {};
      let any = false;
      for (const v of d.product.variants.nodes) {
        const m = variantStock(pm, { sku: v.sku, meta: v.metafield?.value });
        out[v.id] = m; if (m) any = true;
      }
      return any ? out : null;
    })
    .catch(() => null);
  memo.set(handle, { at: Date.now(), job });
  if (memo.size > 40) memo.delete(memo.keys().next().value as string);
  return job;
}

/** Branch stock of a product (null while loading or when there is none). */
export function useProductStock(handle: string | undefined): { stock: ProductStock | null; loading: boolean } {
  const [st, setSt] = useState<{ h?: string; stock: ProductStock | null; loading: boolean }>({ stock: null, loading: true });
  useEffect(() => {
    if (!handle) return;
    let alive = true;
    fetchBranchStock(handle).then((stock) => { if (alive) setSt({ h: handle, stock, loading: false }); });
    return () => { alive = false; };
  }, [handle]);
  return st.h === handle ? { stock: st.stock, loading: st.loading } : { stock: null, loading: !!handle };
}

/** Stock maps for cart lines (merchandise ids), one request per product handle. */
export async function fetchCartStock(lines: { handle: string; variantId: string }[]): Promise<(StockMap | null)[]> {
  const handles = [...new Set(lines.map((l) => l.handle))].slice(0, 20);
  const byHandle = new Map(await Promise.all(handles.map(async (h) => [h, await fetchBranchStock(h)] as const)));
  return lines.map((l) => byHandle.get(l.handle)?.[l.variantId] ?? null);
}

export async function fetchTryFeed(): Promise<TryFeed | null> {
  try {
    const d = await gql<{ shop: { metafield: { value: string } | null } }>(
      `query TryInBranch { shop { metafield(namespace: "barakat", key: "try_in_branch") { value } } }`, {}, 'EN');
    return parseTryFeed(d.shop.metafield?.value ?? null);
  } catch { return null; }
}
