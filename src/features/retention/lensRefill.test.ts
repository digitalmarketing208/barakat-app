import assert from 'node:assert/strict';
import { refillDate } from './refillMath';

const now = new Date(2026, 10, 29, 12, 0, 0);
const d = refillDate(30, now)!;
assert.equal(d.getMonth(), 11); // 29 Nov + 25 days = 24 Dec
assert.equal(d.getDate(), 24);
assert.equal(d.getHours(), 10);
assert.equal(refillDate(null, now), null);
assert.equal(refillDate(7, now), null); // too short to bother
console.log('refill ok');
