import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { BRAND_AR, HERO, POOL, pickLineup } from '../src/game/lineup';

test('the pool is clean', () => {
  assert.ok(POOL.length > 600);
  assert.equal(new Set(POOL.map((p) => p.h)).size, POOL.length);
  POOL.forEach((p, i) => {
    assert.doesNotMatch(p.h, /gamer|gaming/);
    assert.ok(p.p > 0 && p.a > 1.8 && p.a < 4 && BRAND_AR[p.b], p.h);
    assert.ok(existsSync(`assets/game/frames/f${String(i).padStart(3, '0')}.webp`), p.h);
  });
});

test('every round climbs in price, has three Selfies and ends on one', () => {
  const live = new Map(POOL.map((p) => [p.h, p.p]));
  const seen = new Set<string>();
  for (let seed = 1; seed <= 300; seed++) {
    const l = pickLineup(seed, live);
    assert.equal(l.length, 10);
    for (let k = 1; k < 10; k++) assert.ok(l[k].price! > l[k - 1].price!, `seed ${seed}`);
    assert.equal(l[9].brand, HERO);
    assert.equal(l.filter((p) => p.brand === HERO).length, 3);
    const n: Record<string, number> = {};
    for (const p of l) { n[p.brand] = (n[p.brand] ?? 0) + 1; seen.add(p.handle); }
    assert.ok(Object.entries(n).every(([b, c]) => b === HERO || c <= 2));
    assert.ok(!l[9].faint);
    l.slice(0, 5).forEach((p) => assert.ok(!p.faint));
  }
  console.log('frames seen in 300 rounds', seen.size, 'of', POOL.length);
  assert.ok(seen.size > 400);
  assert.deepEqual(pickLineup(7, live), pickLineup(7, live));
});

test('today’s prices decide the order, sold-out frames stay out, unusable lists show no numbers', () => {
  const gone = new Set(POOL.filter((_, i) => i % 3 === 0).map((p) => p.h));
  const live = new Map(POOL.filter((p) => !gone.has(p.h)).map((p) => [p.h, Math.round(p.p * (p.b === HERO ? 1.4 : 0.8))]));
  for (let seed = 1; seed < 60; seed++) for (const p of pickLineup(seed, live)) { assert.ok(!gone.has(p.handle)); assert.equal(p.price, live.get(p.handle)); }
  for (const bad of [null, new Map<string, number>(), new Map(POOL.map((p) => [p.h, 100]))]) {
    const l = pickLineup(3, bad);
    assert.equal(l.length, 10);
    assert.ok(l.every((p) => p.price === null) && l[9].brand === HERO);
  }
});
