import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ADMAN_POINTS, ADMAN_OFFER, ADMAN_DISCLAIMER, ADMAN_LINE, admanEnabled } from '../src/adman/content';

const all = JSON.stringify([ADMAN_POINTS, ADMAN_OFFER, ADMAN_DISCLAIMER, ADMAN_LINE]);
test('flag is off by default and only "1" turns it on', () => {
  assert.equal(admanEnabled(), false);
  assert.equal(admanEnabled('0'), false);
  assert.equal(admanEnabled('1'), true);
});
test('offer line is "up to 75%" with no starting price and no membership prices', () => {
  assert.equal(ADMAN_OFFER.en, 'Discounts up to 75%');
  assert.ok(ADMAN_OFFER.ar.includes('75%'));
  assert.ok(!/\b(99|249)\b/.test(all), 'no Plus/Max prices');
  assert.ok(!/SAR|ر\.س|ريال|\[PRICE\]/.test(all), 'no price or placeholder shown');
});
test('"not insurance" disclaimer present in both languages', () => {
  assert.equal(ADMAN_DISCLAIMER.ar, 'ليست تأمينا');
  assert.equal(ADMAN_DISCLAIMER.en, 'Not insurance');
});
test('every point has AR+EN title and body', () => {
  for (const p of ADMAN_POINTS) { assert.equal(p.ar.length, 2); assert.equal(p.en.length, 2); assert.ok(p.ar[0] && p.en[1]); }
});
