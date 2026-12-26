import assert from 'node:assert/strict';
import { ArmCover, Sampler, armUp, sameHead, patchBox, readCells } from './cover';

const k = 2, room = { dark: false, lamp: false }, night = { dark: true, lamp: true };
type C = [number, number, number];
const probe = (left: boolean) => (left ? { from: { x: 200, y: 200 }, to: { x: 110, y: 206 } } : { from: { x: 200, y: 200 }, to: { x: 290, y: 206 } });
/** Skin up to `edge` (part of the way to the ear), then something else. `arm` = where it crosses the arm's own rows, when that is further back. */
const scene = (left: boolean, skin: C, other: C, edge: number, o: { light?: number; grain?: number; seed?: number; arm?: number } = {}): Sampler => (x, y, out) => {
  const p = probe(left), u = (x - p.from.x) / (p.to.x - p.from.x), down = (y - 203) / k, c = u < (down < 4 && o.arm ? o.arm : edge) ? skin : other;
  for (let i = 0; i < 3; i++) out[i] += Math.max(0, Math.min(255, c[i] * (o.light ?? 1) + (o.grain ? (Math.sin((x * 12.9898 + y * 78.233 + (o.seed ?? 0) * 37.7 + i * 11.1) * 1.7) * 43758.5453 % 1) * o.grain : 0)));
  return true;
};
const SKINS: C[] = [[232, 196, 175], [205, 160, 135], [150, 105, 80], [82, 55, 42]];
const run = (s: (n: number) => Sampler, o: { turn?: number; n?: number; room?: typeof room; both?: boolean; c?: ArmCover } = {}) => {
  const c = o.c ?? new ArmCover();
  for (let i = 0; i < (o.n ?? 10); i++) { const left = !!o.both && i % 2 === 0; c.look(readCells(s(i), probe(left), k), left, o.turn ?? 25, i * 200, o.room ?? room); }
  return c;
};

assert.equal(new ArmCover().cut, null, 'nothing drawn before the first decision');
for (const skin of SKINS) for (const light of [1, 0.45]) {
  assert.equal(run(() => scene(false, skin, skin, 9, { light })).cut, 1, `bare head, skin ${skin} light ${light}`);
  // (snow white against very fair skin in bright light is too close to call: that is "unclear", and the arm is drawn)
  for (const cloth of [...(skin === SKINS[0] ? [] : [[240, 240, 236]]), [30, 30, 34], [60, 80, 120]] as C[]) assert.equal(run(() => scene(false, skin, cloth, 0.2, { light })).cut, 0, `covered, skin ${skin} cloth ${cloth} light ${light}`);
}
assert.equal(run(() => scene(true, SKINS[1], [240, 240, 236], 0.2), { both: true }).decided, true);
{ const c = run(() => scene(false, SKINS[1], [240, 240, 236], 0.25, { arm: 0.6 })).cut!; assert.ok(c > 0.45 && c < 0.75, `shemagh crosses the arm further back: ${c}`); }
{ // one odd look does not undo a decision; clear evidence does, after a moment
  const c = run(() => scene(false, SKINS[1], SKINS[1], 9)); c.look(readCells(scene(false, SKINS[1], [20, 20, 20], 0.2), probe(false), k), false, 25, 2100, room); assert.equal(c.cut, 1);
  for (let i = 0; i < 30; i++) c.look(readCells(scene(false, SKINS[1], [20, 20, 20], 0.2), probe(false), k), false, 25, 2300 + i * 200, room); assert.equal(c.cut, 0);
}
for (const t of [8, 14, 16]) assert.equal(run(() => scene(false, SKINS[1], SKINS[1], 9), { turn: t, n: 40 }).cut, null, 'no decision below 17 degrees');
assert.equal(run(() => scene(false, SKINS[1], [215, 170, 165], 0.2), { turn: 18, n: 40 }).cut, null, 'a scarf close to the skin, turned a little: unclear, no arm');
{ // known to be bare: stays so at small angles; away or somebody else: afresh
  const c = run(() => scene(false, SKINS[1], SKINS[1], 9)); for (let i = 0; i < 20; i++) c.look(readCells(scene(false, SKINS[1], [20, 20, 20], 0.2), probe(false), k), false, 14, 5000 + i * 200, room); assert.equal(c.cut, 1);
  assert.equal(sameHead({ x: 100, y: 100 }, { x: 130, y: 100 }, 66, 2), true); assert.equal(sameHead({ x: 100, y: 100 }, { x: 300, y: 100 }, 66, 2), false); assert.equal(sameHead({ x: 100, y: 100 }, { x: 100, y: 100 }, 1100, 2), false); assert.equal(sameHead({ x: 100, y: 100 }, { x: 290, y: 100 }, 900, 2), true);
}
assert.deepEqual([armUp(0.5, false), armUp(0.75, false), armUp(0.5, true), armUp(0.2, true)], [false, true, true, false], 'solid or absent');
assert.equal(run(() => scene(false, SKINS[1], [20, 20, 20], 0.2), { turn: 8 }).cut, null, 'facing the phone says nothing'); assert.equal(run(() => scene(false, SKINS[1], [20, 20, 20], 0.2), { turn: 60 }).cut, null);
for (const skin of [SKINS[0], SKINS[3]]) { // grain: many looks are compared
  assert.equal(run((n) => scene(false, skin, skin, 9, { grain: 40, seed: n }), { n: 20, room: night }).cut, 1, 'grain on a bare head is no edge');
  assert.equal(run((n) => scene(false, skin, [235, 235, 230], 0.2, { grain: 40, seed: n }), { n: 20, room: night }).cut, 0, 'white scarf in the dark');
}
{ // outside the picture: like its last cell
  const s: Sampler = (x, y, out) => { if (x > 230) return false; return scene(false, SKINS[1], SKINS[1], 9)(x, y, out); }; assert.equal(run(() => s).cut, 1, 'the border of the picture is no edge');
}
const b = patchBox(probe(false), k); assert.ok(b.x0 < 200 && b.x1 > 290 && Math.abs(b.y1 - b.y0 - 80 * k) < 15);
console.log('tryon arm cover ok');
