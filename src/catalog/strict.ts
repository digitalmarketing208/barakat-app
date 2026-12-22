/**
 * Strict collection loading (WP-B), pure so it can be unit-tested without React Native.
 *
 * Exports:
 *  - isStrictCollection(collection?: string, strict?: boolean): boolean
 *  - loadListPage(a: ListArgs, deps: ListDeps): Promise<{ page: ListPage; fb: boolean }>
 *    strict + collection: only the collection fetcher is ever called; missing or empty gives an empty page, fb=false.
 *    otherwise: collection first, falling back to the search fetcher (the previous useProducts behaviour).
 */
import type { Product } from '../shopify';

export type ListPage = { products: Product[]; hasNext: boolean; cursor: string | null };
export type ListArgs = {
  query: string; collection?: string; strict?: boolean; reset: boolean; fallback: boolean;
  after: string | null; offset: number; first: number; cacheOnly: boolean;
};
export type ListDeps = {
  fetchCollection: (handle: string, o: { first: number; after: string | null; cacheOnly: boolean; offset?: number }) => Promise<ListPage>;
  fetchSearch: (o: { query?: string; first: number; after: string | null; cacheOnly: boolean; offset?: number }) => Promise<ListPage>;
};

export const isStrictCollection = (collection?: string, strict?: boolean): boolean =>
  !!strict && !!collection && collection !== 'products';

export async function loadListPage(a: ListArgs, deps: ListDeps): Promise<{ page: ListPage; fb: boolean }> {
  const offset = a.reset ? undefined : a.offset;
  if (isStrictCollection(a.collection, a.strict)) {
    // A cacheOnly miss throws (the caller ignores it and waits for the network); it never reaches the search fetcher.
    const page = await deps.fetchCollection(a.collection!, { first: a.first, after: a.after, cacheOnly: a.cacheOnly, offset });
    return { page, fb: false };
  }
  const useCol = !!a.collection && a.collection !== 'products' && !(a.fallback && !a.reset);
  let fb = a.reset ? false : a.fallback;
  let page: ListPage | null = useCol ? await deps.fetchCollection(a.collection!, { first: a.first, after: a.after, cacheOnly: a.cacheOnly, offset }) : null;
  // No such collection (or an empty one): fall back to the product search.
  if (!page || (a.reset && page.products.length === 0)) {
    if (a.reset) fb = true;
    page = await deps.fetchSearch({ query: a.query || undefined, first: a.first, after: a.after, cacheOnly: a.cacheOnly, offset });
  }
  return { page, fb };
}
