// The line for the hair test: taught with straight stills of any size, then found in one picture of a turned head.
import assert from 'node:assert/strict';
import { HeadLine } from './probe';
import { HeadTracker, solveLayers, type FrameSpec } from './fit3d';
import { landmarks } from './fit3d.sim';

const still = (yaw = 0) => ({ lm: landmarks({ pdMm: 61, distMm: 400, yaw, pitch: 0, roll: 0, w: 960, h: 1280, focalPx: 1100 }), w: 960, h: 1280, focalPx: 1100 });
const view = (yaw: number, distMm = 420) => ({ lm: landmarks({ pdMm: 61, distMm, yaw, pitch: 3, roll: 2, w: 390, h: 844, focalPx: 608 }), w: 390, h: 844, focalPx: 608 });
const H = new HeadLine();
assert.equal(H.known, false); assert.equal(H.find(view(25)), null, 'nobody measured yet');
H.addStill(still()); assert.equal(H.known, false, 'no PD yet'); H.setPd(63); assert.equal(H.known, true);
for (const yaw of [-30, -20, 20, 30]) {
  const p = H.find(view(yaw))!; assert.ok(p, `found at ${yaw}`);
  assert.equal(p.left, yaw > 0); assert.ok(Math.abs(p.turnDeg - yaw) < 7, `turn ${p.turnDeg.toFixed(1)} at ${yaw}`);
  assert.ok(p.left ? p.to.x < p.from.x : p.to.x > p.from.x, 'from the eye back to the ear');
  // the same line as a tracker that has followed this head in a video, as on the website
  const T = new HeadTracker(63); for (let i = 0; i < 20; i++) T.next(view(0).lm, view(0), i * 33); T.lost();
  const m = T.next(view(yaw).lm, view(yaw), 1e6)!, any: FrameSpec = { w: 1000, h: 350, widthMm: 130, heightMm: 40, cxFrac: 0.5, cyFrac: 0.5, bridgeUnderMm: 5, hingeUpMm: 12, hingeXMm: 63, temple: { w: 700, h: 50, lengthMm: 95, heightMm: 7, attachFrac: 0.4 } };
  const L = solveLayers(m, any), w = (L.left!.near ? L.left! : L.right!).probe!;
  for (const k of ['from', 'to'] as const) assert.ok(Math.hypot(w[k].x - p[k].x, w[k].y - p[k].y) < 6, `${k} at ${yaw}: ${Math.hypot(w[k].x - p[k].x, w[k].y - p[k].y).toFixed(1)} px`);
}
{ const a = H.find(view(25))!, far = H.find(view(25, 600))!, b = H.find(view(25))!; assert.ok(far.pxPerMm < a.pxPerMm); assert.ok(Math.abs(a.to.x - b.to.x) < 0.01, 'each picture stands for itself'); }
H.reset(); assert.equal(H.find(view(25)), null);
console.log('tryon probe ok');
