import { test } from 'node:test';
import assert from 'node:assert/strict';
import { notifTarget } from '../src/account/notifRoute';
test('booking and product deep links', () => {
  assert.deepEqual(notifTarget({ screen: 'Booking' }), { name: 'Booking' });
  assert.deepEqual(notifTarget({ screen: 'Product', handle: 'selfie-sl2927-59' }), { name: 'Product', params: { handle: 'selfie-sl2927-59' } });
});
test('unknown or malformed data is ignored', () => {
  assert.equal(notifTarget(null), null);
  assert.equal(notifTarget({ screen: 'Account' }), null);
  assert.equal(notifTarget({ screen: 'Product', handle: '../x' }), null);
  assert.equal(notifTarget({ screen: 'Product' }), null);
});
