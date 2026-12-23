import { CONTACT } from '../config';
// Storefront calls used only by the product / cart / wishlist experience.
// NOTE: gql() disk-caches any query whose text does not contain the word "cart"; keep read queries free of it.
import { FULL_PRODUCT_FIELDS, Product, RawFullProduct, Variant, adoptProduct, fetchProducts, gql, mmOf, seedProduct } from '../shopify';
import { isOffline } from '../net/status';
import type { RawMeta } from './fit';
import { visible } from '../catalog/visibility';

/**
 * WP-B additions: fetchSimilar(product, lang, limit?) returns siblings first (same collection, then same vendor),
 * then the same product type; every result passes visible(). fetchCards and fetchUpsells also drop internal products.
 */

type L = 'AR' | 'EN';

const CARD = `
  id handle title vendor productType tags availableForSale
  featuredImage { url altText }
  priceRange { minVariantPrice { amount currencyCode } maxVariantPrice { amount currencyCode } }
  compareAtPriceRange { minVariantPrice { amount currencyCode } }
  options { name values }
  mmL: metafield(namespace: "custom", key: "lens_width") { value } mmB: metafield(namespace: "custom", key: "bridge_width") { value } mmT: metafield(namespace: "custom", key: "temple_width") { value }
  variants(first: 6) { nodes { id title availableForSale price { amount currencyCode } compareAtPrice { amount currencyCode } selectedOptions { name value } } }`;
type Mm = { value: string } | null;
type RawCard = Omit<Product, 'images' | 'variants' | 'description' | 'mm'> & { variants: { nodes: Variant[] }; mmL?: Mm; mmB?: Mm; mmT?: Mm };
const shape = ({ mmL, mmB, mmT, ...p }: RawCard): Product => ({ ...p, mm: mmOf(mmL, mmB, mmT), description: '', images: p.featuredImage ? [p.featuredImage] : [], variants: p.variants.nodes });

const META_IDS = [
  ...['lens_width', 'temple_width', 'bridge_width', 'fit', 'promo_message'].map((key) => ({ namespace: 'custom', key })),
  ...['rating', 'rating_count'].map((key) => ({ namespace: 'reviews', key })),
];

export type Extras = { metafields: RawMeta[]; collections: string[]; promo?: string; rating?: { value: number; count: number } };

const ratingOf = (ms: RawMeta[]): Extras['rating'] => {
  const r = ms.find((m) => m.namespace === 'reviews' && m.key === 'rating')?.value;
  if (!r) return undefined;
  let v = NaN;
  try { const j = JSON.parse(r) as { value?: unknown }; v = Number(j && typeof j === 'object' ? j.value : j); } catch { v = Number(r); }
  if (!Number.isFinite(v) || v <= 0 || v > 5) return undefined;
  const c = Number(ms.find((m) => m.namespace === 'reviews' && m.key === 'rating_count')?.value);
  return { value: Math.round(v * 10) / 10, count: Number.isFinite(c) && c > 0 ? c : 0 };
};

const extrasOf = (raw: { metafields: (RawMeta | null)[]; collections: { nodes: { handle: string }[] } }): Extras => {
  const metafields = raw.metafields.filter((m): m is RawMeta => !!m?.value);
  const promo = metafields.find((m) => m.namespace === 'custom' && m.key === 'promo_message')?.value.trim();
  return { metafields, collections: raw.collections.nodes.map((c) => c.handle), promo: promo || undefined, rating: ratingOf(metafields) };
};

// ---- product page: ONE aliased Storefront request ----
// Opening a product used to send ~5-8 requests to the same store (product, extras, 4 lens add-ons, recently viewed cards).
// primeProductPage sends them as one aliased query; fetchProduct / fetchExtras / fetchCards / the lens picker then
// pick their part up from it (in-flight join + the usual disk cache) instead of asking again.
const PRIME_TTL_MS = 2 * 60 * 1000;
const primed = new Map<string, number>();
const ADDONS_TTL_MS = 30 * 60 * 1000;
const addonsAt: Partial<Record<L, number>> = {};
const extrasMemo = new Map<string, { at: number; job: Promise<Extras | null> }>();
const cardsMemo = new Map<string, { at: number; job: Promise<Product[] | null> }>();
const cardsKey = (handles: string[], lang: L) => `${lang}|${handles.join(',')}`;
const fresh = (at: number) => Date.now() - at < PRIME_TTL_MS;
const safeHandle = (h: string) => !!h && !/["\\\s]/.test(h);

type PageRes = Record<string, (RawFullProduct & { metafields?: (RawMeta | null)[]; collections?: { nodes: { handle: string }[] } }) | RawCard | null>;

/**
 * Lens add-ons have a handful of variants: ask for 20 instead of 250 (Storefront query cost scales with `first`).
 * An add-on with more still has hasNextPage set, so seedProduct refuses it and fetchProduct pages through it itself.
 */
export const ADDON_VARIANTS = 20;
const ADDON_PRODUCT_FIELDS = FULL_PRODUCT_FIELDS.replace('variants(first: 250)', `variants(first: ${ADDON_VARIANTS})`);

/** Builds the aliased product-page query (exported for tests). */
export function productPageQuery(addons: number, recent: number): string {
  const vars = ['$handle: String!', '$ids: [HasMetafieldsIdentifier!]!',
    ...Array.from({ length: addons }, (_v, i) => `$a${i}: String!`), ...Array.from({ length: recent }, (_v, i) => `$r${i}: String!`)];
  return `query ProductPage(${vars.join(', ')}) {
    main: product(handle: $handle) { ${FULL_PRODUCT_FIELDS} metafields(identifiers: $ids) { namespace key value } collections(first: 4) { nodes { handle } } }
    ${Array.from({ length: addons }, (_v, i) => `a${i}: product(handle: $a${i}) { ${ADDON_PRODUCT_FIELDS} }`).join('\n')}
    ${Array.from({ length: recent }, (_v, i) => `r${i}: product(handle: $r${i}) { ${CARD} }`).join('\n')} }`;
}

/**
 * Starts the single product-page request. Call it before fetchProduct / fetchExtras for the same page.
 * Never throws; offline (or within 2 minutes of the last prime) it does nothing and every part loads the old way.
 */
export function primeProductPage(handle: string, lang: L, opts: { addons?: string[]; recent?: string[] } = {}): void {
  if (!safeHandle(handle) || isOffline()) return;
  const pk = `${lang}|${handle}`;
  const last = primed.get(pk);
  if (last && fresh(last)) return;
  primed.set(pk, Date.now());
  if (primed.size > 60) primed.delete(primed.keys().next().value as string);
  // Lens add-ons are the same on every frame page: send them at most every 30 minutes (the lens picker keeps them).
  const sendAddons = !addonsAt[lang] || Date.now() - addonsAt[lang]! > ADDONS_TTL_MS;
  const addons = sendAddons ? (opts.addons ?? []).filter((h) => safeHandle(h) && h !== handle).slice(0, 6) : [];
  if (addons.length) addonsAt[lang] = Date.now();
  const recent = (opts.recent ?? []).filter(safeHandle).slice(0, 12);
  const vars: Record<string, unknown> = { handle, ids: META_IDS };
  addons.forEach((h, i) => { vars[`a${i}`] = h; });
  recent.forEach((h, i) => { vars[`r${i}`] = h; });
  const req = gql<PageRes>(productPageQuery(addons.length, recent.length), vars, lang, { cache: 'none' });
  const part = <T>(f: (d: PageRes) => T): Promise<T | undefined> => req.then(f).catch(() => undefined);
  // Full products: fetchProduct joins these (undefined = could not answer, it then asks itself).
  adoptProduct(handle, lang, part((d) => (d.main ? seedProduct(handle, lang, d.main as RawFullProduct) ?? undefined : null)));
  addons.forEach((h, i) => adoptProduct(h, lang, part((d) => (d[`a${i}`] ? seedProduct(h, lang, d[`a${i}`] as RawFullProduct) ?? undefined : null))));
  const now = Date.now();
  extrasMemo.set(handle, { at: now, job: part((d) => {
    const m = d.main as { metafields?: (RawMeta | null)[]; collections?: { nodes: { handle: string }[] } } | null;
    return m?.metafields && m.collections ? extrasOf({ metafields: m.metafields, collections: m.collections }) : null;
  }).then((x) => x ?? null) });
  if (recent.length) {
    cardsMemo.set(cardsKey(recent, lang), { at: now, job: req.then((d) => recent.map((_h, i) => d[`r${i}`] as RawCard | null).filter((p): p is RawCard => !!p).map(shape))
      // never an unhandled rejection when nobody reads it; null = fetchCards asks again itself
      .catch(() => null) });
  }
  if (extrasMemo.size > 30) extrasMemo.delete(extrasMemo.keys().next().value as string);
  if (cardsMemo.size > 30) cardsMemo.delete(cardsMemo.keys().next().value as string);
}

/** Fit / promo / rating metafields + collection handles. Resolves to null on any failure (the UI then stays silent). */
export async function fetchExtras(handle: string): Promise<Extras | null> {
  const memo = extrasMemo.get(handle);
  if (memo && fresh(memo.at)) { const x = await memo.job; if (x) return x; }
  try {
    const d = await gql<{ product: { metafields: (RawMeta | null)[]; collections: { nodes: { handle: string }[] } } | null }>(
      `query ProductExtras($handle: String!, $ids: [HasMetafieldsIdentifier!]!) {
        product(handle: $handle) { metafields(identifiers: $ids) { namespace key value } collections(first: 4) { nodes { handle } } } }`,
      { handle, ids: META_IDS });
    if (!d.product) return null;
    return extrasOf(d.product);
  } catch { return null; }
}

/** Card data for many handles in one request (wishlist, saved for later). Missing products are dropped. */
export async function fetchCards(handles: string[], lang: L): Promise<Product[]> {
  const memo = cardsMemo.get(cardsKey(handles, lang));
  if (memo && fresh(memo.at)) { const r = await memo.job.catch(() => null); if (r) return r; }
  const out: Product[] = [];
  for (let i = 0; i < handles.length; i += 20) {
    const chunk = handles.slice(i, i + 20);
    const d = await gql<Record<string, RawCard | null>>(
      `query Cards(${chunk.map((_h, k) => `$h${k}: String!`).join(', ')}) {
        ${chunk.map((_h, k) => `p${k}: product(handle: $h${k}) { ${CARD} }`).join('\n')} }`,
      Object.fromEntries(chunk.map((h, k) => [`h${k}`, h])), lang);
    chunk.forEach((_h, k) => { const p = d[`p${k}`]; if (p) out.push(shape(p)); });
  }
  return visible(out);
}

/** The one variant that can be added without asking the shopper anything, or null when a choice is needed. */
export function quickVariant(p: Product): Variant | null {
  const multi = p.options.some((o) => o.values.length > 1) || p.variants.length > 1;
  const v = p.variants.find((x) => x.availableForSale);
  return !multi && v ? v : null;
}

const RX = {
  spray: /spray|clean|بخاخ|منظف|تنظيف/i,
  case: /\bcase\b|علبة|حافظة|جراب/i,
  clip: /clip|كليب|كلبس/i,
  solution: /solution|saline|multi-?purpose|محلول/i,
};
const hay = (p: Product) => `${p.title} ${p.productType} ${p.tags.join(' ')}`;

export type Upsell = { kind: 'spray' | 'case' | 'clip' | 'solution'; product: Product };

/**
 * Smart add-ons for the bag: one lens cleaner, one case, and clip-ons that belong with the frames in it
 * (same collection first, then same brand). Never throws; an empty list hides the section.
 */
export async function fetchUpsells(frameHandles: string[], exclude: string[], lang: L): Promise<Upsell[]> {
  const skip = new Set(exclude);
  const ok = (p: Product) => p.availableForSale && !skip.has(p.handle) && visible([p]).length > 0 && !RX.case.test(hay(p));
  const [acc, clipSearch, ctx] = await Promise.all([
    frameHandles.length
      ? fetchProducts({ query: '(product_type:Accessories OR handle:barakat-optical-lens-cleaner-spray) AND available_for_sale:true', first: 30, lang }).then((r) => r.products).catch(() => [] as Product[])
      : Promise.resolve([] as Product[]),
    frameHandles.length
      ? fetchProducts({ query: '(product_type:"Clip-On Eyewear" OR product_type:"Sunglasses Clip-On") AND available_for_sale:true', first: 12, lang }).then((r) => r.products).catch(() => [] as Product[])
      : Promise.resolve([] as Product[]),
    Promise.all(frameHandles.slice(0, 2).map((handle) =>
      gql<{ product: { vendor: string; productType: string; collections: { nodes: { products: { nodes: RawCard[] } }[] } } | null }>(
        `query Siblings($handle: String!) { product(handle: $handle) { vendor productType
          collections(first: 2) { nodes { products(first: 24) { nodes { ${CARD} } } } } } }`, { handle }, lang).catch(() => null))),
  ]);
  const vendors = new Set<string>();
  const siblings: Product[] = [];
  let hasFrame = false;
  for (const c of ctx) {
    if (!c?.product || !/eyeglass|sunglass|optical frame/i.test(c.product.productType)) continue;
    hasFrame = true;
    if (c.product.vendor) vendors.add(c.product.vendor.toLowerCase());
    for (const col of c.product.collections.nodes) siblings.push(...col.products.nodes.map(shape));
  }
  const out: Upsell[] = [];
  const seen = new Set<string>();
  const take = (kind: Upsell['kind'], list: Product[], max: number) => {
    let n = 0;
    for (const p of list) {
      if (n >= max) break;
      if (seen.has(p.handle) || !ok(p) || !RX[kind].test(hay(p))) continue;
      seen.add(p.handle); out.push({ kind, product: p }); n++;
    }
  };
  if (!hasFrame) return out; // add-ons are for frames only
  take('spray', acc, 1);
  take('solution', acc, 1);
  // No case: none is sold online (owner, 2.5.0).
  {
    const brandFirst = [...clipSearch, ...acc].sort((a, b) => Number(vendors.has(b.vendor.toLowerCase())) - Number(vendors.has(a.vendor.toLowerCase())));
    take('clip', [...siblings, ...brandFirst], 3);
  }
  return out;
}

/**
 * "You may also like": siblings first (products of the same collections, same vendor first), topped up with the
 * same product type. Never contains the product itself, sold-out items or internal (lens add-on) products. Never throws.
 */
export async function fetchSimilar(p: Pick<Product, 'handle' | 'productType' | 'vendor'>, lang: L, limit = 8): Promise<Product[]> {
  const out: Product[] = [];
  const seen = new Set<string>([p.handle]);
  const add = (list: Product[]) => { for (const x of visible(list)) { if (out.length >= limit) return; if (!seen.has(x.handle) && x.availableForSale) { seen.add(x.handle); out.push(x); } } };
  if (safeHandle(p.handle)) {
    try {
      const d = await gql<{ product: { collections: { nodes: { products: { nodes: RawCard[] } }[] } } | null }>(
        `query SimilarSiblings($handle: String!) { product(handle: $handle) { collections(first: 2) { nodes { products(first: 24) { nodes { ${CARD} } } } } } }`, { handle: p.handle }, lang);
      const sib = (d.product?.collections.nodes ?? []).flatMap((c) => c.products.nodes.map(shape));
      const v = p.vendor.toLowerCase();
      add([...sib.filter((x) => x.vendor.toLowerCase() === v), ...sib.filter((x) => x.vendor.toLowerCase() !== v)]);
    } catch { /* fall through to the type search */ }
  }
  if (out.length < limit && p.productType && !/["\\]/.test(p.productType)) {
    try { add((await fetchProducts({ query: `product_type:"${p.productType}" AND available_for_sale:true`, first: limit + 4, lang })).products); } catch { /* keep what we have */ }
  }
  return out;
}

/** Saves the order note on the Shopify cart so it shows on the order. */
export async function saveOrderNote(cartId: string, note: string): Promise<void> {
  const d = await gql<{ cartNoteUpdate: { userErrors: { message: string }[] } }>(
    `mutation NoteUpdate($cartId: ID!, $note: String!) { cartNoteUpdate(cartId: $cartId, note: $note) { cart { id } userErrors { message } } }`,
    { cartId, note });
  if (d.cartNoteUpdate.userErrors.length) throw new Error(d.cartNoteUpdate.userErrors[0].message);
}

// Discount codes: store.tsx applyDiscountCode / removeDiscountCode (shopify.ts cartCodesUpdate, logic in ./discount.ts).
