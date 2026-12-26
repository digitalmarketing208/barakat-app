import assert from 'node:assert/strict';
import { ArmCover, CUT_UNKNOWN, Pixel, cheekOf, lookAtArm, patchBox } from './cover';
import type { TempleLayer } from './fit3d';

const k = 2.2; // px per mm
const arm = (a: number): TempleLayer => ({ from: { x: 200, y: 200 }, to: { x: 0, y: 0 }, lengthPx: 150, heightPx: 18, angleDeg: a, opacity: 1, attachFrac: 0.5, near: true });
const SKIN: [number, number, number] = [205, 160, 135], CLOTH: [number, number, number] = [60, 70, 95], WHITE: [number, number, number] = [235, 235, 232];
/** Skin up to `edge` (part of the arm's length), then something else, with a little camera noise. */
const scene = (a: TempleLayer, edge: number, other: [number, number, number]): Pixel => (x, y) => {
  const c = Math.cos((a.angleDeg * Math.PI) / 180), s = Math.sin((a.angleDeg * Math.PI) / 180), u = ((x - a.from.x) * c + (y - a.from.y) * s) / a.lengthPx, n = ((Math.floor(x) * 7 + Math.floor(y) * 13) % 5) - 2;
  return (u < edge ? SKIN : other).map((v) => v + n) as [number, number, number];
};
for (const ang of [4, 176, -170]) { // right side, left side, tilted
  const a = arm(ang), eye = { x: Math.abs(ang) > 90 ? 260 : 140, y: 210 };
  const look = (p: Pixel) => lookAtArm(p, a, k, cheekOf(scene(a, 9, SKIN), eye, k))!;
  assert.ok(look(scene(a, 9, SKIN)).ear > 0.9, 'ear in view');
  for (const other of [CLOTH, WHITE]) { const o = look(scene(a, 0.4, other)); assert.ok(o.ear < 0.1 && Math.abs(o.cut - 0.4) < 0.12, `cloth from 40 %: ${o.ear.toFixed(2)} ${o.cut.toFixed(2)}`); }
  assert.deepEqual(look(scene(a, -9, CLOTH)), { ear: 0, cut: 0 }, 'hijab over the temple');
}
assert.equal(lookAtArm(() => null, arm(0), k, null), null, 'outside the picture');
const b = patchBox(arm(0), k); assert.ok(b.x1 - b.x0 > 150 && b.y1 - b.y0 > 60);

const c = new ArmCover(); assert.equal(c.cut, CUT_UNKNOWN);
for (let i = 0; i < 5; i++) c.add('l', { ear: 1, cut: 1.1 }); assert.equal(c.cut, 1);
for (let i = 0; i < 5; i++) c.add('r', { ear: 0, cut: 0.35 }); assert.ok(c.cut < 1, 'one covered side is enough: a scarf covers both');
c.reset(); assert.equal(c.cut, CUT_UNKNOWN);
console.log('tryon arm cover ok');
