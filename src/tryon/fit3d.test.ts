import { FrameSpec, measureJoin, HeadTracker, nearPdMm, OneEuro, PdTracker, eulerToR, fitVerdict, measureFace, measureFromEyes, quadToMatrix3d, rToEuler, solveLayers } from './fit3d';
import { Scene, evaluate, landmarks } from './fit3d.sim';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } };
const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;

// a typical acetate frame: 49-20, 138 mm front
const frame: FrameSpec = { w: 1000, h: 330, widthMm: 140, heightMm: 46.2, cxFrac: 0.5, cyFrac: 0.52, bridgeUnderMm: 4, hingeUpMm: 9, hingeXMm: 69, temple: { w: 700, h: 40, lengthMm: 100, heightMm: 5.7, attachFrac: 0.5 } };
const base: Scene = { pdMm: 63, distMm: 380, yaw: 0, pitch: 0, roll: 0, w: 1080, h: 1920, focalPx: 1450 };

// euler round trip
{ const e = rToEuler(eulerToR(17, -8, 5)); ok(near(e.yawDeg, 17, 1e-6) && near(e.pitchDeg, -8, 1e-6) && near(e.rollDeg, 5, 1e-6), 'euler round trip'); }

// frontal, known focal: sub-millimetre
{ const r = evaluate(base, frame, base.focalPx)!; ok(Math.abs(r.err.widthMm) < 0.3 && r.err.cornerMm < 0.5 && r.err.bridgeMm < 0.3, `frontal exact focal ${JSON.stringify(r.err)}`); ok(near(r.face.pdMm, 63, 0.3), 'pd recovered'); }

// grid: PD 54-70, 28-50 cm, yaw +-25, pitch +-10, roll +-10, face off-centre.
// (a) focal length known (the app reads the camera's field of view)  (b) unknown: the website assumes a typical webcam
for (const known of [true, false]) {
  let worstW = 0, worstC = 0, worstB = 0, n = 0, sumW = 0;
  for (const pd of [54, 60, 63, 66, 70]) for (const dist of [280, 380, 500]) for (const yaw of [-25, -20, -10, 0, 10, 20, 25]) for (const pitch of [-10, 0, 10]) for (const roll of [-10, 0, 8]) for (const fk of [1250, 1450, 1700]) {
    const r = evaluate({ ...base, pdMm: pd, distMm: dist, yaw, pitch, roll, focalPx: fk, offX: 12, offY: -15 }, frame, known ? fk : undefined);
    ok(!!r, 'measured'); if (!r) continue; n++; sumW += Math.abs(r.err.widthMm);
    worstW = Math.max(worstW, Math.abs(r.err.widthMm)); worstC = Math.max(worstC, r.err.cornerMm); worstB = Math.max(worstB, r.err.bridgeMm);
    ok(Math.abs(r.err.yawErr) < 2.5 && Math.abs(r.err.pitchErr) < 2.5, `pose ${yaw}/${pitch} -> ${r.face.yawDeg.toFixed(1)}/${r.face.pitchDeg.toFixed(1)}`);
  }
  console.log(`grid ${n} scenes, focal ${known ? 'known' : 'assumed'}: width mean ${(sumW / n).toFixed(2)} worst ${worstW.toFixed(2)} mm, corner worst ${worstC.toFixed(2)} mm, bridge worst ${worstB.toFixed(2)} mm`);
  ok(known ? worstW <= 2 && worstB <= 2 && worstC <= 3.5 : worstW <= 5 && worstB <= 2, `grid within tolerance (focal ${known ? 'known' : 'assumed'})`);
}

// scale really is metric: a wider frame is drawn wider by exactly the mm difference
{ const a = evaluate(base, frame, base.focalPx)!, b = evaluate(base, { ...frame, widthMm: 150 }, base.focalPx)!; const s = a.est.pxPerMmFrame; ok(near((b.est.affine.width - a.est.affine.width) / s, 10, 0.05), 'metafield mm drive the width'); }

// temple occlusion: the arm on the side turned away is hidden, the near one drawn; both stubs short when frontal
{
  const m = measureFace(landmarks({ ...base, yaw: 20 }), { w: base.w, h: base.h })!; const l = solveLayers(m, frame);
  const nearT = l.left!.near ? l.left! : l.right!, farT = l.left!.near ? l.right! : l.left!;
  // v5: the far arm is not drawn at all; facing the camera neither arm is (its own end piece hides it)
  ok(nearT.opacity > 0.95 && nearT.clip !== 'face' && farT.opacity < 0.05 && (farT.opacityNoMask ?? 1) < 0.05, `yaw 20: near ${nearT.opacity.toFixed(2)} far clip ${farT.clip} noMask ${farT.opacityNoMask}`);
  ok(nearT.lengthPx > 12 * l.pxPerMmFrame, `near arm has visible length ${(nearT.lengthPx / l.pxPerMmFrame).toFixed(1)} mm`);
  const m0 = measureFace(landmarks(base), { w: base.w, h: base.h })!; const l0 = solveLayers(m0, frame);
  ok(l0.left!.lengthPx < 25 * l0.pxPerMmFrame && near(l0.left!.lengthPx, l0.right!.lengthPx, 1), 'frontal arms are short, symmetric stubs');
}

// matrix3d maps the PNG corners onto the quad
{
  const q: [any, any, any, any] = [{ x: 10, y: 20 }, { x: 210, y: 30 }, { x: 200, y: 120 }, { x: 5, y: 100 }];
  const M = quadToMatrix3d(1000, 330, q);
  const map = (x: number, y: number) => { const w = M[3] * x + M[7] * y + M[15]; return { x: (M[0] * x + M[4] * y + M[12]) / w, y: (M[1] * x + M[5] * y + M[13]) / w }; };
  const c = [map(0, 0), map(1000, 0), map(1000, 330), map(0, 330)];
  ok(c.every((p, i) => near(p.x, q[i].x, 1e-6) && near(p.y, q[i].y, 1e-6)), 'matrix3d');
}

// PD tracker locks, One-Euro removes jitter, ML Kit fallback is labelled non-metric
{
  const t = new PdTracker();
  for (let i = 0; i < 30; i++) t.add(measureFace(landmarks({ ...base, noisePx: 0.6, seed: i + 3 }), { w: base.w, h: base.h })!);
  ok(near(t.pdMm!, 63, 1.5), `pd locked ${t.pdMm}`);
  const f = new OneEuro(1.2, 0.02); let lo = 1e9, hi = -1e9; const r = (i: number) => Math.sin(i * 12.9898) * 43758.5453 % 1;
  for (let i = 0; i < 120; i++) { const v = f.next(100 + r(i) * 2, i * 33); if (i > 30) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }
  ok(hi - lo < 4 * 0.7, `one-euro cuts jitter (input range 4, output ${(hi - lo).toFixed(2)})`);
  const k = measureFromEyes({ leftEye: { x: 400, y: 800 }, rightEye: { x: 640, y: 800 } }, { w: 1080, h: 1920 })!;
  ok(!k.metric && near(k.pxPerMm, 240 / 63, 1e-6), 'ml kit fallback uses assumed PD and says so');
  ok(fitVerdict(138, 146) === 'good' && fitVerdict(120, 150) === 'narrow' && fitVerdict(152, 140) === 'wide', 'verdict');
}

// v5: near PD, and the head tracker: learns facing the phone, then keeps size and place when the head turns or the phone comes closer
ok(near(nearPdMm(63, 420), 61.2, 0.1), `near pd ${nearPdMm(63, 420)}`);
{
  const T = new HeadTracker(63 / (1 - 12.7 / 432.7)); let m = null as ReturnType<HeadTracker['next']>, t = 0;
  for (let i = 0; i < 20; i++) m = T.next(landmarks({ ...base, distMm: 420 }), { w: base.w, h: base.h, focalPx: base.focalPx }, (t += 33));
  ok(T.ready && !!m && near(m.distMm, 420, 12), `learned, distance ${m?.distMm.toFixed(0)}`);
  for (let d = 420; d > 270; d -= 6) m = T.next(landmarks({ ...base, distMm: d }), { w: base.w, h: base.h, focalPx: base.focalPx }, (t += 33));
  ok(near(m!.distMm / 276, 1, 0.05), `follows a closer phone ${m!.distMm.toFixed(0)}`);
}
{ // never quite facing the phone: still measured after 2.5 s
  const T = new HeadTracker(); let t = 0; for (let i = 0; i < 110; i++) T.next(landmarks({ ...base, yaw: 14 }), { w: base.w, h: base.h }, (t += 33)); ok(T.ready, 'measured although turned 14 degrees');
}

// v6: the arm starts at the end piece: no gap, never higher than it, and its far end is smaller than its near end (perspective)
{
  const W = 200, H = 66, px = new Uint8ClampedArray(W * H * 4);   // front 140 x 46 mm: solid, end pieces 12 mm high from 6 mm under the top
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if ((x > 12 && x < 188) || (y >= 9 && y < 26)) px[(y * W + x) * 4 + 3] = 255;
  const strip = { width: 100, height: 16, data: new Uint8ClampedArray(6400).fill(255) }, fr: FrameSpec = { ...frame, temple: { w: 100, h: 16, lengthMm: 100, heightMm: 14, attachFrac: 0.5 } };
  const j = measureJoin({ width: W, height: H, data: px }, strip, fr)!; ok(!!j && near(j.r.top - j.r.bot, 11.9, 0.8) && near(j.r.x, 70, 0.8), `end piece ${JSON.stringify(j)}`);
  const f = measureFace(landmarks({ ...base, yaw: 25 }), { w: base.w, h: base.h })!, l = solveLayers(f, { ...fr, temple: { ...fr.temple!, join: j } }), a = l.left!.near ? l.left! : l.right!, q = a.quad!, e = a.join!;
  ok(Math.hypot(q[0].x - e[1].x, q[0].y - e[1].y) < 6 && Math.abs(q[3].y - q[0].y) <= Math.abs(e[2].y - e[1].y) * 1.03, 'arm starts at the end piece and is not higher');
  const arm2 = (part: number) => { const k = JSON.parse(JSON.stringify(j)) as NonNullable<typeof j>; k.metal = part; k.l.metal = (k.l.top + k.l.bot) / 2; k.r.metal = (k.r.top + k.r.bot) / 2; const w = solveLayers(f, { ...fr, temple: { ...fr.temple!, join: k } }), v = w.left!.near ? w.left! : w.right!; return (v.quad![0].y - q[0].y) / w.pxPerMmFrame; };
  ok(near(arm2(0.5), 0, 0.15), `inlay already level: ${arm2(0.5).toFixed(2)}`); ok(near(arm2(0.57), -0.85, 0.2), `inlay 0.85 mm low: arm goes up ${arm2(0.57).toFixed(2)}`); ok(near(arm2(0.8), 0, 0.01), `4 mm apart is not the same inlay ${arm2(0.8).toFixed(2)}`);
  ok(Math.abs(q[2].y - q[1].y) < Math.abs(q[3].y - q[0].y) && a.persp! > 1.1, 'far end smaller');
}

if (fail) process.exit(1);
console.log('tryon fit3d ok');
