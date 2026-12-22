import assert from 'node:assert/strict';
import { gapAmount, sortForGap } from './gap';

assert.equal(gapAmount(100, 150), 50);
assert.equal(gapAmount(99.5, 150), 51);
assert.equal(gapAmount(150, 150), 0);
assert.equal(gapAmount(200, 150), 0);
assert.equal(gapAmount(10, 0), 0);

const items = [{ id: 'a', p: 20 }, { id: 'b', p: 80 }, { id: 'c', p: 50 }, { id: 'd', p: 50 }, { id: 'e', p: 300 }];
const ids = (l: typeof items) => l.map((x) => x.id).join('');
assert.equal(ids(sortForGap(items, (x) => x.p, 50)), 'cdbea'); // closers cheapest first (stable), then the rest
assert.equal(ids(sortForGap(items, (x) => x.p, 0)), 'abcde'); // over the threshold: unchanged
assert.equal(ids(sortForGap([{ id: 'x', p: 10 }, { id: 'y', p: 30 }], (x) => x.p, 100)), 'yx'); // nothing closes: closest first
console.log('gap ok');
