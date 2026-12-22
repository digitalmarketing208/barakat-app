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
  temple?: { w: number; h: number; lengthMm: number; heightMm: number; attachFrac: number };
};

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
};

export type TempleLayer = { from: P2; to: P2; lengthPx: number; heightPx: number; angleDeg: number; opacity: number; attachFrac: number; near: boolean };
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
  info: { frameWidthMm: number; faceWidthMm: number; pupilAboveDatumMm: number; bridgeOffMm: number };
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
  for (const c of [LM.irisA, LM.irisB]) {
    const dh = d2(c + 1, c + 3) / fh, dv = d2(c + 2, c + 4) / fv;
    if (!(dh > 1) || !(dv > 1)) return null;
    acc += dh * 0.65 + dv * 0.35; wsum += 1;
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
  return {
    pxPerMm, mid, R, ...e, pdMm,
    noseUpMm: dot(n, ey) / pxPerMm, noseOffMm: dot(n, ex) / pxPerMm,
    // the ears sit ~58 mm behind the eyes, so the camera sees them smaller: undo that
    earHalfMm: ((dot(earL, ex) - dot(earR, ex)) / 2 / pxPerMm) * (1 + 58 / distMm),
    distMm, pp: { x: o.w / 2, y: o.h / 2 }, metric: true,
  };
}

/** ML Kit (no iris): the scale rests on an assumed or user-entered PD. yaw/pitch/roll in degrees as ML Kit reports them. */
export function measureFromEyes(s: { leftEye: P2; rightEye: P2; yawDeg?: number; pitchDeg?: number; rollDeg?: number; faceWidthPx?: number },
  o: { w: number; h: number; pdMm?: number; focalPx?: number; yawSign?: 1 | -1 }): FaceMetric | null {
  const a = s.leftEye.x <= s.rightEye.x ? s.leftEye : s.rightEye, b = a === s.leftEye ? s.rightEye : s.leftEye;
  const dx = b.x - a.x, dy = b.y - a.y, dist = Math.hypot(dx, dy);
  if (!Number.isFinite(dist) || dist < 4) return null;
  const yaw = clamp((s.yawDeg ?? 0) * (o.yawSign ?? 1), -60, 60), pitch = clamp(s.pitchDeg ?? 0, -40, 40);
  const roll = -deg(Math.atan2(dy, dx)); // image y is down
  const R = eulerToR(yaw, pitch, roll);
  const fh = Math.sqrt(Math.max(0.2, 1 - R[6] * R[6]));
  const pdMm = o.pdMm ?? DEFAULT_PD_MM;
  const pxPerMm = dist / fh / pdMm;
  const f = o.focalPx ?? defaultFocal(o.w, o.h);
  return {
    pxPerMm, mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, R, yawDeg: yaw, pitchDeg: pitch, rollDeg: roll, pdMm,
    noseUpMm: 6.5, noseOffMm: 0, earHalfMm: s.faceWidthPx ? clamp(s.faceWidthPx / pxPerMm / 2, 60, 85) : 73,
    distMm: f / pxPerMm, pp: { x: o.w / 2, y: o.h / 2 }, metric: !!o.pdMm,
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
  const down = clamp(3 + 0.2 * (frame.bridgeUnderMm - 8), 2, 4.5);
  // sideways the frame follows the nose, but only as far as a real nose strays from the pupil mid-line (the rest is tracker noise)
  // When the head is turned the nose offset is polluted by depth error (14 mm x sin(yaw error)): trust it less.
  const lim = NOSE_OFF_MAX_MM * (1 - 0.55 * Math.min(1, Math.abs(face.yawDeg) / 12));
  return { x: clamp(face.noseOffMm, -lim, lim), y: -down, z: o.frameZMm ?? FRAME_Z_MM };
}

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
  const hL = at(-frame.hingeXMm - off, frame.hingeUpMm, -1.5), hR = at(frame.hingeXMm - off, frame.hingeUpMm, -1.5);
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
      pupilAboveDatumMm: -C.y, bridgeOffMm: 0,
    },
  };
  out.info.bridgeOffMm = C.x - face.noseOffMm; void c2;
  if (frame.temple) {
    const reach = Math.min(o.templeReachMm ?? TEMPLE_REACH_MM, frame.temple.lengthMm);
    const mk = (side: 1 | -1, from: P2): TempleLayer => {
      const hx = side * frame.hingeXMm - off;
      // the arm runs back from the hinge and opens out to the width of the head at the ear
      const earX = side * Math.max(face.earHalfMm + 1, Math.abs(hx) - 4) + face.noseOffMm - C.x;
      const to = at(earX, frame.hingeUpMm - 1, -reach);
      const mid = apply(face.R, { x: C.x + (hx + earX) / 2, y: C.y + frame.hingeUpMm, z: C.z - reach / 2 });
      const kM = face.distMm / (face.distMm - mid.z);
      const toward = side * face.R[6]; // > 0: this side of the head is turned towards the camera
      const lengthPx = Math.hypot(to.x - from.x, to.y - from.y);
      return {
        from, to, lengthPx, heightPx: frame.temple!.heightMm * face.pxPerMm * kM,
        angleDeg: deg(Math.atan2(to.y - from.y, to.x - from.x)),
        // the far arm disappears behind the head; a foreshortened stub shorter than its own thickness is not drawn
        opacity: smoothstep(-0.16, -0.05, toward) * smoothstep(0.4, 1.2, lengthPx / Math.max(1, frame.temple!.heightMm * face.pxPerMm)),
        attachFrac: frame.temple!.attachFrac, near: toward > 0,
      };
    };
    out.left = mk(-1, hL); out.right = mk(1, hR);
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
    if (f.metric && Math.abs(f.yawDeg) < 8 && Math.abs(f.pitchDeg) < 15 && f.pdMm > 45 && f.pdMm < 78) {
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

/** Smooths a FaceMetric over time (position, scale, angles). */
export class FaceSmoother {
  private f = { x: new OneEuro(1.5, 0.03), y: new OneEuro(1.5, 0.03), s: new OneEuro(0.6, 0.01), yaw: new OneEuro(1, 0.02), pitch: new OneEuro(0.8, 0.02), roll: new OneEuro(1, 0.02), nu: new OneEuro(0.3, 0), no: new OneEuro(0.3, 0), ear: new OneEuro(0.3, 0) };
  reset() { Object.values(this.f).forEach((x) => x.reset()); }
  next(m: FaceMetric, tMs: number): FaceMetric {
    const yaw = this.f.yaw.next(m.yawDeg, tMs), pitch = this.f.pitch.next(m.pitchDeg, tMs), roll = this.f.roll.next(m.rollDeg, tMs);
    const pxPerMm = this.f.s.next(m.pxPerMm, tMs);
    return {
      ...m, mid: { x: this.f.x.next(m.mid.x, tMs), y: this.f.y.next(m.mid.y, tMs) }, pxPerMm, distMm: (m.distMm * m.pxPerMm) / pxPerMm,
      yawDeg: yaw, pitchDeg: pitch, rollDeg: roll, R: eulerToR(yaw, pitch, roll),
      noseUpMm: this.f.nu.next(m.noseUpMm, tMs), noseOffMm: this.f.no.next(m.noseOffMm, tMs), earHalfMm: this.f.ear.next(m.earHalfMm, tMs),
    };
  }
}

/** Plain-language fit verdict from real millimetres (frame front width against the width of the head at the temples). */
export function fitVerdict(frameWidthMm: number, faceWidthMm: number): 'narrow' | 'good' | 'wide' {
  const d = frameWidthMm - faceWidthMm * 0.93;
  return d < -8 ? 'narrow' : d > 8 ? 'wide' : 'good';
}
