import assert from 'node:assert/strict';
import { cartTotals, checkoutUrlLang, isYes } from './logic';

assert.equal(isYes('Yes'), true);
assert.equal(isYes('Yes (photo via WhatsApp)'), true);
assert.equal(isYes('yes'), true);
assert.equal(isYes('No'), false);
assert.equal(isYes(undefined), false);

const cart = { cost: { subtotalAmount: { amount: '24.15' }, totalAmount: { amount: '24.15' } }, lines: [{ quantity: 2, merchandise: { price: { amount: '17.25' } } }] };
assert.deepEqual(cartTotals(cart, 10.35), { gross: 34.5, discount: 10.35, total: 24.15 });
assert.deepEqual(cartTotals(cart, 0), { gross: 24.15, discount: 0, total: 24.15 });
assert.deepEqual(cartTotals(null, 0), { gross: 0, discount: 0, total: 0 });

assert.equal(checkoutUrlLang('https://x.com/checkouts/cn/abc/en-sa?key=1', 'ar'), 'https://x.com/checkouts/cn/abc/ar-sa?key=1&locale=ar');
assert.equal(checkoutUrlLang('https://x.com/checkouts/cn/abc', 'ar'), 'https://x.com/checkouts/cn/abc?locale=ar');
assert.equal(checkoutUrlLang('https://x.com/c/abc?locale=en', 'ar'), 'https://x.com/c/abc?locale=ar');
console.log('cart logic ok');
