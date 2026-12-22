// Run: npx tsx src/product/discount.test.ts   (pure helpers only, no React Native)
import { checkoutUrlWith, codesWith, codesWithout, discountTotal, explainCode, normalizeCode, pendingNotOnCart } from './discount';
import { earnFor, earnRate } from '../rewards/earnMath';
import { isGamerEdition, isSunglasses, offerAllowed } from './rules';

const fail = (m: string): never => { throw new Error(m); };
const eq = (a: unknown, b: unknown, m = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) fail(`${m} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };

// normalise
eq(normalizeCode('  spin 10 '), 'SPIN10');
eq(normalizeCode(null), '');
eq(normalizeCode('x'.repeat(60)).length, 40);

// list building: Shopify replaces the list, so applicable codes stay and dead ones go
const cur = [{ code: 'WF10', applicable: true }, { code: 'OLD', applicable: false }];
eq(codesWith(cur, 'BR-ABC'), ['WF10', 'BR-ABC']);
eq(codesWith(cur, 'wf10'), ['wf10'], 'no duplicate');
eq(codesWith(undefined, 'A'), ['A']);
eq(codesWithout(cur, 'WF10'), []);
eq(codesWithout(cur, 'X'), ['WF10']);

// reading Shopify's answer
eq(explainCode('A', [{ code: 'a', applicable: true }], 0).status, 'applied', 'case-insensitive');
eq(explainCode('A', [], 1).status, 'invalid');
eq(explainCode('A', [{ code: 'A', applicable: false }], 0).status, 'inapplicable');
eq(explainCode('A', [{ code: 'A', applicable: false }], 0, { subtotal: 120, minOrderSar: 200 }), { status: 'min_order', code: 'A', short: 80 });
eq(explainCode('A', [{ code: 'A', applicable: true }], 0, { subtotal: 10, minOrderSar: 200 }).status, 'applied', 'Shopify wins when it applies');
eq(explainCode('A', undefined, 0).status, 'invalid');

// totals
const m = (a: string) => ({ discountedAmount: { amount: a } });
eq(discountTotal({ discountAllocations: [m('10.005')], lines: [{ discountAllocations: [m('5')] }, {}] }), 15.01);
eq(discountTotal(null), 0);
eq(discountTotal({ lines: [] }), 0);

eq(pendingNotOnCart(['A', 'b'], [{ code: 'B', applicable: true }]), ['A']);
eq(checkoutUrlWith('https://x/c/1', []), 'https://x/c/1');
eq(checkoutUrlWith('https://x/c/1?key=k', ['A B', 'C']), 'https://x/c/1?key=k&discount=A%20B,C');

// points for price
const cfg = { rates: { member: 3, silver: 5, gold: 7 } };
eq(earnRate(null, cfg), 3);
eq(earnRate({ rate: 7 }, cfg), 7);
eq(earnRate({ rate: 0 }, cfg), 3);
eq(earnFor(749, 3), 2247);
eq(earnFor(99.99, 5), 499);
eq(earnFor(0.1, 3), 0);
eq(earnFor(-5, 3), 0);
eq(earnFor(1249, 0), 0);

// product wording rules
const sun = { title: 'Ray-Ban Aviator', productType: 'Sunglasses', tags: [] };
const opt = { title: 'BB 1203', productType: 'Eyeglasses', tags: [] };
const gamer = { title: 'Barakat Gamer Edition GX1', productType: 'Eyeglasses', tags: ['gamer-edition'] };
eq(isSunglasses(sun), true); eq(isSunglasses(opt), false);
eq(offerAllowed('bogo', sun), true); eq(offerAllowed('bogo', opt), false); eq(offerAllowed('price', opt), true);
eq(isGamerEdition(gamer), true); eq(isGamerEdition(opt), false);
(globalThis as { console?: { log: (s: string) => void } }).console?.log('discount tests ok');
