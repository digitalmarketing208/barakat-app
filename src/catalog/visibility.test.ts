// Run: npx tsx src/catalog/visibility.test.ts
import { HIDE_QUERY, INTERNAL_TYPES, isInternalProduct, visible, withHideQuery } from './visibility';
import { isStrictCollection, loadListPage, type ListArgs, type ListDeps, type ListPage } from './strict';
import { typeLabel, optionLabel } from '../catalog';
import { matches, NO_FILTERS, countActive, sizeOf } from '../discovery/filters';
import type { Product } from '../shopify';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };

// ---- visibility ----
for (const h of ['lens-addon-uv', 'lens-addon-blue-cut', 'lens-addon-gamers', 'lens-addon-night-driving']) ok(isInternalProduct({ handle: h }), `${h} is internal`);
ok(isInternalProduct({ handle: 'x', productType: 'ADD LENS OPTIONS' }), 'type ADD LENS OPTIONS');
ok(isInternalProduct({ handle: 'x', productType: ' add lens options ' }) && isInternalProduct({ productType: 'Add Lens Options' }), 'type in any case / padded');
ok(INTERNAL_TYPES.every((t) => isInternalProduct({ productType: t.toUpperCase() })), 'every internal type');
ok(isInternalProduct({ handle: 'x', tags: ['App-Hidden'] }) && isInternalProduct({ tags: ['internal'] }) && isInternalProduct({ tags: ['LENS-ADDON'] }), 'tagged product');
ok(!isInternalProduct({ handle: 'ray-ban-rb3025', productType: 'Sunglasses', tags: ['Mens', 'Aviator'] }), 'frame stays visible');
ok(!isInternalProduct({ handle: 'acuvue-oasys', productType: 'Contact Lens' }) && !isInternalProduct({ productType: 'Colored Contact Lens' }), 'contact lenses stay visible');
ok(!isInternalProduct({ handle: 'lens-cleaner', productType: 'Accessories' }) && !isInternalProduct({}), 'accessories and empty stay visible');
const list = [{ handle: 'a', productType: 'Eyeglasses' }, { handle: 'lens-addon-uv' }, { handle: 'b', productType: 'ADD LENS OPTIONS' }, { handle: 'c', productType: 'Contact Lens' }];
ok(visible(list).map((p) => p.handle).join(',') === 'a,c', 'visible() filters a list');
ok(HIDE_QUERY === 'NOT product_type:"ADD LENS OPTIONS"' && withHideQuery() === HIDE_QUERY && withHideQuery('  ') === HIDE_QUERY, 'HIDE_QUERY alone for empty query');
ok(withHideQuery('product_type:Sunglasses') === `(product_type:Sunglasses) AND ${HIDE_QUERY}`, 'query wrapped then AND HIDE_QUERY');

// ---- strict loading ----
const prod = (h: string): Product => ({ id: h, handle: h, title: h, vendor: 'V', productType: 'Eyeglasses', tags: [], availableForSale: true, options: [], images: [], variants: [], description: '', featuredImage: null, priceRange: { minVariantPrice: { amount: '1', currencyCode: 'SAR' }, maxVariantPrice: { amount: '1', currencyCode: 'SAR' } }, compareAtPriceRange: { minVariantPrice: { amount: '0', currencyCode: 'SAR' } } } as unknown as Product);
const page = (...h: string[]): ListPage => ({ products: h.map(prod), hasNext: false, cursor: null });
const mk = (cols: Record<string, ListPage>) => {
  const calls = { col: [] as string[], search: 0 };
  const deps: ListDeps = {
    fetchCollection: async (h) => { calls.col.push(h); return cols[h] ?? page(); },
    fetchSearch: async () => { calls.search++; return page('store-wide-1', 'store-wide-2'); },
  };
  return { calls, deps };
};
const args = (o: Partial<ListArgs>): ListArgs => ({ query: 'product_type:Sunglasses', reset: true, fallback: false, after: null, offset: 0, first: 10, cacheOnly: false, ...o });
const run = async () => {
  ok(isStrictCollection('x', true) && !isStrictCollection('x') && !isStrictCollection(undefined, true) && !isStrictCollection('products', true), 'isStrictCollection');
  {
    const { calls, deps } = mk({});
    const r = await loadListPage(args({ collection: 'no-such-collection', strict: true }), deps);
    ok(r.page.products.length === 0 && !r.page.hasNext && r.fb === false && calls.search === 0, 'strict + missing collection: empty page, no search request');
  }
  {
    const { calls, deps } = mk({ 'empty-one': page() });
    const r = await loadListPage(args({ collection: 'empty-one', strict: true, cacheOnly: true }), deps);
    ok(r.page.products.length === 0 && calls.search === 0 && calls.col.length === 1, 'strict + empty collection (cache paint): no search');
  }
  {
    const { calls, deps } = mk({ full: page('a', 'b') });
    const r = await loadListPage(args({ collection: 'full', strict: true }), deps);
    ok(r.page.products.length === 2 && calls.search === 0 && !r.fb, 'strict + populated collection: its products only');
    const r2 = await loadListPage(args({ collection: 'full', strict: true, reset: false, after: 'c1', offset: 2 }), deps);
    ok(r2.page.products.length === 2 && calls.search === 0, 'strict load-more stays on the collection');
  }
  {
    const { calls, deps } = mk({});
    const r = await loadListPage(args({ collection: 'no-such-collection' }), deps);
    ok(r.fb === true && calls.search === 1 && r.page.products[0].handle === 'store-wide-1', 'non-strict: fallback to search unchanged');
    const r2 = await loadListPage(args({}), deps);
    ok(r2.fb === true && calls.search === 2 && calls.col.length === 1, 'no collection: search unchanged');
    const r3 = await loadListPage(args({ collection: 'x', reset: false, fallback: true, after: 'c' }), deps);
    ok(r3.fb === true && calls.col.length === 1 && calls.search === 3, 'non-strict load-more after fallback continues the search');
  }
  {
    const deps: ListDeps = { fetchCollection: async () => { throw new Error('boom'); }, fetchSearch: async () => { throw new Error('search must not run'); } };
    let msg = '';
    await loadListPage(args({ collection: 'x', strict: true }), deps).catch((e: Error) => { msg = e.message; });
    ok(msg === 'boom', 'strict: a network error propagates (not turned into empty, not a search)');
  }

  // ---- labels and size filter ----
  ok(typeLabel('Contact Lens', 'ar') === 'عدسات لاصقة' && typeLabel('Unknown', 'ar') === 'Unknown' && optionLabel('Lens Power', 'ar') === 'قوة العدسة' && optionLabel('Color', 'en') === 'Color', 'typeLabel / optionLabel');
  const f = (tags: string[]) => ({ ...prod('f'), tags });
  ok(sizeOf(f(['Lens Width: 46'])) === 'small' && sizeOf(f(['52-18-140'])) === 'medium' && sizeOf(f(['Lens Width: 58'])) === 'wide' && sizeOf(f([])) === null, 'sizeOf by lens width');
  ok(matches(f(['Lens Width: 58']), { ...NO_FILTERS, sizes: ['wide'] }) && !matches(f(['Lens Width: 46']), { ...NO_FILTERS, sizes: ['wide'] }) && !matches(f([]), { ...NO_FILTERS, sizes: ['wide'] }), 'size filter matches');
  ok(matches(f([]), NO_FILTERS) && countActive({ ...NO_FILTERS, sizes: ['small', 'wide'] }) === 2, 'no size chip: unaffected; counted when set');

  console.log(fail ? `${fail} failed` : 'all passed');
  process.exit(fail ? 1 : 0);
};
void run();
