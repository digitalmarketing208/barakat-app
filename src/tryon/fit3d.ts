// True-scale 2.5D glasses fit. Pure maths, no React Native imports: the same file runs in the app, in Node tests,
// in the audit harness (tools/fit-cli.ts) and, bundled, on the website (theme asset tryon-fit.js).
//
// Input : face landmarks in image pixels (MediaPipe Face Landmarker, 478 points with iris) or an ML Kit sample.
// Output: where to draw the product's own cut-out photo (front) and its real temple arm, in pixels.
//
// Scale is metric: the human iris is 11.7 +/- 0.5 mm wide, so iris pixels give pixels-per-millimetre; the frame's
// millimetres come from the Shopify metafields (lens_width, bridge_width) baked into the asset manifest.

export type P2 = { x: number; y: number };
export type P3 = { x: number; y: number; z: number };
export type Mat3 = [number, number, number, number, number, number, number, number, number]; // row-major, head -> camera

export const IRIS_MM = 11.7;
/** Frame front plane ahead of the iris plane: 3 mm cornea + 12 mm vertex distance. */
export const FRAME_Z_MM = 15;
export const TEMPLE_REACH_MM = 95;
export const NOSE_OFF_MAX_MM = 1.2;
export const DEFAULT_PD_MM = 63;
/** Children (frames tagged Kids): mean PD at 6-12 years. Used only when there is no iris scale. */
export const KIDS_PD_MM = 54;
/** Canonical head: nasion 6.5 mm above the pupil line and 17.7 mm ahead of the eye-corner plane. */
export const NOSE_UP_REF_MM = 6.5;
export const NOSE_FWD_REF_MM = 17.7;
/** The MediaPipe ear landmark (234 / 454) is the face outline at tragus height; the arm rests on top of the ear, ~22 mm higher. */
export const EAR_TOP_ABOVE_LM_MM = 22;
/** v5: the pupil sits this far in front of the centre of the eyeball. The eyes keep looking at the phone while the head
 *  turns, so the pupils stay put and only the eyeball centres move with the head. */
export const EYE_RADIUS_MM = 12.7;
/** v5: MediaPipe's depth is too large (about 1.35 x on 14 lab heads with known geometry). */
export const MESH_DEPTH = 0.7;
export const FACE_OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109] as const;

/** One entry of the asset manifest (built by tools/build_assets.py from the product photos + metafields). */
export type FrameSpec = {
  /** PNG size in px and the millimetres it covers. */
  w: number; h: number; widthMm: number; heightMm: number;
  /** Boxing centre (midway between the lenses, on the datum line) as a fraction of the PNG. */
  cxFrac: number; cyFrac: number;
  /** Underside of the bridge and hinge height, mm above the datum line. */
  bridgeUnderMm: number; hingeUpMm: number;
  /** Half the width of the front (centre -> hinge), mm; offset of the boxing centre from the middle of the front. */
  hingeXMm: number; centreOffMm?: number;
  temple?: { w: number; h: number; lengthMm: number; heightMm: number; attachFrac: number; join?: ArmJoin };
};

/** v6: the end piece of the front where an arm meets it, mm from the boxing centre (x: always positive = outwards, y: up). */
export type EndPiece = { x: number; xIn: number; top: number; bot: number;
  /** height of a metal inlay (spear, T bar) that runs over the edge to the arm: mm above the datum line. */ metal?: number };
/** v6: measured once from the two pictures (measureJoin). t0 / t1: where the arm itself starts and ends in the height of its strip, at the hinge. */
export type ArmJoin = { l: EndPiece; r: EndPiece; t0: number; t1: number; /** the same inlay on the strip, as a part of its height */ metal?: number };

export type FaceMetric = {
  /** Pixels per millimetre at the depth of the eyes. */
  pxPerMm: number;
  /** Mid-point between the pupils, px. */
  mid: P2;
  /** Head orientation (columns = head right / up / forward in camera axes: x right, y up, z towards the camera). */
  R: Mat3;
  yawDeg: number; pitchDeg: number; rollDeg: number;
  pdMm: number;
  /** Nasion (landmark 168) relative to the pupil mid-point, in head axes, mm. */
  noseUpMm: number; noseOffMm: number;
  /** Half head width at the ears, mm. */
  earHalfMm: number;
  /** Estimated camera distance, mm. */
  distMm: number;
  /** Principal point (image centre), px. */
  pp: P2;
  /** False when no iris was available and the scale rests on an assumed PD. */
  metric: boolean;
  /** v3: nasion ahead of the eye-corner plane, mm (deep-set eyes / flat or high nose bridge). */
  noseFwdMm?: number;
  /** v3: ear landmark relative to the pupil line: up (mm) and behind the eye-corner plane (mm, positive = back). */
  earUpMm?: number; earBackMm?: number;
  /** v3: face outline in px (MediaPipe face oval), the 2D occluder for the arm on the far side. */
  oval?: P2[];
  /** v3: 0..1 trust in the metric scale; reasons list why it is low (worn glasses, glare, eyes half closed, strong turn). */
  quality?: number; flags?: string[];
};

export type TempleLayer = { from: P2; to: P2; lengthPx: number; heightPx: number; angleDeg: number; opacity: number; attachFrac: number; near: boolean;
  /** v3: 'face' = draw only outside the face outline (far arm passing behind the head); fadeFrom = fraction of the length where the ear / hair fade starts. */
  clip?: 'face' | null; fadeFrom?: number; opacityNoMask?: number;
  /** v6: corners of the arm strip: hinge top, ear top, ear bottom, hinge bottom (px), and the CSS matrix for an element of the strip's own size. */
  quad?: [P2, P2, P2, P2]; matrix3d?: number[];
  /** v6: side wall of the end piece, drawn UNDER the front and in the front's own colour: inner top, outer top, outer bottom, inner bottom (px). */
  join?: [P2, P2, P2, P2];
  /** v6: camera distance of the ear end / of the hinge. Screen fraction s of the arm -> strip fraction: s / (persp - s * (persp - 1)). */
  persp?: number;
  /** v6: the line along which the picture is tested for hair and cloth. It belongs to the head, not to the frame, so all frames get the same answer. */
  probe?: { from: P2; to: P2 } };
export type Layers = {
  /** tl, tr, br, bl of the front PNG, px. */
  quad: [P2, P2, P2, P2];
  /** CSS matrix3d (column-major, 16 numbers) mapping an element of size (w x h) px with transform-origin 0 0 onto the quad. */
  matrix3d: number[];
  /** Affine fallback for renderers without perspective: centre, width, roll, horizontal squash. */
  affine: { cx: number; cy: number; width: number; height: number; rotDeg: number; scaleX: number };
  left?: TempleLayer; right?: TempleLayer;
  shadow: { dx: number; dy: number; blurPx: number; opacity: number };
  pxPerMmFrame: number;
  /** Fit facts for the UI and the audit, mm. */
  info: { frameWidthMm: number; faceWidthMm: number; pupilAboveDatumMm: number; bridgeOffMm: number; /** v3: boxing centre in head axes, mm */ seatMm?: P3 };
};

// ---------- small vector helpers ----------
const sub = (a: P3, b: P3): P3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const dot = (a: P3, b: P3) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: P3, b: P3): P3 => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x });
const norm = (a: P3): P3 => { const n = Math.hypot(a.x, a.y, a.z) || 1; return { x: a.x / n, y: a.y / n, z: a.z / n }; };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const deg = (r: number) => (r * 180) / Math.PI;
const rad = (d: number) => (d * Math.PI) / 180;
const smoothstep = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Rotation from yaw (turn left/right), pitch (nod) and roll (tilt), degrees. R = Rz(roll) * Rx(pitch) * Ry(yaw). */
export function eulerToR(yawDeg: number, pitchDeg: number, rollDeg: number): Mat3 {
  const cy = Math.cos(rad(yawDeg)), sy = Math.sin(rad(yawDeg));
  const cp = Math.cos(rad(pitchDeg)), sp = Math.sin(rad(pitchDeg));
  const cr = Math.cos(rad(rollDeg)), sr = Math.sin(rad(rollDeg));
  // Ry
  const a: Mat3 = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
  const b: Mat3 = [1, 0, 0, 0, cp, -sp, 0, sp, cp];
  const c: Mat3 = [cr, -sr, 0, sr, cr, 0, 0, 0, 1];
  return mul(c, mul(b, a));
}
export function mul(a: Mat3, b: Mat3): Mat3 {
  const o = [0, 0, 0, 0, 0, 0, 0, 0, 0] as Mat3;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c];
  return o;
}
const apply = (R: Mat3, p: P3): P3 => ({ x: R[0] * p.x + R[1] * p.y + R[2] * p.z, y: R[3] * p.x + R[4] * p.y + R[5] * p.z, z: R[6] * p.x + R[7] * p.y + R[8] * p.z });
export function rToEuler(R: Mat3): { yawDeg: number; pitchDeg: number; rollDeg: number } {
  // inverse of eulerToR
  const pitch = Math.asin(clamp(R[7], -1, 1));
  const yaw = Math.atan2(-R[6], R[8]);
  const roll = Math.atan2(-R[1], R[4]);
  return { yawDeg: deg(yaw), pitchDeg: deg(pitch), rollDeg: deg(roll) };
}

// ---------- MediaPipe Face Landmarker (478 points) ----------
export const LM = {
  rOut: 33, rIn: 133, lIn: 362, lOut: 263, top: 10, chin: 152, nasion: 168, sellion: 6,
  earR: 234, earL: 454, irisA: 468, irisB: 473,
} as const;

export type MeshOpts = {
  /** Image size in px (landmarks must already be in px: x*w, y*h, z*w). */
  w: number; h: number;
  /** Camera focal length in px if known (EXIF / camera API). Default: a typical phone front camera. */
  focalPx?: number;
  /** Person's pupillary distance if already known (locks the scale to it). */
  pdMm?: number;
};

/**
 * v5: the PD on a prescription is for looking far away. Looking at a phone the eyes turn inwards, so the camera sees a
 * smaller distance: 1.9 mm less at 42 cm for a PD of 63 (camera lab, 25 Dec 2026).
 */
export function nearPdMm(farPdMm: number, distMm = 420): number {
  return farPdMm * (1 - EYE_RADIUS_MM / (clamp(distMm, 220, 900) + EYE_RADIUS_MM));
}

/** Typical selfie camera / webcam: about 70 deg across the long side (phones 64-76 deg). */
export const defaultFocal = (w: number, h: number) => 0.72 * Math.max(w, h);

/**
 * Measure the face from 478 MediaPipe landmarks given in pixels (z in the same pixel scale, negative = nearer).
 * Returns null when the iris points are missing or degenerate.
 */
export function measureFace(lm: ArrayLike<P3>, o: MeshOpts): FaceMetric | null {
  if (!lm || lm.length < 478) return null;
  // camera axes: x right, y up, z towards the camera
  const P = (i: number): P3 => ({ x: lm[i].x, y: -lm[i].y, z: -lm[i].z });
  const ex = norm(sub(P(LM.lOut), P(LM.rOut)));
  const up1 = sub(P(LM.top), P(LM.chin));
  // in the canonical head the forehead-to-chin line leans 0.72 deg forward of the true vertical
  const fwd = norm(cross(ex, up1));
  const up0 = { x: up1.x - fwd.x * 0.01262 * Math.hypot(up1.x, up1.y, up1.z), y: up1.y - fwd.y * 0.01262 * Math.hypot(up1.x, up1.y, up1.z), z: up1.z - fwd.z * 0.01262 * Math.hypot(up1.x, up1.y, up1.z) };
  const ez = norm(cross(ex, up0));
  const ey = cross(ez, ex);
  const R: Mat3 = [ex.x, ey.x, ez.x, ex.y, ey.y, ez.y, ex.z, ey.z, ez.z];
  const e = rToEuler(R);
  // iris size, corrected for the foreshortening of the eye plane
  // (measured against the viewing ray to the face, not the optical axis: an off-centre face is seen slightly from the side)
  const f = o.focalPx ?? defaultFocal(o.w, o.h);
  const c0 = { x: (lm[LM.irisA].x + lm[LM.irisB].x) / 2, y: (lm[LM.irisA].y + lm[LM.irisB].y) / 2 };
  const ray = norm({ x: -(c0.x - o.w / 2), y: c0.y - o.h / 2, z: f });
  const fh = Math.sqrt(Math.max(0.2, 1 - dot(ex, ray) ** 2)), fv = Math.sqrt(Math.max(0.2, 1 - dot(ey, ray) ** 2));
  const d2 = (a: number, b: number) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y);
  let acc = 0, wsum = 0;
  const irisEach: number[] = []; let ovalness = 0;
  for (const c of [LM.irisA, LM.irisB]) {
    const dh = d2(c + 1, c + 3) / fh, dv = d2(c + 2, c + 4) / fv;
    if (!(dh > 1) || !(dv > 1)) return null;
    acc += dh * 0.65 + dv * 0.35; wsum += 1;
    irisEach.push(dh * 0.65 + dv * 0.35); ovalness = Math.max(ovalness, Math.abs(dh / dv - 1));
  }
  const irisPx = acc / wsum;
  const a = lm[LM.irisA], b = lm[LM.irisB];
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const ipdPx = Math.hypot(a.x - b.x, a.y - b.y) / fh;
  let pxPerMm = irisPx / IRIS_MM;
  let pdMm = ipdPx / pxPerMm;
  if (o.pdMm && o.pdMm > 40 && o.pdMm < 80) { pdMm = o.pdMm; pxPerMm = ipdPx / pdMm; }
  const distMm = f / pxPerMm;
  // eye-plane origin in 3D (iris x/y, eye-corner depth)
  const zEye = (P(LM.rOut).z + P(LM.rIn).z + P(LM.lIn).z + P(LM.lOut).z) / 4;
  const O: P3 = { x: mid.x, y: -mid.y, z: zEye };
  const n = sub(P(LM.nasion), O);
  const earR = sub(P(LM.earR), O), earL = sub(P(LM.earL), O);
  // v3 trust in the scale: the two irises of one person are the same size, round, and the PD is human
  const flags: string[] = [];
  // (only judged near-frontal: on a turned head the nearer iris is legitimately larger)
  const asym = Math.abs(e.yawDeg) < 10 ? Math.abs(irisEach[0] - irisEach[1]) / irisPx : 0;
  if (asym > 0.08) flags.push('iris-asymmetry');          // worn glasses (prescription lenses magnify unevenly), glare, one eye half closed
  if (ovalness > 0.18) flags.push('iris-not-round');
  if (!o.pdMm && (pdMm < 44 || pdMm > 76)) flags.push('pd-out-of-range');
  if (Math.abs(e.yawDeg) > 30 || Math.abs(e.pitchDeg) > 25) flags.push('strong-turn');
  if (irisPx < 7) flags.push('face-too-small');
  const quality = clamp(1 - asym * 4 - Math.max(0, ovalness - 0.08) * 2 - (flags.includes('pd-out-of-range') ? 0.5 : 0) - (irisPx < 7 ? 0.3 : 0), 0, 1);
  const earUp = (dot(earL, ey) + dot(earR, ey)) / 2 / pxPerMm, earBack = -(dot(earL, ez) + dot(earR, ez)) / 2 / pxPerMm;
  return {
    noseFwdMm: dot(n, ez) / pxPerMm, earUpMm: earUp, earBackMm: earBack,
    oval: FACE_OVAL.map((i) => ({ x: lm[i].x, y: lm[i].y })), quality, flags,
    pxPerMm, mid, R, ...e, pdMm,
    noseUpMm: dot(n, ey) / pxPerMm, noseOffMm: dot(n, ex) / pxPerMm,
    // the ears sit ~58 mm behind the eyes, so the camera sees them smaller: undo that
    earHalfMm: ((dot(earL, ex) - dot(earR, ex)) / 2 / pxPerMm) * (1 + 58 / distMm),
    distMm, pp: { x: o.w / 2, y: o.h / 2 }, metric: true,
  };
}

/** ML Kit (no iris): the scale rests on an assumed or user-entered PD. yaw/pitch/roll in degrees as ML Kit reports them. */
export function measureFromEyes(s: { leftEye: P2; rightEye: P2; yawDeg?: number; pitchDeg?: number; rollDeg?: number; faceWidthPx?: number },
  o: { w: number; h: number; pdMm?: number; focalPx?: number; yawSign?: 1 | -1; kids?: boolean }): FaceMetric | null {
  const a = s.leftEye.x <= s.rightEye.x ? s.leftEye : s.rightEye, b = a === s.leftEye ? s.rightEye : s.leftEye;
  const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
  if (!Number.isFinite(dist) || dist < 4) return null;
  const yaw = clamp((s.yawDeg ?? 0) * (o.yawSign ?? 1), -60, 60), pitch = clamp(s.pitchDeg ?? 0, -40, 40);
  const roll = -deg(Math.atan2(dy, dx)); // image y is down
  const R = eulerToR(yaw, pitch, roll);
  const fh = Math.sqrt(Math.max(0.2, 1 - R[6] * R[6]));
  const pdMm = o.pdMm ?? (o.kids ? KIDS_PD_MM : DEFAULT_PD_MM);
  const pxPerMm = dist / fh / pdMm;
  const f = o.focalPx ?? defaultFocal(o.w, o.h);
  return {
    // v5: the pupils mark the eyeball centres (the gaze stays on the phone), 12.7 mm behind the origin of the head axes
    pxPerMm, mid: { x: (a.x + b.x) / 2 + pxPerMm * EYE_RADIUS_MM * R[2], y: (a.y + b.y) / 2 - pxPerMm * EYE_RADIUS_MM * R[5] }, R, yawDeg: yaw, pitchDeg: pitch, rollDeg: roll, pdMm,
    noseUpMm: 6.5, noseOffMm: 0, earHalfMm: s.faceWidthPx ? clamp(s.faceWidthPx / pxPerMm / 2, o.kids ? 54 : 60, 85) : o.kids ? 64 : 73,
    distMm: f / pxPerMm, pp: { x: o.w / 2, y: o.h / 2 }, metric: !!o.pdMm, quality: o.pdMm ? 0.8 : 0.4, flags: o.pdMm ? [] : ['assumed-pd'],
  };
}

// ---------- projection ----------
/** Project a point given in head axes (mm, origin = pupil mid-point) to image px with a pinhole camera. */
export function project(face: FaceMetric, p: P3): P2 {
  const c = apply(face.R, p);
  const k = face.distMm / Math.max(face.distMm - c.z, face.distMm * 0.3);
  const s = face.pxPerMm * k;
  // the second term is the perspective drift of an off-centre face
  return { x: face.mid.x + s * c.x + (face.mid.x - face.pp.x) * (k - 1), y: face.mid.y - s * c.y + (face.mid.y - face.pp.y) * (k - 1) };
}

/** Homography (unit rect w x h -> quad) as a CSS matrix3d. */
export function quadToMatrix3d(w: number, h: number, q: [P2, P2, P2, P2]): number[] {
  const [p0, p1, p2, p3] = q; // tl tr br bl
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
  const den = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / den, hh = (dx1 * dy3 - dx3 * dy1) / den;
  const a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + hh * p3.x, c = p0.x;
  const d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + hh * p3.y, f = p0.y;
  // unit square -> quad is [[a b c][d e f][g hh 1]]; rescale the input from (w, h) px
  return [a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, c, f, 0, 1];
}

export type SolveOpts = { frameZMm?: number; /** @deprecated unused */ seatDropMm?: number; templeReachMm?: number };

/** Where the frame sits on this face: the frame's boxing centre in head axes, mm. */
export function seat(face: FaceMetric, frame: FrameSpec, o: SolveOpts = {}): P3 {
  // Height: opticians fit the pupils 2 - 4.5 mm above the datum line (the lens mid-height). A high-arched bridge
  // (aviators, keyhole) sits lower on the nose, a low saddle bridge higher: +-1 mm around 3 mm from the bridge geometry.
  void o.seatDropMm;
  // v3: the frame rests on THIS nose. A nose root higher than the canonical 6.5 mm above the pupil line carries the frame
  // higher (pupils lower in the lens), a low / flat root lets it sit lower. Landmark noise -> follow it by 60 %.
  const noseUp = Number.isFinite(face.noseUpMm) ? clamp(face.noseUpMm, NOSE_UP_REF_MM - 5, NOSE_UP_REF_MM + 5) : NOSE_UP_REF_MM;
  const down = clamp(3 + 0.2 * (frame.bridgeUnderMm - 8) - 0.6 * (noseUp - NOSE_UP_REF_MM), 1.0, 6.0);
  // v3 depth: the bridge sits on the nose root, so deep-set eyes (nose root far ahead of the eyes) push the frame plane
  // forward and a flat root pulls it in. MediaPipe depth is the weakest coordinate -> follow it by 50 %, 11..19 mm.
  const zAuto = FRAME_Z_MM + 0.5 * (clamp(face.noseFwdMm ?? NOSE_FWD_REF_MM, NOSE_FWD_REF_MM - 8, NOSE_FWD_REF_MM + 8) - NOSE_FWD_REF_MM);
  // sideways the frame follows the nose, but only as far as a real nose strays from the pupil mid-line (the rest is tracker noise)
  // When the head is turned the nose offset is polluted by depth error (14 mm x sin(yaw error)): trust it less.
  const lim = NOSE_OFF_MAX_MM * (1 - 0.55 * Math.min(1, Math.abs(face.yawDeg) / 12));
  return { x: clamp(face.noseOffMm, -lim, lim), y: -down, z: o.frameZMm ?? zAuto };
}

/** RGBA pixels of a picture (canvas ImageData, or decoded file). */
export type Pixels = { width: number; height: number; data: ArrayLike<number> };

/**
 * v6: where the arms meet this front, read from the outline of the front's own picture, and the part of the arm strip that is really arm.
 * Pure and quick (one pass per picture); run it once per frame, or read the result from the manifest (spec.temple.join).
 */
export function measureJoin(front: Pixels, arm: Pixels | null, frame: FrameSpec): ArmJoin | undefined {
  const T = frame.temple; if (!T) return undefined;
  let t0 = 0, t1 = 1;
  if (arm) {   // the first 4 mm of the strip, without its very first pixels
    const a0: number[] = [], a1: number[] = [], n = Math.max(3, Math.round((arm.width / T.lengthMm) * 4));
    for (let x = 1; x < n; x++) {
      let lo = -1, hi = -1; for (let y = 0; y < arm.height; y++) if (arm.data[(y * arm.width + x) * 4 + 3] > 127) { if (lo < 0) lo = y; hi = y; }
      if (lo >= 0) { a0.push(lo); a1.push(hi + 1); }
    }
    if (a0.length > 2) { t0 = med(a0) / arm.height; t1 = med(a1) / arm.height; }
  }
  /** centre of one bright band in the rows a..b of the columns x0..x1; undefined when there is none, or more than one */
  const band = (p: Pixels, x0: number, x1: number, a: number, b: number, perMm: number): number | undefined => {
    const v: number[] = [], lo = Math.max(0, Math.min(x0, x1)), hi = Math.min(p.width - 1, Math.max(x0, x1));
    for (let y = a; y <= b; y++) { const c: number[] = []; for (let x = lo; x <= hi; x++) { const q = (y * p.width + x) * 4; if (p.data[q + 3] > 200) c.push(0.3 * p.data[q] + 0.59 * p.data[q + 1] + 0.11 * p.data[q + 2]); } v.push(c.length ? med(c) : 0); }
    if (v.length < 6) return undefined;
    const base = med(v), on = v.map((k) => k > base + 70), e = Math.round(0.4 * perMm); let s = -1, runs: [number, number][] = [];
    for (let i = 0; i <= v.length; i++) { if (i < v.length && on[i]) { if (s < 0) s = i; } else if (s >= 0) { if (i - s >= 0.5 * perMm && s > e && i < v.length - e) runs.push([s, i]); s = -1; } }
    return runs.length === 1 && runs[0][1] - runs[0][0] < v.length * 0.75 ? a + (runs[0][0] + runs[0][1]) / 2 : undefined;
  };
  const W = front.width, Hh = front.height, px = W / frame.widthMm, cx = frame.cxFrac * W, cy = frame.cyFrac * Hh;
  const natTop = frame.hingeUpMm + T.attachFrac * T.heightMm - t0 * T.heightMm, real = (t1 - t0) * T.heightMm;
  const solid = (x: number, y: number) => x >= 0 && x < W && y >= 0 && y < Hh && front.data[(y * W + x) * 4 + 3] > 127;
  const one = (side: 1 | -1): EndPiece | null => {
    const outer: number[] = [];   // outermost solid pixel of every row
    for (let y = 0; y < Hh; y++) { let x = side > 0 ? W - 1 : 0, k = 0; while (k < W / 3 && !solid(x, y)) { x -= side; k++; } outer.push(k < W / 3 ? x : NaN); }
    const y0 = Math.max(0, Math.round(cy - natTop * px)), y1 = Math.min(Hh - 1, Math.round(cy - (natTop - real) * px));
    let edge = NaN; for (let y = Math.max(0, y0 - Math.round(2 * px)); y <= Math.min(Hh - 1, y1 + Math.round(2 * px)); y++) if (!(side * (outer[y] - edge) <= 0) && outer[y] === outer[y]) edge = outer[y];
    if (edge !== edge) return null;
    // height of the end piece 2.5 mm inside its outer edge, around the middle of the arm
    const col = edge - side * Math.round(2.5 * px), ym = Math.round((y0 + y1) / 2); let ys = -1;
    for (let k = 0; k < 8 * px && ys < 0; k++) { if (solid(col, ym - k)) ys = ym - k; else if (solid(col, ym + k)) ys = ym + k; }
    if (ys < 0) return null;
    let a = ys, b = ys; while (solid(col, a - 1)) a--; while (solid(col, b + 1)) b++;
    // a front that goes on far below (a deep square rim) is not all end piece: the arm's own height decides there
    let inn = edge; for (let y = a; y <= Math.min(b, a + Math.round((real * 1.15 + 1) * px)); y++) if (side * (outer[y] - inn) < 0) inn = outer[y];
    const mb = band(front, edge - side * Math.round(0.7 * px), edge - side * Math.round(1.7 * px), a, b, px);
    return { ...(mb === undefined ? {} : { metal: (cy - mb) / px }), x: side * (edge + (side > 0 ? 1 : 0) - cx) / px, xIn: Math.max(side * (inn - cx) / px, side * (edge - cx) / px - 6), top: (cy - a) / px, bot: (cy - b - 1) / px };
  };
  const l = one(-1), r = one(1); if (!l || !r) return undefined;
  const q = (v: number, d: number) => Math.round(v * d) / d, f = (e: EndPiece): EndPiece => ({ ...(e.metal === undefined ? {} : { metal: q(e.metal, 100) }), x: q(e.x, 100), xIn: q(e.xIn, 100), top: q(e.top, 100), bot: q(e.bot, 100) });
  const am = arm ? arm.width / T.lengthMm : 0, mt = arm ? band(arm, Math.round(0.4 * am), Math.round(1.4 * am), Math.round(t0 * arm.height), Math.round(t1 * arm.height) - 1, am) : undefined;
  return { l: f(l), r: f(r), t0: q(t0, 1e4), t1: q(t1, 1e4), ...(mt === undefined ? {} : { metal: q(mt / arm!.height, 1e4) }) };
}
const med = (v: number[]) => { const c = [...v].sort((a, b) => a - b); return c[c.length >> 1]; };

export function solveLayers(face: FaceMetric, frame: FrameSpec, o: SolveOpts = {}): Layers {
  const C = seat(face, frame, o);
  const L = -frame.cxFrac * frame.widthMm, Rr = (1 - frame.cxFrac) * frame.widthMm;
  const T = frame.cyFrac * frame.heightMm, B = -(1 - frame.cyFrac) * frame.heightMm;
  const at = (x: number, y: number, z = 0): P2 => project(face, { x: C.x + x, y: C.y + y, z: C.z + z });
  const quad: [P2, P2, P2, P2] = [at(L, T), at(Rr, T), at(Rr, B), at(L, B)];
  const c2 = at(0, 0);
  const kC = face.distMm / (face.distMm - apply(face.R, C).z);
  const pxPerMmFrame = face.pxPerMm * kC;
  const off = frame.centreOffMm ?? 0;
  const out: Layers = {
    quad, matrix3d: quadToMatrix3d(frame.w, frame.h, quad),
    affine: {
      cx: (quad[0].x + quad[1].x + quad[2].x + quad[3].x) / 4, cy: (quad[0].y + quad[1].y + quad[2].y + quad[3].y) / 4,
      width: frame.widthMm * pxPerMmFrame, height: frame.heightMm * pxPerMmFrame,
      rotDeg: deg(Math.atan2(quad[1].y - quad[0].y + quad[2].y - quad[3].y, quad[1].x - quad[0].x + quad[2].x - quad[3].x)),
      scaleX: clamp(Math.sqrt(1 - face.R[6] * face.R[6]), 0.5, 1),
    },
    shadow: { dx: -face.R[1] * 1.2 * pxPerMmFrame, dy: face.R[4] * 1.6 * pxPerMmFrame, blurPx: 1.8 * pxPerMmFrame, opacity: 0.22 },
    pxPerMmFrame,
    info: {
      frameWidthMm: frame.hingeXMm * 2, faceWidthMm: face.earHalfMm * 2,
      pupilAboveDatumMm: -C.y, bridgeOffMm: 0, seatMm: C,
    },
  };
  out.info.bridgeOffMm = C.x - face.noseOffMm; void c2;
  if (frame.temple) {
    // v3: the ear is further back on a big head and nearer on a child's: reach follows the head width (75 mm half-width = 100 mm)
    const reach = Math.min(o.templeReachMm ?? 100 * clamp(face.earHalfMm / 75, 0.8, 1.1), frame.temple.lengthMm + 6);
    const T_ = frame.temple, H = T_.heightMm, J = T_.join;
    const mk = (side: 1 | -1): TempleLayer => {
      // v6: the arm is a flat strip in space, seen in perspective: it starts at the outer edge of the end piece and runs back to the ear
      const natTop = frame.hingeUpMm + T_.attachFrac * H - (J ? J.t0 : 0) * H, real = (J ? J.t1 - J.t0 : 1) * H;
      const E: EndPiece = J ? (side < 0 ? J.l : J.r) : { x: frame.hingeXMm + side * -off, xIn: frame.hingeXMm + side * -off - 1.5, top: natTop, bot: natTop - real };
      const run = Math.max(1, E.top - E.bot), thick = real > 0.6 * run;
      // height at the hinge: the arm's own, never more than the end piece; two photos differ by some 15 %, so a nearly equal height is made equal
      const kN = thick ? Math.min(1.15, run / real) : 1, kF = clamp(kN, 0.85, 1.1), h = real * kN;
      // an arm as high as the end piece sits flush with it; a thin arm keeps its own place, inside the end piece
      const flush = thick && h > 0.8 * run, top0 = flush ? E.top - (run - h) / 2 : clamp(natTop, E.bot + h, E.top);
      // a metal inlay that crosses the hinge is one piece on the real frame: its two halves are brought to one height
      const inlay = J && J.metal !== undefined && E.metal !== undefined ? E.metal + (J.metal - J.t0) * H * kN - top0 : 0;
      const top = top0 + (Math.abs(inlay) <= (flush ? 1.6 : 5) ? inlay : 0);
      const hx = side * (E.x - 0.6), len = T_.lengthMm;
      const earX = side * Math.max(face.earHalfMm + 1, Math.abs(hx) - 4) + face.noseOffMm - C.x;
      const earTopUp = clamp((face.earUpMm ?? -19.5) + EAR_TOP_ABOVE_LM_MM * clamp(face.earHalfMm / 75, 0.8, 1.1), -8, 14) - C.y;
      // a real arm leaves the front straight and bends only behind the ear: one straight line to the ear, at most 2 degrees up, 11 down.
      // 4 mm lower than the ear point of the face mesh says (it passed 5 - 10 mm above the ear on the lab heads, whose ears are known)
      const slope = clamp((earTopUp - 4 - frame.hingeUpMm) / reach, -0.2, 0.035);
      const topN = top + (J ? J.t0 : 0) * H * kN, topF = topN + slope * len + (kF - kN) * T_.attachFrac * H, xF = hx + ((earX - hx) * len) / reach;
      const quad: [P2, P2, P2, P2] = [at(hx, topN), at(xF, topF, -len), at(xF, topF - H * kF, -len), at(hx, topN - H * kN)];
      const mix = (a: P2, b: P2): P2 => ({ x: a.x + (b.x - a.x) * T_.attachFrac, y: a.y + (b.y - a.y) * T_.attachFrac });
      const from = mix(quad[0], quad[3]), to = mix(quad[1], quad[2]);
      const depth = (x: number, z: number) => face.distMm - apply(face.R, { x: C.x + x, y: C.y + top, z: C.z + z }).z;
      const mid = apply(face.R, { x: C.x + (hx + earX) / 2, y: C.y + frame.hingeUpMm, z: C.z - reach / 2 });
      const kM = face.distMm / (face.distMm - mid.z);
      // the same line for every frame on this head: from beside the eye socket back to the top of the ear
      const probe = { from: project(face, { x: side * 66, y: 8, z: 8 }), to: project(face, { x: side * (face.earHalfMm + 1), y: earTopUp + C.y - 4, z: -88 }) };
      const toward = side * face.R[6]; // > 0: this side of the head is turned towards the camera
      const lengthPx = Math.hypot(to.x - from.x, to.y - from.y);
      return {
        from, to, lengthPx, heightPx: H * face.pxPerMm * kM,
        angleDeg: deg(Math.atan2(to.y - from.y, to.x - from.x)),
        // only the arm on the side turned to the camera is drawn: it fades in from 9 to 15 degrees. Facing the camera an arm is hidden by its
        // own end piece; drawn earlier it is a stub of a few mm with a cut print.
        opacity: smoothstep(0.156, 0.259, toward), opacityNoMask: smoothstep(0.156, 0.259, toward),
        clip: null, fadeFrom: 0.72,
        attachFrac: T_.attachFrac, near: toward > 0,
        probe, quad, matrix3d: quadToMatrix3d(T_.w, T_.h, quad), persp: depth(xF, -len) / depth(hx, 0),
        join: [at(side * (E.xIn - 1), top), at(side * E.x, top), at(side * E.x, top - h), at(side * (E.xIn - 1), top - h)],
      };
    };
    out.left = mk(-1); out.right = mk(1);
  }
  return out;
}

// ---------- temporal stability ----------
/** One-Euro filter (Casiez et al. 2012): no lag on fast moves, no jitter at rest. */
export class OneEuro {
  private x: number | null = null; private dx = 0; private t = 0;
  constructor(private minCut = 1.2, private beta = 0.02, private dCut = 1) {}
  private static a(cut: number, dt: number) { const tau = 1 / (2 * Math.PI * cut); return 1 / (1 + tau / dt); }
  reset() { this.x = null; this.dx = 0; }
  /** Smoothed speed, units per second. */
  get speed() { return this.dx; }
  next(v: number, tMs: number): number {
    if (this.x === null || !Number.isFinite(this.x)) { this.x = v; this.t = tMs; return v; }
    const dt = Math.max(1e-3, (tMs - this.t) / 1000); this.t = tMs;
    const d = (v - this.x) / dt;
    this.dx += (d - this.dx) * OneEuro.a(this.dCut, dt);
    this.x += (v - this.x) * OneEuro.a(this.minCut + this.beta * Math.abs(this.dx), dt);
    return this.x;
  }
}

/**
 * The iris is only ~12 px wide on a phone preview, so a per-frame scale flickers. A person's PD does not change:
 * estimate it once (running median of iris-based samples taken while the face is near-frontal), then derive every
 * frame's scale from the much longer, much steadier distance between the pupils.
 */
export class PdTracker {
  private s: number[] = [];
  constructor(private max = 45) {}
  reset() { this.s = []; }
  add(f: FaceMetric): number | undefined {
    if (f.metric && (f.quality ?? 1) >= 0.6 && Math.abs(f.yawDeg) < 8 && Math.abs(f.pitchDeg) < 15 && f.pdMm > 45 && f.pdMm < 78) {
      this.s.push(f.pdMm); if (this.s.length > this.max) this.s.shift();
    }
    return this.pdMm;
  }
  get samples() { return this.s.length; }
  get pdMm(): number | undefined {
    if (this.s.length < 5) return undefined;
    const v = [...this.s].sort((a, b) => a - b);
    return v[v.length >> 1];
  }
}

/** The point of the head that is held steady: the middle of the frame, on the nose. */
const ANCHOR: P3 = { x: 0, y: -3, z: 15 };

/** Smooths a FaceMetric over time (position, scale, angles). */
export class FaceSmoother {
  private f = { x: new OneEuro(1.2, 0.2, 2), y: new OneEuro(1.2, 0.2, 2), s: new OneEuro(0.8, 80, 3), yaw: new OneEuro(1, 0.1, 2), pitch: new OneEuro(0.8, 0.1, 2), roll: new OneEuro(1, 0.1, 2), nu: new OneEuro(0.3, 0), no: new OneEuro(0.3, 0), ear: new OneEuro(0.3, 0), nf: new OneEuro(0.3, 0), eu: new OneEuro(0.3, 0) };
  private last = -1;
  reset() { this.last = -1; Object.values(this.f).forEach((x) => x.reset()); }
  next(m: FaceMetric, tMs: number): FaceMetric {
    const yaw = this.f.yaw.next(m.yawDeg, tMs), pitch = this.f.pitch.next(m.pitchDeg, tMs), roll = this.f.roll.next(m.rollDeg, tMs);
    // v5: the scale is filtered as a ratio (log), so a phone moved closer is followed at any distance and picture size
    // The face model reads the size of a coming or going face late (it looks where the face was in the last picture): 17 ms at 30 pictures a second,
    // 35 ms at 8 (measured, 44 lab recordings). Put back in proportion to the speed, and only from a clear movement on: a still face is left alone.
    const dt = clamp(this.last < 0 ? 33 : tMs - this.last, 16, 150); this.last = tMs;
    const ls = this.f.s.next(Math.log(m.pxPerMm), tMs), sp = clamp(this.f.s.speed, -2, 2), late = (0.017 + 0.0002 * (dt - 33)) * smoothstep(0.15, 0.5, Math.abs(sp));
    const pxPerMm = Math.exp(ls + sp * late);
    // v5: what is held steady is the point where the frame sits, not the pupils 15 mm behind it; a late angle no longer moves the frame
    const a = project(m, ANCHOR), px = { x: this.f.x.next(a.x, tMs), y: this.f.y.next(a.y, tMs) };
    const R = eulerToR(yaw, pitch, roll), distMm = (m.distMm * m.pxPerMm) / pxPerMm;
    return {
      ...m, mid: midFrom(px, ANCHOR, R, pxPerMm, distMm, m.pp), pxPerMm, distMm,
      yawDeg: yaw, pitchDeg: pitch, rollDeg: roll, R,
      noseUpMm: this.f.nu.next(m.noseUpMm, tMs), noseOffMm: this.f.no.next(m.noseOffMm, tMs), earHalfMm: this.f.ear.next(m.earHalfMm, tMs),
      noseFwdMm: m.noseFwdMm === undefined ? undefined : this.f.nf.next(m.noseFwdMm, tMs), earUpMm: m.earUpMm === undefined ? undefined : this.f.eu.next(m.earUpMm, tMs),
    };
  }
}

// ---------- v5: rigid head tracking ----------
/** Points that keep their place when a person talks, blinks or looks around: eye corners, nose, brows' bones, cheekbones, sides. */
const RIGID = [4, 6, 10, 33, 54, 67, 117, 119, 121, 127, 129, 132, 133, 136, 143, 147, 198, 205, 263, 284, 297, 330, 332, 334, 346, 348, 350, 356, 358, 361, 362, 365, 372, 376, 420, 425];
/** Points around the place where the frame sits. They decide the position; all RIGID points together decide angle and distance. */
const SEATPTS = [33, 133, 362, 263, 168, 6, 197, 195, 5, 4];
const ALLPTS = [...RIGID, ...SEATPTS.filter((i) => !RIGID.includes(i))];
const median = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1]; };

type Sample = { q: P3[]; ipdPd: number; nu: number; no: number; nf: number; eu: number; eh: number; dist: number };

/**
 * Follows the head as one rigid body. While the person faces the phone it learns the shape of this head (a few dozen points,
 * in units of the pupil distance); after that every picture gives angle, position and distance from all those points together.
 * The pupils are used for the size only while facing the phone: they keep looking at the phone when the head turns, and turn
 * inwards when the phone comes closer.
 */
export class HeadTracker {
  private s: Sample[] = []; private shape: P3[] | null = null; private known: Sample | null = null; private t0 = -1; private n = 0;
  private prev: { R: Mat3; t: P3 } | null = null;
  readonly smoother = new FaceSmoother(); readonly pd = new PdTracker();
  /** farPdMm: the customer's own PD (from a prescription), if given. */
  constructor(public farPdMm?: number) {}
  reset() { this.again = false; this.s = []; this.shape = null; this.known = null; this.t0 = -1; this.n = 0; this.prev = null; this.pd.reset(); this.smoother.reset(); }
  /** The face was lost for a moment: keep the learned head, forget the movement. */
  lost() { this.prev = null; this.smoother.reset(); }
  /** Better light: learn the head again, and keep the one known until 30 new pictures are in (no jump). */
  relearn() { if (this.shape) { this.s = []; this.again = true; } }
  private again = false;
  get ready() { return !!this.shape; }
  /** The customer typed a PD (or took it back): measure this head again with it. */
  setPd(farPdMm?: number) { this.farPdMm = farPdMm; this.reset(); }
  next(lm: ArrayLike<P3>, o: MeshOpts, tMs: number): FaceMetric | null {
    let raw = measureFace(lm, o); if (!raw) return null;
    if (this.t0 < 0) this.t0 = tMs;
    this.pd.add(raw);
    const waited = tMs - this.t0;
    if (this.farPdMm) raw = measureFace(lm, { ...o, pdMm: nearPdMm(this.farPdMm, measureFace(lm, { ...o, pdMm: this.farPdMm })!.distMm) }) ?? raw;
    else if (this.pd.pdMm) raw = measureFace(lm, { ...o, pdMm: this.pd.pdMm }) ?? raw;
    // learn the head: facing the phone; a person who never quite does is measured as they are after 2.5 s
    const lim = waited > 2500 && !this.shape ? 28 : 8;
    if (Math.abs(raw.yawDeg) < lim && Math.abs(raw.pitchDeg) < lim * 2 && (this.s.length < 45 || ++this.n % 15 === 0)) this.learn(lm, o, raw, lim > 8);
    const m = this.shape ? this.solve(lm, o, raw) ?? raw : raw;
    return this.smoother.next(m, tMs);
  }
  private learn(lm: ArrayLike<P3>, o: MeshOpts, raw: FaceMetric, any: boolean) {
    const k = raw.pxPerMm, d = raw.distMm, cx = o.w / 2, cy = o.h / 2; let z0 = 0;
    for (const i of [LM.rOut, LM.rIn, LM.lIn, LM.lOut]) z0 -= lm[i].z / 4;
    // the pupils are 12.7 mm behind the origin along the head's own axis once the head is turned
    const mx = raw.mid.x + k * EYE_RADIUS_MM * raw.R[2], my = raw.mid.y - k * EYE_RADIUS_MM * raw.R[5];
    const q = ALLPTS.map((i) => {
      const z = ((-lm[i].z - z0) / k) * MESH_DEPTH, g = d / (d - z);          // undo the perspective of near points
      const c: P3 = { x: ((lm[i].x - cx) / g - (mx - cx)) / k, y: -((lm[i].y - cy) / g - (my - cy)) / k, z };
      return applyT(raw.R, c);
    });
    // without the customer's own PD the size is still settling while the head is learned: keep the shape in pupil distances
    const pd = this.farPdMm ?? raw.pdMm;
    this.s.push({ q: q.map((p) => ({ x: p.x / pd, y: p.y / pd, z: p.z / pd })), ipdPd: pd, nu: raw.noseUpMm, no: raw.noseOffMm, nf: raw.noseFwdMm ?? NOSE_FWD_REF_MM, eu: raw.earUpMm ?? -19.5, eh: raw.earHalfMm, dist: d });
    if (this.s.length > 45) this.s.shift();
    if (this.s.length < (any ? 8 : 5) || (!this.farPdMm && !this.pd.pdMm && !any)) return;
    if (this.again && this.s.length < 30) return;
    if (this.shape && this.s.length < 45 && this.s.length % 5) return;
    const S = this.s, pdNow = this.farPdMm ?? clamp(this.pd.pdMm ?? median(S.map((x) => x.ipdPd)), 46, 75);
    this.shape = ALLPTS.map((_, j) => ({ x: median(S.map((a) => a.q[j].x)) * pdNow, y: median(S.map((a) => a.q[j].y)) * pdNow, z: median(S.map((a) => a.q[j].z)) * pdNow }));
    const md = (f: (a: Sample) => number) => median(S.map((a) => f(a) / a.ipdPd)) * pdNow;
    this.known = { q: [], ipdPd: pdNow, nu: md((a) => a.nu), no: md((a) => a.no), nf: md((a) => a.nf), eu: md((a) => a.eu), eh: md((a) => a.eh), dist: d };
  }
  /** Angle, position and distance of the learned head that put its points where the camera sees them (Gauss-Newton, 6 unknowns). */
  private solve(lm: ArrayLike<P3>, o: MeshOpts, raw: FaceMetric): FaceMetric | null {
    const f = o.focalPx ?? defaultFocal(o.w, o.h), cx = o.w / 2, cy = o.h / 2, X = this.shape!, k = this.known!, nR = RIGID.length;
    let R = raw.R, t: P3 = { x: (raw.mid.x - cx) / raw.pxPerMm, y: -(raw.mid.y - cy) / raw.pxPerMm, z: -raw.distMm };
    if (this.prev) ({ R, t } = this.prev);
    for (let it = 0; it < 8; it++) {
      const A = new Float64Array(36), b = new Float64Array(6);
      for (let j = 0; j < nR; j++) {
        const Y = apply(R, X[j]), Z = -(Y.z + t.z); if (Z < 60) return null;
        const x = Y.x + t.x, y = Y.y + t.y, p = lm[RIGID[j]], ru = p.x - cx - (f * x) / Z, rv = p.y - cy + (f * y) / Z, g = f / Z;
        // derivative of the picture point by (rotation x y z, shift x y z)
        const zx = Y.y, zy = -Y.x;                       // d(depth)/d(rotation x, y)
        const u = [g * (x / Z) * zx, g * (Y.z + (x / Z) * zy), -g * Y.y, g, 0, g * (x / Z)];
        const v = [g * (Y.z - (y / Z) * zx), -g * (y / Z) * zy, -g * Y.x, 0, -g, -g * (y / Z)];
        for (let r = 0; r < 6; r++) { b[r] += u[r] * ru + v[r] * rv; for (let c = 0; c < 6; c++) A[r * 6 + c] += u[r] * u[c] + v[r] * v[c]; }
      }
      const d = solve6(A, b); if (!d) return null;
      R = mul(rodrigues(d[0], d[1], d[2]), R); t = { x: t.x + d[3], y: t.y + d[4], z: t.z + d[5] };
      if (Math.abs(d[0]) + Math.abs(d[1]) + Math.abs(d[2]) < 1e-5 && Math.abs(d[5]) < 0.02) break;
    }
    if (!(t.z < -100 && t.z > -3000)) { this.prev = null; return null; }
    this.prev = { R, t };
    // position: the eye corners and the nose bridge decide where the frame sits
    let ex = 0, ey = 0;
    for (const i of SEATPTS) { const Y = apply(R, X[ALLPTS.indexOf(i)]), Z = -(Y.z + t.z); ex += (((lm[i].x - cx) / f) * Z - Y.x - t.x) / SEATPTS.length; ey += (-((lm[i].y - cy) / f) * Z - Y.y - t.y) / SEATPTS.length; }
    const pxPerMm = f / -t.z;
    return {
      ...raw, ...rToEuler(R), R, distMm: -t.z, pxPerMm, mid: { x: cx + (t.x + ex) * pxPerMm, y: cy - (t.y + ey) * pxPerMm }, pdMm: this.farPdMm ? nearPdMm(this.farPdMm, -t.z) : k.ipdPd,
      noseUpMm: k.nu, noseOffMm: k.no, noseFwdMm: k.nf, earUpMm: k.eu, earHalfMm: k.eh,
    };
  }
}

/** The image point of the head origin, given where another head point is seen. */
function midFrom(px: P2, p: P3, R: Mat3, pxPerMm: number, distMm: number, pp: P2): P2 {
  const c = apply(R, p), k = distMm / Math.max(distMm - c.z, distMm * 0.3), s = pxPerMm * k;
  return { x: (px.x - s * c.x + pp.x * (k - 1)) / k, y: (px.y + s * c.y + pp.y * (k - 1)) / k };
}
const applyT = (R: Mat3, p: P3): P3 => ({ x: R[0] * p.x + R[3] * p.y + R[6] * p.z, y: R[1] * p.x + R[4] * p.y + R[7] * p.z, z: R[2] * p.x + R[5] * p.y + R[8] * p.z });
function rodrigues(x: number, y: number, z: number): Mat3 {
  const a = Math.hypot(x, y, z); if (a < 1e-12) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const c = Math.cos(a), s = Math.sin(a), k = 1 - c, u = x / a, v = y / a, w = z / a;
  return [c + u * u * k, u * v * k - w * s, u * w * k + v * s, v * u * k + w * s, c + v * v * k, v * w * k - u * s, w * u * k - v * s, w * v * k + u * s, c + w * w * k];
}
/** 6 x 6 linear system, Gauss with pivoting. */
function solve6(A: Float64Array, b: Float64Array): Float64Array | null {
  for (let i = 0; i < 6; i++) {
    let p = i; for (let r = i + 1; r < 6; r++) if (Math.abs(A[r * 6 + i]) > Math.abs(A[p * 6 + i])) p = r;
    if (Math.abs(A[p * 6 + i]) < 1e-9) return null;
    if (p !== i) { for (let c = 0; c < 6; c++) { const q = A[i * 6 + c]; A[i * 6 + c] = A[p * 6 + c]; A[p * 6 + c] = q; } const q = b[i]; b[i] = b[p]; b[p] = q; }
    for (let r = i + 1; r < 6; r++) { const m = A[r * 6 + i] / A[i * 6 + i]; for (let c = i; c < 6; c++) A[r * 6 + c] -= m * A[i * 6 + c]; b[r] -= m * b[i]; }
  }
  for (let i = 5; i >= 0; i--) { for (let c = i + 1; c < 6; c++) b[i] -= A[i * 6 + c] * b[c]; b[i] /= A[i * 6 + i]; }
  return b;
}

/** Plain-language fit verdict from real millimetres (frame front width against the width of the head at the temples). */
export function fitVerdict(frameWidthMm: number, faceWidthMm: number): 'narrow' | 'good' | 'wide' {
  const d = frameWidthMm - faceWidthMm * 0.93;
  return d < -8 ? 'narrow' : d > 8 ? 'wide' : 'good';
}
