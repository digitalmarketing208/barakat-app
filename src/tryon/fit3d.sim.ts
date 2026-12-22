// Ground-truth simulator for the try-on fit: a metric 3D head (MediaPipe canonical face, scaled to a chosen PD) and a
// metric 3D frame are projected by a real pinhole camera. The pipeline only sees the 2D landmarks, like on a phone.
// Used by fit3d.test.ts and by the audit report (tools/sim-report.ts). Not imported by the app.
import { FrameSpec, FaceMetric, IRIS_MM, LM, Layers, Mat3, P2, P3, eulerToR, measureFace, seat, solveLayers } from './fit3d';
const canon = require('./__fixtures__/canonical.json') as { v: number[][] };

export type Scene = { pdMm: number; distMm: number; yaw: number; pitch: number; roll: number; w: number; h: number; focalPx: number; offX?: number; offY?: number; irisMm?: number; noisePx?: number; seed?: number };

const ap = (R: Mat3, p: P3): P3 => ({ x: R[0] * p.x + R[1] * p.y + R[2] * p.z, y: R[3] * p.x + R[4] * p.y + R[5] * p.z, z: R[6] * p.x + R[7] * p.y + R[8] * p.z });
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 - 0.5; }; }

/** Head-axis coordinates (mm, origin = pupil mid-point at iris depth) of the 478 landmarks for a head with this PD. */
export function headPoints(pdMm: number, irisMm = IRIS_MM): P3[] {
  const V = canon.v;
  const eyeR = [33, 133, 159, 145].reduce((a, i) => [a[0] + V[i][0] / 4, a[1] + V[i][1] / 4, a[2] + V[i][2] / 4], [0, 0, 0]);
  const eyeL = [362, 263, 386, 374].reduce((a, i) => [a[0] + V[i][0] / 4, a[1] + V[i][1] / 4, a[2] + V[i][2] / 4], [0, 0, 0]);
  const k = pdMm / (eyeL[0] - eyeR[0]);
  const O = [(eyeL[0] + eyeR[0]) / 2, (eyeL[1] + eyeR[1]) / 2, (eyeL[2] + eyeR[2]) / 2];
  const pts: P3[] = V.map((v) => ({ x: (v[0] - O[0]) * k, y: (v[1] - O[1]) * k, z: (v[2] - O[2]) * k }));
  const r = irisMm / 2;
  // MediaPipe order: 468 centre + 4 ring points (image-right, top, image-left, bottom) of the subject's right eye, then 473.. the left
  for (const cx of [-pdMm / 2, pdMm / 2]) pts.push({ x: cx, y: 0, z: 0 }, { x: cx + r, y: 0, z: 0 }, { x: cx, y: r, z: 0 }, { x: cx - r, y: 0, z: 0 }, { x: cx, y: -r, z: 0 });
  return pts;
}

export function camera(sc: Scene) {
  const R = eulerToR(sc.yaw, sc.pitch, sc.roll);
  const T = { x: sc.offX ?? 0, y: sc.offY ?? 0, z: sc.distMm };          // pupil mid-point in camera space (z = depth)
  const proj = (p: P3): P2 & { depth: number } => {
    const c = ap(R, p); const depth = T.z - c.z;
    return { x: sc.w / 2 + (sc.focalPx * (T.x + c.x)) / depth, y: sc.h / 2 - (sc.focalPx * (T.y + c.y)) / depth, depth };
  };
  return { R, proj };
}

/** What MediaPipe would output for this scene: x, y in px, z in px relative to the head centre (negative = nearer). */
export function landmarks(sc: Scene): P3[] {
  const { proj } = camera(sc);
  const s = sc.focalPx / sc.distMm;
  const n = rng(sc.seed ?? 1);
  return headPoints(sc.pdMm, sc.irisMm).map((p) => {
    const q = proj(p);
    const j = sc.noisePx ?? 0;
    return { x: q.x + n() * 2 * j, y: q.y + n() * 2 * j, z: (q.depth - (sc.distMm + 40)) * s + n() * 2 * j };
  });
}

/** True head measurements (what a perfect tracker would report), for the physical seat rule. */
export function trueFace(sc: Scene): FaceMetric {
  const H = headPoints(sc.pdMm);
  const { R } = camera(sc);
  return {
    pxPerMm: sc.focalPx / sc.distMm, mid: { x: sc.w / 2 + (sc.focalPx * (sc.offX ?? 0)) / sc.distMm, y: sc.h / 2 - (sc.focalPx * (sc.offY ?? 0)) / sc.distMm },
    R, yawDeg: sc.yaw, pitchDeg: sc.pitch, rollDeg: sc.roll, pdMm: sc.pdMm,
    noseUpMm: H[LM.nasion].y, noseOffMm: H[LM.nasion].x, earHalfMm: (H[LM.earL].x - H[LM.earR].x) / 2,
    distMm: sc.distMm, pp: { x: sc.w / 2, y: sc.h / 2 }, metric: true,
  };
}

export type Err = { widthMm: number; centreXMm: number; centreYMm: number; cornerMm: number; bridgeMm: number; symMm: number; scalePct: number; yawErr: number; pitchErr: number };

/** Run the pipeline on the scene's landmarks and compare the drawn frame with the physically placed one. */
export function evaluate(sc: Scene, frame: FrameSpec, assumeFocal?: number): { err: Err; est: Layers; face: FaceMetric } | null {
  const face = measureFace(landmarks(sc), { w: sc.w, h: sc.h, focalPx: assumeFocal });
  if (!face) return null;
  const est = solveLayers(face, frame);
  // truth: same frame, placed by the same physical rule on the true head, projected by the true camera
  const tf = trueFace(sc);
  const C = seat(tf, frame);
  const { proj } = camera(sc);
  const L = -frame.cxFrac * frame.widthMm, Rr = (1 - frame.cxFrac) * frame.widthMm, T = frame.cyFrac * frame.heightMm, B = -(1 - frame.cyFrac) * frame.heightMm;
  const tq = [[L, T], [Rr, T], [Rr, B], [L, B]].map(([x, y]) => proj({ x: C.x + x, y: C.y + y, z: C.z }));
  const sT = sc.focalPx / proj(C).depth;                       // true px per mm at the frame
  const d = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.y - b.y);
  const wEst = (d(est.quad[0], est.quad[1]) + d(est.quad[3], est.quad[2])) / 2, wTrue = (d(tq[0], tq[1]) + d(tq[3], tq[2])) / 2;
  const cen = (q: P2[]) => ({ x: (q[0].x + q[1].x + q[2].x + q[3].x) / 4, y: (q[0].y + q[1].y + q[2].y + q[3].y) / 4 });
  const ce = cen(est.quad), ct = cen(tq);
  // bridge centre against the true nose mid-line at frame depth, and lens-centre symmetry about the pupils
  const H = headPoints(sc.pdMm);
  const noseT = proj({ x: H[LM.nasion].x, y: C.y, z: C.z });
  const M = est.matrix3d; const mx = frame.cxFrac * frame.w, my = frame.cyFrac * frame.h; const mw = M[3] * mx + M[7] * my + M[15];
  const bEst = { x: (M[0] * mx + M[4] * my + M[12]) / mw, y: (M[1] * mx + M[5] * my + M[13]) / mw };
  const pupR = proj(H[468]), pupL = proj(H[473]);
  // symmetry: the frame centre against the centre the pupils ask for (true pupils projected onto the frame plane)
  const pm = proj({ x: 0, y: C.y, z: C.z });
  const sym = Math.abs(bEst.x - pm.x) / sT; void pupR; void pupL;
  return {
    face, est,
    err: {
      widthMm: (wEst - wTrue) / sT, centreXMm: (ce.x - ct.x) / sT, centreYMm: (ce.y - ct.y) / sT,
      cornerMm: Math.max(...est.quad.map((p, i) => d(p, tq[i]))) / sT,
      bridgeMm: d(bEst, noseT) / sT, symMm: sym,
      scalePct: (face.pxPerMm / (sc.focalPx / sc.distMm) - 1) * 100,
      yawErr: face.yawDeg - sc.yaw, pitchErr: face.pitchDeg - sc.pitch,
    },
  };
}
