import assert from 'node:assert/strict';
import {
  PICKUP_BRANCHES, branchesWith, cartAvail, cityCounts, fulfilmentOf, isFresh, modelName, parseTryFeed, pickupAttributes,
  pickupValue, reserveTryText, sizeLabel, updLabel, variantStock, pickupRow,
} from './data';

const now = Date.parse('2026-12-23T12:00:00+03:00');
assert.equal(PICKUP_BRANCHES.length, 36);
assert.equal(new Set(PICKUP_BRANCHES.map((r) => r[0])).size, 36);
assert.ok(PICKUP_BRANCHES.every((r) => /^B\d{3}$/.test(r[0])), 'optical branches only (no hearing C codes)');

// product metafield keyed by SKU, bands only
const pm = JSON.stringify({ FR1: { B101: 2, B120: 1, WH: 3, upd: '2026-12-20' }, FR2: { B101: 0, upd: '2026-12-01' } });
const m1 = variantStock(pm, { sku: 'FR1' })!;
assert.deepEqual(m1, { B101: 2, B120: 1, WH: 2, upd: '2026-12-20' });
assert.equal(variantStock(pm, { sku: 'NOPE' }), null);
assert.equal(variantStock(null, { sku: 'FR1' }), null);
assert.deepEqual(variantStock(pm, { sku: 'FR1', meta: '{"B104":1}' }), { B104: 1 }, 'variant metafield wins');
assert.equal(variantStock('not json', { sku: 'FR1' }), null);

const list = branchesWith(m1, now);
assert.deepEqual(list.map((b) => [b.code, b.band]), [['B101', 2], ['B120', 1]], 'warehouse dropped, list order');
assert.deepEqual(cityCounts(list), [['Riyadh', 2]]);
assert.equal(isFresh(variantStock(pm, { sku: 'FR2' }), now), false, 'older than 10 days');
assert.deepEqual(branchesWith(variantStock(pm, { sku: 'FR2' }), now), []);
assert.equal(isFresh({ B101: 2 }, now), true, 'undated map counts as fresh (website rule)');

const ca = cartAvail([m1, { B101: 1, upd: '2026-12-22' }], now);
assert.equal(ca.has, true); assert.deepEqual([...ca.ok], ['B101']);
assert.equal(cartAvail([null], now).has, false);

assert.equal(updLabel('2026-12-16', 'ar'), '16 ديسمبر');
assert.equal(updLabel('2026-12-16', 'en'), '16 Dec');

// pickup attributes = website values
assert.equal(pickupValue('B101'), 'B101 | العليا المملكة | Olaya Kingdom | Riyadh');
const at = pickupAttributes({ method: 'pickup', branch: 'B101' });
assert.deepEqual(at.map((a) => a.key), ['Delivery method', 'pickup_branch', 'Pickup branch', 'Branch service']);
assert.equal(at[0].value, 'Pickup in branch - استلام من الفرع');
assert.equal(at[1].value, at[2].value);
assert.equal(at[3].value, 'Pickup only - استلام فقط');
assert.deepEqual(pickupAttributes({ method: 'delivery' }).map((a) => a.value), ['Delivery - توصيل', '', '', '']);
assert.equal(pickupAttributes({ method: 'pickup', branch: 'C101' })[0].value, 'Delivery - توصيل', 'unknown branch never saved as pickup');
assert.deepEqual(fulfilmentOf(at), { method: 'pickup', branch: 'B101', service: 'pickup' });
assert.deepEqual(fulfilmentOf([]), { method: 'delivery' });

const txt = reserveTryText({ lang: 'ar', title: 'Selfie Emerald', variant: 'Green', sku: 'FR1', branch: pickupRow('B104') });
assert.ok(txt.includes('الصحافة') && txt.includes('SKU: FR1') && txt.includes('تأكيد التوفر'));
assert.ok(!/800|\d{3} \d{3}/.test(txt), 'no phone number typed in the message');

// try-in-branch feed
const feed = parseTryFeed({ upd: '2026-12-22', items: [{ b: 'MAJOR OPTIC', m: 'MO921 108-Y22', t: 'optical', ft: 'FULL FRAME', sz: '54-18-140', cl: ['BK'], a: ['B101', 'C101'], l: [] }, { bad: 1 }] }, now)!;
assert.equal(feed.items.length, 1);
assert.deepEqual(feed.items[0].a, ['B101'], 'unknown branch codes dropped');
assert.equal(parseTryFeed({ upd: '2026-11-01', items: [] }, now), null, 'stale feed hidden');
assert.equal(parseTryFeed(null, now), null);
assert.equal(modelName('MO921 108-Y22'), 'MO921 108');
assert.equal(sizeLabel('54-18-140'), '54▫18 · 140');
import { pickupList } from './data';
const pl = pickupList('Jeddah', '', new Set(['B206']));
assert.deepEqual(pl.map((r) => r[0]), ['B206', 'B201', 'B203'], 'in-stock first within the city');
assert.deepEqual(pickupList(null, 'التحليه', new Set()).map((r) => r[0]), ['B203'], 'search ignores ة/ه');
console.log('branchStock ok');
