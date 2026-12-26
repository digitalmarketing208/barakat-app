// The slices of the arm lie where the 3D maths puts the strip, and the side wall closes the gap to the front.
import assert from 'node:assert/strict';
import { armShape, armSlices, edgeDeg, hingePx, joinWalls, probeOf, slant, wallColour } from './arm';
import { FrameSpec, P2, quadToMatrix3d } from './fit3d';
import { LiveFit } from './live';
import { CUT_UNKNOWN } from './cover';
import { parseEntry } from './assets';

const join = { l: { x: 68.8, xIn: 66.2, top: 14, bot: 4 }, r: { x: 69, xIn: 66.4, top: 14, bot: 4 }, t0: 0.12, t1: 0.88 };
const spec: FrameSpec = { w: 1000, h: 350, widthMm: 138, heightMm: 48, cxFrac: 0.5, cyFrac: 0.5, bridgeUnderMm: 9, hingeUpMm: 10, hingeXMm: 68, temple: { w: 700, h: 90, lengthMm: 100, heightMm: 13, attachFrac: 0.5, join } };
const view = { w: 390, h: 844 };
const hom = (m: number[], x: number, y: number): P2 => { const w = m[3] * x + m[7] * y + m[15]; return { x: (m[0] * x + m[4] * y + m[12]) / w, y: (m[1] * x + m[5] * y + m[13]) / w }; };

for (const yaw of [-32, -20, 20, 32]) {
  const F = new LiveFit(); F.setPd(63);
  const v = F.next({ leftEye: { x: 160, y: 400 }, rightEye: { x: 230, y: 400 }, nose: { x: 195 + yaw * 0.6, y: 440 }, yawDeg: yaw, bounds: { x: 0, y: 0, width: 170, height: 10 } }, view, spec)!;
  const a = v.layers.left!.near ? v.layers.left! : v.layers.right!, sh = armShape(a), H = hingePx(a), m = quadToMatrix3d(700, 90, a.quad!), ang = (a.angleDeg * Math.PI) / 180;
  assert.equal(a, yaw > 0 ? v.layers.left : v.layers.right);
  assert.ok(sh.hr < 1 && sh.persp > 1.1, `smaller towards the ear ${JSON.stringify(sh)}`);
  const S = armSlices(1, sh); assert.ok(Math.abs(S[0].s0) < 1e-9 && S[S.length - 1].s1 === 1);
  for (const p of S) {
    const s = (p.s0 + p.s1) / 2, t = (p.t0 + p.t1) / 2, mid = { x: a.from.x + Math.cos(ang) * a.lengthPx * s, y: a.from.y + Math.sin(ang) * a.lengthPx * s };
    const top = hom(m, t * 700, 0), bot = hom(m, t * 700, 90), c = hom(m, t * 700, 45);
    // through the two views: rotate -45, stretch, turn = the upright edges of the strip, no wedge at the hinge
    const k = slant(a.angleDeg, edgeDeg(a)), go = (x: number, y: number) => { const q = Math.SQRT1_2, X = (x + y) * q * k.sx, Y = (y - x) * q * k.sy, r = (k.turn * Math.PI) / 180; return { x: a.from.x + X * Math.cos(r) - Y * Math.sin(r), y: a.from.y + X * Math.sin(r) + Y * Math.cos(r) }; };
    const T = go(a.lengthPx * s, -0.5 * H * p.h), B = go(a.lengthPx * s, 0.5 * H * p.h);
    assert.ok(Math.hypot(T.x - top.x, T.y - top.y) < 1.2 && Math.hypot(B.x - bot.x, B.y - bot.y) < 1.2, `corners at ${s.toFixed(2)} yaw ${yaw}`);
    assert.ok(Math.hypot(mid.x - c.x, mid.y - c.y) < 1.2, `slice at ${s.toFixed(2)} yaw ${yaw}: ${Math.hypot(mid.x - c.x, mid.y - c.y).toFixed(2)} px off`);
    assert.ok(Math.abs(p.h * H - Math.hypot(top.x - bot.x, top.y - bot.y)) < 1, 'height');
  }
  // the arm begins inside the front's picture, on top of the wall: no gap
  const w = joinWalls(spec)!, W = yaw > 0 ? w.l : w.r, fm = quadToMatrix3d(1000, 350, v.layers.quad), hinge = a.quad![0];
  const out = hom(fm, (yaw > 0 ? W.left : W.left + W.width) * 1000, W.top * 350);
  assert.ok(Math.hypot(out.x - a.join![1].x, out.y - a.join![1].y) < 1.2, 'wall = join of the 3D maths, a hair inside');
  assert.ok(yaw > 0 ? hinge.x >= out.x : hinge.x <= out.x, 'arm starts on the wall');
  assert.ok(probeOf(a).from.x === a.probe!.from.x && probeOf(a).lengthPx > 0);
}
{ // covered: ends there and fades; under the temple itself: nothing
  const sh = { hr: 0.85, persp: 1.2, share: 0.9 }, S = armSlices(0.6, sh);
  assert.ok(Math.abs(S[S.length - 1].s1 - 0.54) < 1e-9); assert.ok(S.every((p, i) => !i || p.o <= S[i - 1].o) && S[S.length - 1].o < 0.2);
  assert.ok(armSlices(CUT_UNKNOWN, sh).filter((p) => p.o < 1)[0].s0 < 0.2, 'not looked at: a long soft end');
  assert.equal(armSlices(0.1, sh).length, 0);
}
{ // colour just inside the edge, a little darker
  const W = 276, Hh = 96, d = new Uint8Array(W * Hh * 4); for (let i = 0; i < W * Hh; i++) d.set([100, 50, 200, 255], i * 4);
  assert.deepEqual(wallColour({ width: W, height: Hh, data: d }, spec, join.l, -1), [88, 44, 176]);
  assert.equal(wallColour({ width: W, height: Hh, data: new Uint8Array(W * Hh * 4) }, spec, join.r, 1), null);
}
assert.equal(joinWalls({ ...spec, temple: { ...spec.temple!, join: undefined } }), null);
const E = (j: unknown) => parseEntry('https://x/m.json', { front: 'f.webp', temple: 't.webp', spec: { ...spec, temple: { ...spec.temple, join: j } } })!.spec.temple!.join;
assert.deepEqual(E(join), join); assert.equal(E({ l: join.l }), undefined, 'a broken join is measured instead'); assert.equal(E({ ...join, t1: 0 }), undefined);
const inlay = { l: { ...join.l, metal: 9 }, r: { ...join.r, metal: 9 }, t0: 0.12, t1: 0.88, metal: 0.5 };
assert.deepEqual(E(inlay), inlay, 'metal inlay kept'); assert.equal(E({ ...inlay, metal: 'x' }), undefined);
console.log('tryon arm ok');
