// Storefront reads for up-sell slots. Never throw; an empty list hides the slot.
import { Product, fetchProducts, gql } from '../shopify';
import { fetchCards } from '../product/api';
import { visible } from '../catalog/visibility';
import { frameType, pickAddons, rankPairs } from './logic';

type L = 'AR' | 'EN';
let pool: { at: number; lang: L; list: Promise<Product[]> } | null = null;

/** Online accessories (sprays, chains, solutions), cached 30 minutes. */
export function accessoryPool(lang: L): Promise<Product[]> {
  if (pool && pool.lang === lang && Date.now() - pool.at < 30 * 60 * 1000) return pool.list;
  const list = fetchProducts({ query: '(product_type:Accessories OR product_type:"Contact Lens Solution" OR handle:barakat-optical-lens-cleaner-spray) AND available_for_sale:true', first: 40, lang })
    .then((r) => visible(r.products)).catch(() => [] as Product[]);
  pool = { at: Date.now(), lang, list };
  return list;
}

/** Shopify Search & Discovery recommendations (intent COMPLEMENTARY or RELATED) as handles. */
async function recHandles(productId: string, intent: 'COMPLEMENTARY' | 'RELATED', lang: L): Promise<string[]> {
  try {
    const d = await gql<{ productRecommendations: { handle: string }[] | null }>(
      `query Recs($id: ID!, $intent: ProductRecommendationIntent) { productRecommendations(productId: $id, intent: $intent) { handle } }`,
      { id: productId, intent }, lang);
    return (d.productRecommendations ?? []).map((p) => p.handle).slice(0, 12);
  } catch { return []; }
}

export type Source = 'native-complementary' | 'native-related' | 'tag-search' | 'fixed';

/** "Complete your order" tick boxes: complementary products first, then the fixed accessory list. */
export async function fetchAddonTicks(p: Product, kind: 'frame' | 'contact' | 'other', lang: L): Promise<{ product: Product; source: Source }[]> {
  if (kind === 'other') return [];
  const comp = await recHandles(p.id, 'COMPLEMENTARY', lang);
  const compCards = comp.length ? await fetchCards(comp, lang).catch(() => [] as Product[]) : [];
  const picked = pickAddons(kind, compCards).map((a) => ({ product: a.product, source: 'native-complementary' as Source }));
  if (picked.length < 2) {
    const fixed = pickAddons(kind, await accessoryPool(lang), picked.map((x) => x.product.handle), 2 - picked.length);
    picked.push(...fixed.map((a) => ({ product: a.product, source: 'fixed' as Source })));
  }
  return picked.filter((x) => x.product.handle !== p.handle).slice(0, 2);
}

const asRank = (x: Product) => ({ ...x, price: Number(x.priceRange.minVariantPrice.amount) });

/** "Pairs well with": other frame type. Complementary, then related, then a tag search (same brand), ranked Selfie first. */
export async function fetchPairs(p: Product, lang: L, max = 8): Promise<{ list: Product[]; source: Source }> {
  const want = frameType(p) === 'eye' ? 'Sunglasses' : frameType(p) === 'sun' ? 'Eyeglasses' : null;
  if (!want) return { list: [], source: 'tag-search' };
  for (const intent of ['COMPLEMENTARY', 'RELATED'] as const) {
    const h = await recHandles(p.id, intent, lang);
    if (!h.length) continue;
    const cards = await fetchCards(h, lang).catch(() => [] as Product[]);
    const ranked = rankPairs(p, cards.map(asRank), max);
    if (ranked.length >= 2) return { list: ranked, source: intent === 'COMPLEMENTARY' ? 'native-complementary' : 'native-related' };
  }
  const brand = p.vendor && !/["\\]/.test(p.vendor) ? `vendor:"${p.vendor}" AND ` : '';
  const q = `${brand}product_type:${want} AND available_for_sale:true`;
  let list = (await fetchProducts({ query: q, first: 24, lang }).catch(() => ({ products: [] as Product[] }))).products;
  if (list.length < 4) list = [...list, ...(await fetchProducts({ query: `product_type:${want} AND available_for_sale:true`, first: 24, lang }).catch(() => ({ products: [] as Product[] }))).products];
  return { list: rankPairs(p, visible(list).map(asRank), max), source: 'tag-search' };
}

/** Post-add sheet: complementary of the added product, else the fixed add-ons. */
export async function fetchPostAdd(p: Product, kind: 'frame' | 'contact' | 'other', lang: L): Promise<{ product: Product; source: Source }[]> {
  const ticks = await fetchAddonTicks(p, kind, lang);
  return ticks.slice(0, 3);
}
