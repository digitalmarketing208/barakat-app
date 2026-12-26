// npx tsx --require ./scripts/test-setup.cjs src/lensFrom.test.ts
import assert from 'node:assert/strict';
import { lowestLensPrice } from './lensFrom';

assert.equal(lowestLensPrice([399, 249, 299]), 249);
assert.equal(lowestLensPrice([0, 249, NaN]), 249);
assert.equal(lowestLensPrice([]), null);
assert.equal(lowestLensPrice([0]), null);
console.log('lensFrom tests passed');
