import { buildLines, linesQty, powerOption, powerStock, sortedPowers, supplyDays, variantFor, V } from './logic';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } };

const vals = Array.from({ length: 50 }, (_, i) => (-10 + i * 0.25).toFixed(2));
ok(powerOption([{ name: 'Lens Power', values: vals }])?.name === 'Lens Power', '50 values -> picker');
ok(powerOption([{ name: 'Lens Power', values: vals.slice(0, 12) }]) === null, '12 values -> chips');
ok(powerOption([{ name: 'Color', values: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l', 'm'] }]) === null, 'many colours stay chips');
ok(sortedPowers(['-1.00', '+2.00', '-3.50', '0.00']).join() === '-3.50,-1.00,0.00,+2.00', 'sort');

const mk = (id: string, power: string, avail = true, bc = '8.6'): V => ({ id, title: `${power} / ${bc}`, availableForSale: avail, price: { amount: '100' }, selectedOptions: [{ name: 'Power', value: power }, { name: 'BC', value: bc }] });
const vs = [mk('a', '-2.25'), mk('b', '-2.00'), mk('c', '-2.00', true, '8.4'), mk('d', '-1.00', false)];
ok(variantFor(vs, 'Power', '-2.00', { BC: '8.6' })?.id === 'b', 'keeps BC');
ok(variantFor(vs, 'Power', '-2.00', {})?.id === 'b', 'no sel');
ok(powerStock(vs, 'Power', { BC: '8.6' })['-1.00'] === false && powerStock(vs, 'Power', { BC: '8.6' })['-2.25'] === true, 'stock map');

const R = { variantId: 'a', power: '-2.25', price: 100 }, L = { variantId: 'b', power: '-2.00', price: 100 };
const two = buildLines({ right: R, left: L, boxesR: 1, boxesL: 1 }, 30);
ok(two.length === 2 && two.every((l) => l.quantity === 1) && two[0].variantId === 'a' && two[1].variantId === 'b', 'two lines, quantity 1 each');
ok(two[0].attributes?.some((a) => a.key === '_supply_days' && a.value === '30') === true, 'supply attr');
const same = buildLines({ right: R, left: R, boxesR: 1, boxesL: 1 });
ok(same.length === 1 && same[0].quantity === 2 && same[0].attributes === undefined, 'same power -> one line qty 2');
ok(linesQty(buildLines({ right: R, left: L, boxesR: 2, boxesL: 3 })) === 5, 'qty total');
ok(buildLines({ right: null, left: L, boxesR: 1, boxesL: 1 }).length === 1, 'one eye');

ok(supplyDays('Frequency Evolve Monthly') === 30, 'monthly');
ok(supplyDays('Acuvue Moist Daily 30 pack') === 30 && supplyDays('Dailies 90 lenses') === 90, 'daily pack');
ok(supplyDays('Daily lens') === undefined && supplyDays('Colour lens') === undefined, 'unknown omitted');

if (fail) process.exit(1);
console.log('contact lens logic tests passed');
