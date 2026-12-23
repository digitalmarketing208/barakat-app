// Engine tests on a synthetic eye with known geometry (no image files needed): fit, pupil, lids, highlight, colour.
import assert from 'node:assert';
import { Eye, Frame, Texture, eyesFromLandmarks, findIris, polyDist, refineIris, renderEye, smoothEye } from './engine';
import { eyesForPhoto, fromBase64, lensKey, orderKeys, pointsToLandmarks, renderPatches } from './photo';

const W = 240, H = 160, CX = 118, CY = 78, R = 26;
function lidPoly(): { x: number; y: number }[] {
  const top = [], bot = [];
  for (let i = 0; i <= 16; i++) { const t = i / 16, x = 40 + t * 160; top.push({ x, y: 80 - Math.sin(Math.PI * t) * 20 }); bot.push({ x, y: 80 + Math.sin(Math.PI * t) * 17 }); }
  return top.concat(bot.reverse());
}
/** skin everywhere, an almond opening with white sclera, a brown or light iris, a black pupil, one catch-light. */
function scene(iris: [number, number, number] = [70, 42, 28]): Frame {
  const d = new Uint8ClampedArray(W * H * 4); const lid = lidPoly();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4; let c: number[] = [196, 150, 122];
    if (polyDist(lid, x, y) > 0) {
      c = [226, 222, 216];
      const rr = Math.hypot(x - CX, y - CY);
      if (rr < R) c = iris;
      if (rr < R * 0.3) c = [12, 10, 10];
      if (Math.hypot(x - (CX + 8), y - (CY - 8)) < 3.2) c = [250, 250, 250];
    }
    d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
  }
  return { data: d, width: W, height: H };
}
function texture(rgb = [100, 120, 130]): Texture {
  const S = 256, d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const r = Math.hypot(x - 127.5, y - 127.5) / 128, i = (y * S + x) * 4;
    const a = Math.max(0, Math.min(1, (r - 0.26) / 0.12)) * Math.max(0, Math.min(1, (0.975 - r) / 0.07));
    d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] = a * 255;
  }
  return { data: d, size: S };
}
const px = (f: Frame, x: number, y: number) => { const i = (Math.round(y) * f.width + Math.round(x)) * 4; return [f.data[i], f.data[i + 1], f.data[i + 2]]; };
const eq = (a: number[], b: number[], tol = 2) => a.every((v, i) => Math.abs(v - b[i]) <= tol);

// 1 refine: a guess that is 12 % too small and 4 px off lands on the true circle
{
  const f = scene(); const e = refineIris(f, { cx: CX + 4, cy: CY + 2, r: R * 0.9, lid: lidPoly() });
  assert.ok(Math.hypot(e.cx - CX, e.cy - CY) < 2.2, `centre ${e.cx},${e.cy}`);
  assert.ok(Math.abs(e.r - R) < 2.2, `radius ${e.r}`);
}
// 2 find with no landmarks, then lids estimated from pixels
{
  const f = scene(); const e = findIris(f, { x: 50, y: 40, w: 150, h: 80 });
  assert.ok(e, 'iris found'); assert.ok(Math.hypot(e!.cx - CX, e!.cy - CY) < 3 && Math.abs(e!.r - R) < 3, `found ${e!.cx},${e!.cy},${e!.r}`);
  assert.ok(e!.lid && e!.lid.length > 8, 'lids estimated');
  assert.equal(findIris({ data: new Uint8ClampedArray(W * H * 4).fill(150), width: W, height: H }, { x: 50, y: 40, w: 150, h: 80 }), null, 'flat image: nothing found');
}
// 3 render: colour arrives on the ring, pupil / catch-light / skin / far sclera stay untouched
for (const look of ['natural', 'bold'] as const) {
  const f = scene(), before = scene(); const mask = new Uint8Array(W * H);
  const st = renderEye(f, { cx: CX, cy: CY, r: R, lid: lidPoly() }, texture(), { look, maskOut: mask });
  assert.ok(st.drawn && st.coverage > 0.3, 'drawn');
  const ring = px(f, CX - R * 0.7, CY + 2);
  assert.ok(ring[2] > ring[0] + 10, `ring turned blue-grey (${ring})`);
  assert.ok(eq(px(f, CX, CY), px(before, CX, CY)), 'pupil centre untouched');
  assert.ok(eq(px(f, CX + 8, CY - 8), px(before, CX + 8, CY - 8), 6), 'catch-light kept');
  assert.ok(eq(px(f, CX, CY - 40), px(before, CX, CY - 40)), 'skin above untouched');
  assert.ok(eq(px(f, CX + R * 1.6, CY), px(before, CX + R * 1.6, CY)), 'sclera away from the lens untouched');
  // the upper lid crosses the top of the iris in this scene: nothing may be drawn on the lid
  let spill = 0, tot = 0; const lid = lidPoly();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = mask[y * W + x]; tot += a; if (polyDist(lid, x, y) < -1.5) spill += a; }
  assert.ok(spill / tot < 0.01, `lid spill ${(spill / tot * 100).toFixed(2)} %`);
  if (look === 'bold') { const t = [100, 120, 130].map((v) => v * st.exposure); assert.ok(eq(ring, t, 30), `bold is close to the swatch at scene exposure (${ring} vs ${t})`); }
}
// 4 light iris: also covered, lashes (dark strokes) not painted
{
  const f = scene([150, 160, 150]); const st = renderEye(f, { cx: CX, cy: CY, r: R, lid: lidPoly() }, texture([90, 60, 40]), { look: 'bold' });
  const ring = px(f, CX - R * 0.7, CY + 2); assert.ok(st.drawn && ring[0] > ring[2] + 15, `light eye turned brown (${ring})`);
}
// 5 edge cases never throw and never draw
{
  const f = scene();
  assert.equal(renderEye(f, { cx: -50, cy: 10, r: 20 }, texture()).drawn, false);
  assert.equal(renderEye(f, { cx: CX, cy: CY, r: 1 }, texture()).drawn, false);
  assert.equal(eyesFromLandmarks([]), null);
}
// 6 smoothing: still eye is damped, a jump is followed
{
  const a: Eye = { cx: 100, cy: 100, r: 20 };
  assert.ok(Math.abs(smoothEye(a, { cx: 101, cy: 100, r: 20 }).cx - 100.46) < 0.1);
  assert.ok(smoothEye(a, { cx: 130, cy: 100, r: 20 }).cx > 129);
}
// 7 photo helpers
{
  assert.deepEqual(Array.from(fromBase64('SGVsbG8=')), [72, 101, 108, 108, 111]);
  assert.equal(lensKey('colored-contact-lenses-lensme-sky-blue'), 'lensme-sky-blue');
  assert.equal(pointsToLandmarks([1, 2, 3]), null);
  const m = { v: 1, lenses: { a: { b: 'Lensme', n: 'A', a: 'A', h: 'a', c: [1, 2, 3] }, d: { b: 'Diva', n: 'D', a: 'D', h: 'd', c: [1, 2, 3] }, c: { b: 'Diva', n: 'C', a: 'C', h: 'c', c: [1, 2, 3] } } };
  assert.deepEqual(orderKeys(m, 'c'), ['c', 'd', 'a']);
  const f = scene(), keep = f.data.slice();
  const eyes = eyesForPhoto(f, null, [{ x: CX + 6, y: CY - 3 }], [0.7]); assert.equal(eyes.length, 1, 'eye found from a tap');
  const p = renderPatches(f, eyes, texture(), 'natural'); assert.equal(p.length, 1);
  assert.ok(Math.abs(eyes[0].r - R) < 3, 'tap found the iris, not the pupil: r=' + eyes[0].r);
  assert.ok(p[0].w > R * 3 && p[0].rgba.length === p[0].w * p[0].h * 4);
  assert.deepEqual(Array.from(f.data.slice(0, 4000)), Array.from(keep.slice(0, 4000)), 'source frame not changed');
  const ringP = [0, 1, 2].map((k) => p[0].rgba[((Math.round(CY + 2) - p[0].y) * p[0].w + Math.round(CX - R * 0.7) - p[0].x) * 4 + k]);
  assert.ok(ringP[2] > ringP[0] + 10, 'patch carries the lens');
}
console.log('lens try-on engine: all tests passed');
