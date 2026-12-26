import { SHOPIFY, activeCountry, cacheScope, contentLang } from './config';
import { productCacheKey, queryCacheKey } from './country/keys';
import { ThrottleError, isThrottled, parseRetryAfter, withBackoff } from './net/backoff';
import { logError } from './boot/errorLog';
import { cacheGet, cacheHas, cacheWrite } from './offline';
import { isOffline, markSaved } from './net/status';
import { noteServerDate } from './offers/manifest';
import { visible, withHideQuery } from './catalog/visibility';
import { isLocalCursor, localCollectionProducts, localCollections, localProduct, localProducts } from './catalog-offline/local';

export type Money = { amount: string; currencyCode: string };
export type Variant = {
  id: string; title: string; availableForSale: boolean; quantityAvailable?: number | null;
  /** SL item code (used in the branch reserve message). */
  sku?: string | null;
  price: Money; compareAtPrice?: Money | null;
  selectedOptions: { name: string; value: string }[];
  image?: { url: string } | null;
};
export type Product = {
  id: string; handle: string; title: string; vendor: string; productType: string; tags: string[];
  availableForSale: boolean; description: string;
  featuredImage?: { url: string; altText?: string | null } | null;
  images: { url: string; altText?: string | null }[];
  priceRange: { minVariantPrice: Money; maxVariantPrice: Money };
  compareAtPriceRange?: { minVariantPrice: Money };
  options: { name: string; values: string[] }[];
  variants: Variant[];
  /** Lens width, bridge, temple in mm (custom.lens_width / bridge_width / temple_width), when all three are set. */
  mm?: [number, number, number];
};
export type Collection = { id: string; handle: string; title: string; image?: { url: string } | null };
export type Cart = {
  id: string; checkoutUrl: string; totalQuantity: number;
  /** Cart attributes (pickup choice: "Delivery method", "pickup_branch", "Pickup branch", "Branch service"). */
  attributes?: { key: string; value: string }[];
  cost: { subtotalAmount: Money; totalAmount: Money };
  /** Codes on the cart; `applicable` false = Shopify keeps it but it gives no discount on these items. */
  discountCodes?: { code: string; applicable: boolean }[];
  /** Cart-level discounts (order discounts from codes). */
  discountAllocations?: { discountedAmount: Money }[];
  /** Shopify cart warnings from the last change (e.g. quantity reduced to what is in stock). */
  warnings?: { code: string; message: string }[];
  lines: { id: string; quantity: number; attributes?: { key: string; value: string }[]; discountAllocations?: { discountedAmount: Money }[]; merchandise: { id: string; title: string; product: { title: string; handle: string; vendor?: string }; image?: { url: string } | null; price: Money } }[];
};

export class ShopifyConfigError extends Error {}

// Shopify CDN resize: serve small images in lists instead of full-size photos.
export const sized = (url: string | undefined | null, w: number) => {
  if (!url) return undefined;
  if (!url.includes('cdn.shopify.com') && !url.includes('/cdn/shop/')) return url;
  return url + (url.includes('?') ? '&' : '?') + `width=${w}`;
};

const endpoint = () => `https://${SHOPIFY.domain}/api/${SHOPIFY.apiVersion}/graphql.json`;

/** The request never got a usable answer (no connection, timeout, 5xx). Safe to retry later. */
export class NetworkError extends Error {}
/** Shopify kept throttling (HTTP 429 / GraphQL THROTTLED) after the retries; `retryAfterMs` is the server's last hint. */
export class ThrottledError extends NetworkError {
  constructor(msg: string, public retryAfterMs: number | null = null) { super(msg); }
}
/** Thrown by cache-only reads when nothing is saved for the request. */
export class CacheMiss extends Error {}

/**
 * Catalog reads: network (or disk cache) first; when that fails or misses, the offline catalog snapshot answers.
 * Offline, the snapshot is tried right after the disk cache so nothing waits for a network timeout.
 */
async function withLocal<T>(run: (cacheOnly: boolean) => Promise<T>, local: () => Promise<T | null>, cacheOnly?: boolean): Promise<T> {
  if (cacheOnly || isOffline()) {
    try { return await run(true); } catch (e) { const p = await local().catch(() => null); if (p) return p; if (cacheOnly) throw e; return run(false); }
  }
  try { return await run(false); } catch (e) { if (e instanceof ShopifyConfigError) throw e; const p = await local().catch(() => null); if (p) return p; throw e; }
}
/** Local cursors ("o:N") continue a local list; after a network list, `offset` (items already on screen) continues it. */
const localPos = (after: string | null | undefined, offset?: number) => ({ after: isLocalCursor(after) ? after : null, offset: !isLocalCursor(after) && after ? offset : undefined });

export type GqlOpts = {
  /** 'default': network first, saved copy when the network fails. 'only': saved copy, never the network. 'none': never read or write the cache. */
  cache?: 'default' | 'only' | 'none';
};

// @inContext(language, country): translated content and the country's prices / availability (each country is its own store).
const rewrite = (query: string) => query.replace(/^(\s*)(query|mutation)\s+(\w+)(\(([^)]*)\))?/, (_m, ws, kind, name, _p, args) =>
  `${ws}${kind} ${name}(${args ? args + ', ' : ''}$language: LanguageCode, $country: CountryCode) @inContext(language: $language, country: $country)`);

let versionWarned = false;
/** Retries after a throttle (429 / THROTTLED): ~0.6s, 1.2s, 2.4s with jitter, longer when Shopify sends Retry-After. */
const THROTTLE_RETRIES = 3;
async function post(body: string, variables: Record<string, unknown>, timeoutMs: number) {
  try { return await withBackoff(() => postOnce(body, variables, timeoutMs), { retries: THROTTLE_RETRIES, baseMs: 600, capMs: 8000 }); }
  catch (e) { if (e instanceof ThrottleError) throw new ThrottledError(e.message, e.retryAfterMs); throw e; } // callers then fall back to cache
}
async function postOnce(body: string, variables: Record<string, unknown>, timeoutMs: number) {
  // Manual timeout: AbortSignal.timeout() is not available on every React Native runtime.
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(endpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': SHOPIFY.token },
      body: JSON.stringify({ query: body, variables }),
      signal: ctl.signal,
    });
    noteServerDate(res.headers.get('date'));
    // Shopify silently serves an older version when ours is unsupported; record it so it shows in the error log.
    const served = res.headers.get('x-shopify-api-version');
    if (served && served !== SHOPIFY.apiVersion && !versionWarned) { versionWarned = true; logError(new Error(`Shopify API ${SHOPIFY.apiVersion} requested, ${served} served`), 'shopify.version'); }
    if (res.status === 429) throw new ThrottleError('Shopify 429', parseRetryAfter(res.headers.get('retry-after')));
    if (res.status >= 500) throw new NetworkError(`Shopify ${res.status}`);
    if (!res.ok) throw new Error(`Shopify ${res.status}`);
    const json = await res.json();
    if (isThrottled(json)) throw new ThrottleError('Shopify THROTTLED', parseRetryAfter(res.headers.get('retry-after')));
    return json;
  } catch (e) {
    if (e instanceof ThrottleError || e instanceof NetworkError || (e instanceof Error && /^Shopify \d/.test(e.message))) throw e;
    throw new NetworkError(e instanceof Error ? e.message : 'network'); // fetch failed, aborted or body unreadable
  } finally { clearTimeout(timer); }
}

const inflight = new Map<string, Promise<unknown>>();

/** Turns every `options[].optionValues[{name}]` in a response into the `values: string[]` shape the app uses. */
function normOptions(node: unknown): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) { node.forEach(normOptions); return; }
  const o = node as Record<string, unknown>;
  if (Array.isArray(o.options)) {
    for (const opt of o.options as Record<string, unknown>[]) {
      if (opt && Array.isArray(opt.optionValues)) { opt.values = (opt.optionValues as { name: string }[]).map((v) => v.name); delete opt.optionValues; }
    }
  }
  for (const k in o) if (k !== 'options') normOptions(o[k]);
}

export async function gql<T>(query: string, variables?: Record<string, unknown>, lang: 'AR' | 'EN' = 'EN', opts: GqlOpts = {}): Promise<T> {
  if (!SHOPIFY.token) throw new ShopifyConfigError('missing token');
  // @inContext(language) returns Arabic or English content from Shopify (Translate & Adapt / Markets).
  // Product.options.values is deprecated: ask for optionValues and map back (see normOptions) so callers keep `values`.
  const q = rewrite(query).replace(/options\s*\{\s*name\s+values\s*\}/g, 'options { name optionValues { name } }');
  const mode = opts.cache ?? 'default';
  // Read-only catalog queries are cached on disk; mutations and cart queries never are.
  const cacheable = mode !== 'none' && /^\s*query\b/.test(q) && !/^\s*query\s+\w*cart/i.test(q);
  // Scoped per store (country): the same query against the Saudi and the UAE store are different cache entries.
  const ckey = queryCacheKey(cacheScope(), q, variables, lang);
  if (mode === 'only') {
    const hit = cacheable ? await cacheGet<T>(ckey) : null;
    if (!hit) throw new CacheMiss('not cached');
    return hit.data;
  }
  const live = async (): Promise<T> => {
    const saved = cacheable && cacheHas(ckey);
    // Known to be offline: answer from disk at once instead of waiting for a timeout.
    if (saved && isOffline()) { const hit = await cacheGet<T>(ckey); if (hit) { markSaved(true); return hit.data; } }
    try {
      const vars = { ...variables, language: lang, country: activeCountry() };
      // With a saved copy to fall back on, give up on a slow network sooner.
      const ms = saved ? 7000 : 12000;
      let json = await post(q, vars, ms);
      // If the token lacks the inventory scope, retry without stock counts instead of failing the whole screen.
      if (json.errors && JSON.stringify(json.errors).includes('quantityAvailable')) {
        json = await post(q.replace(/quantityAvailable/g, ''), vars, ms);
      }
      if (json.errors) throw new Error(json.errors.map((e: { message: string }) => e.message).join('; '));
      normOptions(json.data);
      if (cacheable) { cacheWrite(ckey, json.data); markSaved(false); }
      return json.data as T;
    } catch (e) {
      if (cacheable) { const hit = await cacheGet<T>(ckey); if (hit) { markSaved(true); return hit.data; } }
      throw e;
    }
  };
  if (!cacheable) return live();
  // Identical requests in flight (e.g. launch prefetch + the screen itself) share one network call.
  const running = inflight.get(ckey) as Promise<T> | undefined;
  if (running) return running;
  const p = live().finally(() => { inflight.delete(ckey); });
  inflight.set(ckey, p);
  return p;
}

export const __test = { rewrite };
/** Disk-cache key of a full product (shared with product/api.ts, which seeds it from the product-page query). */
export const productKey = (handle: string, lang: 'AR' | 'EN') => productCacheKey(cacheScope(), handle, lang);

// Every variant seen this session, so the cart can show a line (title, image, price) for an item added while offline.
export type VariantInfo = Cart['lines'][number]['merchandise'];
const variantIndex = new Map<string, VariantInfo>();
const remember = (p: Product): Product => {
  if (variantIndex.size > 6000) variantIndex.clear();
  for (const v of p.variants) {
    variantIndex.set(v.id, { id: v.id, title: v.title, product: { title: p.title, handle: p.handle }, image: v.image ?? (p.featuredImage ? { url: p.featuredImage.url } : null), price: v.price });
  }
  return p;
};
export const variantInfo = (variantId: string): VariantInfo | undefined => variantIndex.get(variantId);

const VARIANT_FIELDS = `
    id title sku availableForSale quantityAvailable
    price { amount currencyCode } compareAtPrice { amount currencyCode }
    selectedOptions { name value } image { url }`;
const PRODUCT_FIELDS = `
  id handle title vendor productType tags availableForSale description
  featuredImage { url altText }
  images(first: 8) { nodes { url altText } }
  priceRange { minVariantPrice { amount currencyCode } maxVariantPrice { amount currencyCode } }
  compareAtPriceRange { minVariantPrice { amount currencyCode } }
  options { name values }
  variants(first: 250) { nodes { ${VARIANT_FIELDS} } pageInfo { hasNextPage endCursor } }`;

const CARD_FIELDS = `
  id handle title vendor productType tags availableForSale
  featuredImage { url altText }
  priceRange { minVariantPrice { amount currencyCode } maxVariantPrice { amount currencyCode } }
  compareAtPriceRange { minVariantPrice { amount currencyCode } }
  options { name values }
  mmL: metafield(namespace: "custom", key: "lens_width") { value } mmB: metafield(namespace: "custom", key: "bridge_width") { value } mmT: metafield(namespace: "custom", key: "temple_width") { value }
  variants(first: 6) { nodes { id title availableForSale price { amount currencyCode } compareAtPrice { amount currencyCode } selectedOptions { name value } } }`;
type MmField = { value: string } | null | undefined;
type RawCard = Omit<Product, 'images' | 'variants' | 'description' | 'mm'> & { variants: { nodes: Variant[] }; mmL?: MmField; mmB?: MmField; mmT?: MmField };
/** Three positive millimetre values, or undefined. Pure, exported for tests. */
export const mmOf = (l: MmField, b: MmField, t: MmField): [number, number, number] | undefined => {
  const n = [l, b, t].map((f) => Math.round(parseFloat(String(f?.value ?? '').replace(/[^\d.]/g, ''))));
  return n.every((v) => Number.isFinite(v) && v > 0 && v < 200) ? (n as [number, number, number]) : undefined;
};
const shapeCard = ({ mmL, mmB, mmT, ...p }: RawCard): Product => remember({ ...p, mm: mmOf(mmL, mmB, mmT), description: '', images: p.featuredImage ? [p.featuredImage] : [], variants: p.variants.nodes });

type RawProduct = Omit<Product, 'images' | 'variants'> & { images: { nodes: Product['images'] }; variants: { nodes: Variant[]; pageInfo?: { hasNextPage: boolean; endCursor: string | null } } };
const shape = (p: RawProduct): Product => ({ ...p, images: p.images.nodes, variants: p.variants.nodes });

export type SortKey = 'BEST_SELLING' | 'CREATED_AT' | 'PRICE';

export async function fetchProducts(opts: {
  query?: string; first?: number; after?: string | null; sort?: SortKey; reverse?: boolean; lang?: 'AR' | 'EN';
  /** Read the saved copy only (instant, no network); throws CacheMiss when nothing is saved. */
  cacheOnly?: boolean;
  /** Items already shown; lets the offline catalog continue a list that began from the network. */
  offset?: number;
}): Promise<{ products: Product[]; hasNext: boolean; cursor: string | null }> {
  return withLocal((cacheOnly) => fetchProductsNet({ ...opts, cacheOnly }),
    () => (opts.after && !isLocalCursor(opts.after) && !opts.offset ? Promise.resolve(null) : localProducts(opts.lang ?? 'EN', { query: opts.query, first: opts.first ?? 20, sort: opts.sort, reverse: opts.reverse, ...localPos(opts.after, opts.offset) })),
    opts.cacheOnly);
}
async function fetchProductsNet(opts: Parameters<typeof fetchProducts>[0]): Promise<{ products: Product[]; hasNext: boolean; cursor: string | null }> {
  const data = await gql<{ products: { nodes: RawCard[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } } }>(
    `query Products($query: String, $first: Int!, $after: String, $sort: ProductSortKeys, $reverse: Boolean) {
      products(query: $query, first: $first, after: $after, sortKey: $sort, reverse: $reverse) {
        nodes { ${CARD_FIELDS} } pageInfo { hasNextPage endCursor }
      } }`,
    { query: withHideQuery(opts.query), first: opts.first ?? 20, after: opts.after ?? null, sort: opts.sort ?? 'BEST_SELLING', reverse: opts.reverse ?? false },
    opts.lang, { cache: opts.cacheOnly ? 'only' : 'default' },
  );
  return { products: visible(data.products.nodes.map(shapeCard)), hasNext: data.products.pageInfo.hasNextPage, cursor: data.products.pageInfo.endCursor };
}

// Products in a collection, in the order the website shows them (collection's own sort).
export async function fetchCollectionProducts(handle: string, opts: { first?: number; after?: string | null; lang?: 'AR' | 'EN'; cacheOnly?: boolean; offset?: number } = {}):
  Promise<{ products: Product[]; hasNext: boolean; cursor: string | null }> {
  return withLocal((cacheOnly) => fetchCollectionProductsNet(handle, { ...opts, cacheOnly }),
    () => (opts.after && !isLocalCursor(opts.after) && !opts.offset ? Promise.resolve(null) : localCollectionProducts(opts.lang ?? 'EN', handle, { first: opts.first ?? 20, ...localPos(opts.after, opts.offset) })),
    opts.cacheOnly);
}
async function fetchCollectionProductsNet(handle: string, opts: { first?: number; after?: string | null; lang?: 'AR' | 'EN'; cacheOnly?: boolean }):
  Promise<{ products: Product[]; hasNext: boolean; cursor: string | null }> {
  const data = await gql<{ collection: { products: { nodes: RawCard[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } } } | null }>(
    `query ColProducts($handle: String!, $first: Int!, $after: String) {
      collection(handle: $handle) { products(first: $first, after: $after, filters: [{ available: true }]) {
        nodes { ${CARD_FIELDS} } pageInfo { hasNextPage endCursor } } } }`,
    { handle, first: opts.first ?? 20, after: opts.after ?? null }, opts.lang, { cache: opts.cacheOnly ? 'only' : 'default' });
  if (!data.collection) return { products: [], hasNext: false, cursor: null };
  const c = data.collection.products;
  return { products: visible(c.nodes.map(shapeCard)), hasNext: c.pageInfo.hasNextPage, cursor: c.pageInfo.endCursor };
}

/** A product opened again within this window is served from disk without a request (back/forward, wishlist, lens picker). */
const PRODUCT_FRESH_MS = 2 * 60 * 1000;

export async function fetchProduct(handle: string, lang: 'AR' | 'EN' = 'EN', opts: { cacheOnly?: boolean; fresh?: boolean } = {}): Promise<Product | null> {
  if (!SHOPIFY.token) throw new ShopifyConfigError('missing token');
  // The fully assembled product (all variant pages) is saved as ONE record, so an offline read is always complete.
  const key = productKey(handle, lang);
  const saved = cacheHas(key) ? await cacheGet<Product>(key) : null;
  if (opts.cacheOnly) {
    if (saved) return remember(saved.data);
    const p = await localProduct(lang, handle).catch(() => null); // partial product from the offline catalog
    if (p) return remember(p);
    throw new CacheMiss('not cached');
  }
  if (!saved && isOffline()) { const p = await localProduct(lang, handle).catch(() => null); if (p) { markSaved(true); return remember(p); } }
  if (saved && (isOffline() || (!opts.fresh && Date.now() - saved.at < PRODUCT_FRESH_MS))) {
    if (isOffline()) markSaved(true);
    return remember(saved.data);
  }
  const running = inflight.get(key) as Promise<Product | null | undefined> | undefined;
  if (running) { const r = await running.catch(() => undefined); if (r !== undefined) return r; }
  const live = async (): Promise<Product | null> => {
    try {
      const data = await gql<{ product: RawProduct | null }>(
        `query One($handle: String!) { product(handle: $handle) { ${PRODUCT_FIELDS} } }`, { handle }, lang, { cache: 'none' });
      if (!data.product) return null;
      const p = shape(data.product);
      // Large lens products have 250+ variants (every power, left and right eye): page through them all.
      let pi = data.product.variants.pageInfo;
      while (pi?.hasNextPage && p.variants.length < 2000) {
        const more = await gql<{ product: { variants: { nodes: Variant[]; pageInfo: { hasNextPage: boolean; endCursor: string | null } } } | null }>(
          `query MoreVariants($handle: String!, $after: String) { product(handle: $handle) { variants(first: 250, after: $after) { nodes { ${VARIANT_FIELDS} } pageInfo { hasNextPage endCursor } } } }`,
          { handle, after: pi.endCursor }, lang, { cache: 'none' });
        if (!more.product) break;
        p.variants.push(...more.product.variants.nodes);
        pi = more.product.variants.pageInfo;
      }
      cacheWrite(key, p);
      markSaved(false);
      return remember(p);
    } catch (e) {
      // Any page failing falls back to the last complete saved product.
      if (saved && !(e instanceof ShopifyConfigError)) { markSaved(true); return remember(saved.data); }
      if (!(e instanceof ShopifyConfigError)) { const p = await localProduct(lang, handle).catch(() => null); if (p) { markSaved(true); return remember(p); } }
      throw e;
    }
  };
  const job = live().finally(() => { inflight.delete(key); });
  inflight.set(key, job);
  return job;
}

/** Product fields of a full product page (product/api.ts reuses them in the aliased product-page query). */
export const FULL_PRODUCT_FIELDS = PRODUCT_FIELDS;
export type RawFullProduct = RawProduct;
/**
 * Saves a complete product that arrived inside another (aliased) query, exactly as fetchProduct would have.
 * Returns null when it is incomplete (more variant pages): fetchProduct then pages through it itself.
 */
export function seedProduct(handle: string, lang: 'AR' | 'EN', raw: RawProduct | null | undefined): Product | null {
  if (!raw || raw.variants.pageInfo?.hasNextPage) return null;
  const p = shape(raw);
  cacheWrite(productKey(handle, lang), p);
  return remember(p);
}
/**
 * Lets fetchProduct(handle, lang) join a request already running elsewhere (the product-page query) instead of sending its own.
 * The job resolves `undefined` when it could not answer (failed / incomplete): fetchProduct then makes its own request.
 */
export function adoptProduct(handle: string, lang: 'AR' | 'EN', job: Promise<Product | null | undefined>) {
  const key = productKey(handle, lang);
  if (inflight.has(key)) return;
  const p = job.finally(() => { if (inflight.get(key) === p) inflight.delete(key); });
  inflight.set(key, p);
}

export async function fetchCollections(lang?: 'AR' | 'EN', opts: { cacheOnly?: boolean } = {}): Promise<Collection[]> {
  return withLocal((cacheOnly) => fetchCollectionsNet(lang, { cacheOnly }), async () => (await localCollections(lang ?? 'EN'))?.slice(0, 30) ?? null, opts.cacheOnly);
}
async function fetchCollectionsNet(lang?: 'AR' | 'EN', opts: { cacheOnly?: boolean } = {}): Promise<Collection[]> {
  const data = await gql<{ collections: { nodes: Collection[] } }>(
    `query Cols { collections(first: 30, sortKey: UPDATED_AT, reverse: true) { nodes { id handle title image { url } } } }`, undefined, lang,
    { cache: opts.cacheOnly ? 'only' : 'default' });
  return data.collections.nodes;
}

const CART_FIELDS = `
  id checkoutUrl totalQuantity attributes { key value }
  cost { subtotalAmount { amount currencyCode } totalAmount { amount currencyCode } }
  discountCodes { code applicable }
  discountAllocations { discountedAmount { amount currencyCode } }
  lines(first: 100) { nodes { id quantity attributes { key value } discountAllocations { discountedAmount { amount currencyCode } } merchandise { ... on ProductVariant {
    id title image { url } price { amount currencyCode } product { title handle vendor } } } } }`;
type RawCart = Omit<Cart, 'lines'> & { lines: { nodes: Cart['lines'] } };
const shapeCart = (c: RawCart): Cart => ({ ...c, lines: c.lines.nodes });
const ERRS = 'userErrors { message } warnings { code message }';
type Mut = { cart: RawCart | null; userErrors: { message: string }[]; warnings?: { code: string; message: string }[] };
/** Shopify's own message is thrown so the screen can show it (e.g. sold out); warnings ride along on the cart. */
const fromMut = (m: Mut, goneIfNull = false): Cart => {
  if (!m.cart && goneIfNull) throw new Error(CART_GONE); // expired or already checked out
  if (m.userErrors.length) throw new Error(m.userErrors[0].message);
  if (!m.cart) throw new Error('Shopify returned no cart');
  return { ...shapeCart(m.cart), warnings: m.warnings?.length ? m.warnings : undefined };
};

export async function cartCreate(variantId: string, quantity = 1): Promise<Cart> {
  const d = await gql<{ cartCreate: Mut }>(
    `mutation Create($lines: [CartLineInput!], $buyer: CartBuyerIdentityInput) { cartCreate(input: { lines: $lines, buyerIdentity: $buyer }) { cart { ${CART_FIELDS} } ${ERRS} } }`,
    { lines: [{ merchandiseId: variantId, quantity }], buyer: { countryCode: activeCountry() } }, contentLang());
  return fromMut(d.cartCreate);
}
export async function cartAdd(cartId: string, variantId: string, quantity = 1): Promise<Cart> {
  const d = await gql<{ cartLinesAdd: Mut }>(
    `mutation Add($cartId: ID!, $lines: [CartLineInput!]!) { cartLinesAdd(cartId: $cartId, lines: $lines) { cart { ${CART_FIELDS} } ${ERRS} } }`,
    { cartId, lines: [{ merchandiseId: variantId, quantity }] }, contentLang());
  return fromMut(d.cartLinesAdd);
}
export type NewLine = { variantId: string; quantity: number; attributes?: { key: string; value: string }[] };
const toInput = (l: NewLine) => ({ merchandiseId: l.variantId, quantity: l.quantity, attributes: l.attributes });
export async function cartCreateLines(lines: NewLine[]): Promise<Cart> {
  const d = await gql<{ cartCreate: Mut }>(
    `mutation Create($lines: [CartLineInput!], $buyer: CartBuyerIdentityInput) { cartCreate(input: { lines: $lines, buyerIdentity: $buyer }) { cart { ${CART_FIELDS} } ${ERRS} } }`,
    { lines: lines.map(toInput), buyer: { countryCode: activeCountry() } }, contentLang());
  return fromMut(d.cartCreate);
}
export async function cartAddLines(cartId: string, lines: NewLine[]): Promise<Cart> {
  const d = await gql<{ cartLinesAdd: Mut }>(
    `mutation Add($cartId: ID!, $lines: [CartLineInput!]!) { cartLinesAdd(cartId: $cartId, lines: $lines) { cart { ${CART_FIELDS} } ${ERRS} } }`,
    { cartId, lines: lines.map(toInput) }, contentLang());
  return fromMut(d.cartLinesAdd);
}
/** Message thrown when Shopify no longer has the cart (net/cartOps treats it as an empty cart). */
export const CART_GONE = 'cart does not exist';
export async function cartUpdate(cartId: string, lineId: string, quantity: number): Promise<Cart> {
  const d = await gql<{ cartLinesUpdate: Mut }>(
    `mutation Upd($cartId: ID!, $lines: [CartLineUpdateInput!]!) { cartLinesUpdate(cartId: $cartId, lines: $lines) { cart { ${CART_FIELDS} } ${ERRS} } }`,
    { cartId, lines: [{ id: lineId, quantity }] }, contentLang());
  return fromMut(d.cartLinesUpdate, true);
}
export async function cartRemove(cartId: string, lineId: string): Promise<Cart> {
  const d = await gql<{ cartLinesRemove: Mut }>(
    `mutation Rem($cartId: ID!, $lineIds: [ID!]!) { cartLinesRemove(cartId: $cartId, lineIds: $lineIds) { cart { ${CART_FIELDS} } ${ERRS} } }`,
    { cartId, lineIds: [lineId] }, contentLang());
  return fromMut(d.cartLinesRemove, true);
}
/**
 * Replaces the cart's discount codes (Storefront cartDiscountCodesUpdate; the list REPLACES the old one, [] clears).
 * Returns the updated cart plus how many userErrors Shopify reported; network failures throw NetworkError.
 */
export async function cartCodesUpdate(cartId: string, codes: string[]): Promise<{ cart: Cart; errors: number }> {
  const d = await gql<{ cartDiscountCodesUpdate: { cart: RawCart | null; userErrors: { message: string }[] } }>(
    `mutation CodesUpdate($cartId: ID!, $codes: [String!]!) { cartDiscountCodesUpdate(cartId: $cartId, discountCodes: $codes) {
      cart { ${CART_FIELDS} } ${ERRS} } }`,
    { cartId, codes }, contentLang());
  const r = d.cartDiscountCodesUpdate;
  if (!r.cart) throw new Error(r.userErrors.length ? r.userErrors[0].message : CART_GONE);
  return { cart: shapeCart(r.cart), errors: r.userErrors.length };
}
/** Replaces the cart's attributes (Storefront cartAttributesUpdate: the list given REPLACES the old one). */
export async function cartAttributesUpdate(cartId: string, attributes: { key: string; value: string }[]): Promise<Cart> {
  const d = await gql<{ cartAttributesUpdate: Mut }>(
    `mutation AttrUpdate($cartId: ID!, $attributes: [AttributeInput!]!) { cartAttributesUpdate(cartId: $cartId, attributes: $attributes) { cart { ${CART_FIELDS} } ${ERRS} } }`,
    { cartId, attributes }, contentLang());
  return fromMut(d.cartAttributesUpdate, true);
}
/** Sets a line's attributes (the list REPLACES the line's old attributes). */
export async function cartLineAttrs(cartId: string, lineId: string, quantity: number, attributes: { key: string; value: string }[]): Promise<Cart> {
  const d = await gql<{ cartLinesUpdate: Mut }>(
    `mutation LineAttrs($cartId: ID!, $lines: [CartLineUpdateInput!]!) { cartLinesUpdate(cartId: $cartId, lines: $lines) { cart { ${CART_FIELDS} } ${ERRS} } }`,
    { cartId, lines: [{ id: lineId, quantity, attributes }] }, contentLang());
  return fromMut(d.cartLinesUpdate, true);
}
export async function cartGet(cartId: string): Promise<Cart | null> {
  const d = await gql<{ cart: RawCart | null }>(`query GetCart($cartId: ID!) { cart(id: $cartId) { ${CART_FIELDS} } }`, { cartId }, contentLang(), { cache: 'none' });
  return d.cart ? shapeCart(d.cart) : null;
}

export const money = (m: { amount: string }) => {
  const n = Number(m.amount);
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
};
