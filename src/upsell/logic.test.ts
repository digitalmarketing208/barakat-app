import assert from 'node:assert/strict';
import { LADDER, nextLens, pairScore, pickAddons, postAddOnce, rankPairs, upgradeDiff, upsellTag } from './logic';

assert.equal(nextLens('lens-addon-uv'), 'lens-addon-blue-cut');
assert.equal(nextLens('lens-addon-blue-cut'), 'lens-addon-night-driving');
assert.equal(nextLens('lens-addon-gamers'), null, 'GAMERS is never nudged');
assert.ok(!Object.values(LADDER).includes('lens-addon-gamers'), 'GAMERS is never the upgrade');
assert.equal(nextLens(null), null);
assert.deepEqual(upgradeDiff(249, 500), { diff: 251, quarter: 62.75 });
assert.equal(upgradeDiff(500, 500), null);

const mk = (handle: string, title: string, extra: Partial<{ productType: string; tags: string[]; availableForSale: boolean }> = {}) =>
  ({ handle, title, productType: extra.productType ?? 'Accessories', tags: extra.tags ?? [], availableForSale: extra.availableForSale ?? true });
const pool = [mk('case', 'Glasses case'), mk('spray', 'C-Clear spray 22ml'), mk('chain', 'Metal glasses chain'), mk('sol', 'Multi-purpose solution 360ml')];
assert.deepEqual(pickAddons('frame', pool).map((a) => a.product.handle), ['spray', 'chain']);
assert.deepEqual(pickAddons('contact', pool).map((a) => a.product.handle), ['sol']);
assert.deepEqual(pickAddons('other', pool), []);
assert.ok(!pickAddons('frame', [mk('c', 'Spray case')]).length, 'never a case');

const now = Date.parse('2026-12-23');
const P = (handle: string, vendor: string, type: string, price: number, tags: string[] = []) => ({ handle, vendor, productType: type, tags, availableForSale: true, price });
const me = { handle: 'me', productType: 'Eyeglasses', tags: [] };
const r = rankPairs(me, [P('a', 'Ray', 'Sunglasses', 900), P('me', 'Selfie', 'Sunglasses', 1), P('b', 'Selfie', 'Sunglasses', 300), P('c', 'Selfie', 'Eyeglasses', 300), P('d', 'X', 'Sunglasses', 100, ['Best Seller'])], 8, now);
assert.deepEqual(r.map((x) => x.handle), ['b', 'd', 'a'], 'other frame type only, Selfie first');
assert.ok(pairScore({ vendor: 'Selfie', tags: [], price: 0 }, now) > pairScore({ vendor: 'X', tags: ['Best Seller'], price: 800 }, now) - 0.06);
assert.deepEqual(upsellTag('post-add', 'native-complementary'), { key: '_bo_upsell', value: 'post-add|native-complementary' });
assert.equal(postAddOnce('h'), true); assert.equal(postAddOnce('h'), false);
console.log('upsell ok');
