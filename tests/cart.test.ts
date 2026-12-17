import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyLocal, withPending, isLens, type CartOp } from '../src/net/cartOps';
import { groupLines, restoreLines } from '../src/product/cartGroups';
import type { Cart } from '../src/shopify';

const m = (a: number, c = 'SAR') => ({ amount: String(a), currencyCode: c });
const mk = (id: string, price: number, qty: number, attributes: { key: string; value: string }[] = []) => ({
  id, quantity: qty, attributes, merchandise: { id: `v-${id}`, title: 't', product: { title: id, handle: id }, image: null, price: m(price) },
});
const cart = (lines: Cart['lines'], cur = 'SAR'): Cart => ({ id: 'c1', checkoutUrl: 'https://x/c', totalQuantity: lines.reduce((n, l) => n + l.quantity, 0), cost: { subtotalAmount: m(0, cur), totalAmount: m(0, cur) }, lines });
const frame = mk('frame', 500, 1, [{ key: '_group', value: 'g1' }]);
const lens = mk('lens', 0, 1, [{ key: '_group', value: 'g1' }, { key: 'For frame', value: 'frame' }]);
const paidLens = mk('lens2', 250, 1, [{ key: '_group', value: 'g1' }, { key: 'For frame', value: 'frame' }]);

test('lens-first flow: frame + lens pair into one group with combined total', () => {
  const g = groupLines([lens, frame]);
  assert.equal(g.length, 1);
  assert.equal(g[0].main.id, 'frame');
  assert.equal(g[0].lens?.id, 'lens');
  assert.equal(g[0].total, 500);
});
test('basic lens is included (price 0) so group total equals frame price', () => {
  assert.equal(groupLines([frame, lens])[0].total, 500);
  assert.equal(groupLines([frame, paidLens])[0].total, 750);
});
test('orphan lens stays visible and removable', () => {
  const g = groupLines([lens]);
  assert.equal(g.length, 1);
  assert.equal(g[0].main.id, 'lens');
});
test('restoreLines keeps _group attributes so undo re-pairs frame + lens', () => {
  const [g] = groupLines([frame, paidLens]);
  const r = restoreLines(g);
  assert.equal(r.length, 2);
  assert.deepEqual(r[0].attributes, [{ key: '_group', value: 'g1' }]);
});
test('lens quantity follows its frame; removing the frame removes the lens', () => {
  const c = cart([frame, paidLens]);
  const up = applyLocal(c, { id: 'o1', t: 'qty', ref: { lineId: 'frame', variantId: 'v-frame', group: 'g1', lens: false }, qty: 3 })!;
  assert.deepEqual(up.lines.map((l) => l.quantity), [3, 3]);
  assert.equal(up.cost.totalAmount.amount, '2250.00');
  const gone = applyLocal(c, { id: 'o2', t: 'qty', ref: { lineId: 'frame', variantId: 'v-frame', group: 'g1', lens: false }, qty: 0 })!;
  assert.equal(gone.lines.length, 0);
});
test('changing a lens line quantity directly is ignored', () => {
  const c = cart([frame, paidLens]);
  const r = applyLocal(c, { id: 'o3', t: 'qty', ref: { lineId: 'lens2', variantId: 'v-lens2', group: 'g1', lens: true }, qty: 5 })!;
  assert.deepEqual(r.lines.map((l) => l.quantity), [1, 1]);
  assert.ok(isLens(paidLens));
});
test('pending ops block checkout (checkoutUrl cleared) and keep currency of cart', () => {
  const c = cart([frame], 'AED');
  const ops: CartOp[] = [{ id: 'o4', t: 'qty', ref: { lineId: 'frame', variantId: 'v-frame', group: 'g1', lens: false }, qty: 2 }];
  const v = withPending(c, ops)!;
  assert.equal(v.checkoutUrl, '');
  assert.equal(v.cost.totalAmount.currencyCode, 'AED');
  assert.equal(v.totalQuantity, 2);
});
test('offline add on empty cart uses the region currency', async () => {
  const { applyRegion, CONTACT } = await import('../src/config');
  applyRegion('SA');
  const v = applyLocal(null, { id: 'o5', t: 'add', lines: [{ variantId: 'unknown', quantity: 1 }] })!;
  assert.equal(v.cost.totalAmount.currencyCode, CONTACT.currency);
  assert.equal(v.cost.totalAmount.currencyCode, 'SAR');
});
