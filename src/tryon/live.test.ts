// The live fit (ML Kit eye points -> what is drawn): near PD, size when the phone comes closer, place when the head turns.
import assert from 'node:assert/strict';
import { EYE_RADIUS_MM, FrameSpec, nearPdMm } from './fit3d';
import { sizeBoost, stepToward, DEAD_PX, type FaceSample } from './fit';
import { LiveFit, farPdMm, viewFocal } from './live';

const view = { w: 390, h: 844 }, f = viewFocal(view), PD = 63;
const spec: FrameSpec = { w: 1000, h: 350, widthMm: 138, heightMm: 48, cxFrac: 0.5, cyFrac: 0.5, bridgeUnderMm: 9, hingeUpMm: 10, hingeXMm: 68, temple: { w: 700, h: 60, lengthMm: 100, heightMm: 9, attachFrac: 0.5 } };
/** Pupils of a head turned by `yaw` about the middle of the eyes, looking at the phone; mirrored preview or not. */
function face(distMm: number, yaw = 0, o: { mirror?: boolean; pd?: number } = {}): FaceSample {
  const a = (yaw * Math.PI) / 180, pd = o.pd ?? PD;
  const eye = (side: number) => {
    const x = side * (pd / 2) * Math.cos(a) - EYE_RADIUS_MM * Math.sin(a), z = distMm + EYE_RADIUS_MM * Math.cos(a) + side * (pd / 2) * Math.sin(a);
    const d = Math.hypot(x, z), k = EYE_RADIUS_MM / d; // the pupil is on the line from the eyeball to the phone
    return { x: view.w / 2 + (f * (x - x * k)) / (z - z * k), y: 400 };
  };
  const l = eye(-1), r = eye(1);
  return { leftEye: l, rightEye: r, nose: { x: (l.x + r.x) / 2 + (f * 25 * Math.sin(a)) / distMm, y: 440 }, yawDeg: o.mirror ? -yaw : yaw, pitchDeg: 0, bounds: { x: 0, y: 0, width: (f * 150) / distMm, height: 10 }, outlinePx: (f * 144) / (distMm + 58) };
}
const near = (a: number, b: number, t: number, m: string) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a.toFixed(2)} vs ${b.toFixed(2)}`);

near(farPdMm(nearPdMm(63, 420), 420), 63, 0.05, 'near PD and back');
near(viewFocal({ w: 334, h: 420 }, { w: 1280, h: 720 }), 0.72 * 594, 1, 'focal length follows the picture, not a smaller view');

const truePx = (dist: number) => (f * spec.widthMm) / (dist - 16);
for (const d of [280, 350, 420, 550]) {
  const F = new LiveFit(); F.setPd(PD);
  const v = F.next(face(d), view, spec)!;
  near(v.place.width / truePx(d), 1, 0.02, `size at ${d} mm`);
  assert.equal(v.frameMm, 136); assert.equal(v.approx, false);
}
{ // no PD: average, called approximate, no verdict; a PD of 70 changes the size by its share
  const F = new LiveFit(); for (let i = 0; i < 9; i++) F.next(face(420), view, spec);
  const a = F.next(face(420), view, spec)!; assert.equal(a.approx, true); assert.equal(a.verdict, null);
  F.setPd(70); const b = F.next(face(420), view, spec)!;
  near(b.place.width / a.place.width, 63 / 70, 0.01, 'PD 70 draws the frame smaller'); assert.notEqual(b.verdict, null);
  F.setPd(null); assert.equal(F.next(face(420), view, spec)!.approx, true);
  F.setIris(60); near(F.next(face(420), view, spec)!.place.width / a.place.width, 63 / 60, 0.01, 'iris PD used without own PD');
  assert.equal(F.next(face(420), view, spec)!.approx, true, 'iris stays approximate');
}
{ // verdict needs the head width: five straight looks, or one still with the face mesh
  const F = new LiveFit(); F.setPd(PD); assert.equal(F.next(face(420), view, spec)!.verdict, null);
  for (let i = 0; i < 6; i++) F.next(face(420), view, spec);
  assert.equal(F.next(face(420), view, spec)!.verdict, 'good');
  F.addWidth(82 / 63); assert.equal(F.next(face(420), view, spec)!.verdict, 'narrow');
}
for (const mirror of [false, true]) { // turned head: the frame stays on the nose, and mirrored previews turn the right way
  const F = new LiveFit(); F.setPd(PD);
  for (const yaw of [0, 10, 20, 30]) {
    const v = F.next(face(420, yaw, { mirror }), view, spec)!, a = (yaw * Math.PI) / 180;
    near(v.place.cx, view.w / 2 + (f * 16 * Math.sin(a)) / (420 - 16 * Math.cos(a)), 2.2, `middle at ${yaw} (mirror ${mirror})`);
    near(v.place.turnDeg, yaw, 3, 'turn'); near(v.place.squash, 1, 0.03, 'squash');
    if (yaw > 15) { assert.ok(v.layers.left!.opacity > 0.9 && v.layers.right!.opacity < 0.05, 'only the arm on the side turned to the camera'); }
  }
}
{ // what is drawn (middle, width, tilt, turn seen from focalPx) puts the four corners where the 3D maths wants them
for (const [yaw, dx] of [[28, 0], [28, 70], [-25, 70], [15, -80], [0, 60]]) { // also for a face beside the middle of the view
  const s = face(420, yaw); for (const k of [s.leftEye!, s.rightEye!, s.nose!]) k.x += dx;
  const F = new LiveFit(); F.setPd(PD); const v = F.next(s, view, spec)!, p = v.place, y = (p.turnDeg * Math.PI) / 180, w = (p.width / 2) * p.squash, h = (p.width * spec.h) / spec.w / 2;
  [[-w, -h], [w, -h], [w, h], [-w, h]].forEach(([X, Y], i) => { const g = p.focalPx / (p.focalPx + X * Math.sin(y)); near(p.cx + X * Math.cos(y) * g, v.layers.quad[i].x, 0.6, `corner ${i} x`); near(p.cy + Y * g, v.layers.quad[i].y, 2.2, `corner ${i} y`); });
} }
{ // the phone moves from 42 to 28 cm in 0.6 s: the drawn size keeps up
  let cur = truePx(420), worst = 0;
  for (let t = 0; t <= 600; t += 16.7) { const to = truePx(420 - (140 * t) / 600); cur = stepToward(cur, to, 16.7, sizeBoost(cur, to), DEAD_PX); worst = Math.max(worst, Math.abs(cur / to - 1)); }
  assert.ok(worst < 0.035, `size lag ${(worst * 100).toFixed(1)} %`);
}
console.log('tryon live fit ok');
