// The live fit of the app's try-on, on top of the shared maths (fit3d.ts). Pure, so the lab recordings can be replayed
// through exactly the code that runs on the phone (camera -> FaceSample -> LiveFit -> what is drawn).
import type { FaceSample, Pt } from './fit';
import { DEFAULT_PD_MM, EYE_RADIUS_MM, FaceMetric, FrameSpec, KIDS_PD_MM, Layers, P2, fitVerdict, measureFromEyes, nearPdMm, solveLayers } from './fit3d';

/** The long side of a selfie camera picture sees about 70 degrees (same figure as fit3d.defaultFocal). */
const FOCAL = 0.72;
/** The ears / face outline sit about 58 mm behind the eyes (same correction as fit3d.measureFace). */
const OUTLINE_BACK_MM = 58;
/** How far the frame follows ML Kit's up / down angle. */
const PITCH_TRUST = 0.8;

/** A PD measured while the eyes look at the phone (iris stills), as the PD for looking far away. */
export const farPdMm = (nearMm: number, distMm: number) => nearMm * (1 + EYE_RADIUS_MM / Math.min(900, Math.max(220, distMm)));

/** Focal length in view pixels: the camera picture fills the view ("cover"), so it can be larger than the view. */
export function viewFocal(view: { w: number; h: number }, frame?: { w: number; h: number }): number {
  if (!frame || !(frame.w > 0) || !(frame.h > 0)) return FOCAL * Math.max(view.w, view.h);
  const long = Math.max(frame.w, frame.h), short = Math.min(frame.w, frame.h);
  const fw = view.h >= view.w ? short : long, fh = view.h >= view.w ? long : short;
  return FOCAL * long * Math.max(view.w / fw, view.h / fh);
}

/** How the frame picture is drawn on the phone: its middle, width and tilt, then a real turn (rotateY) seen from `focalPx` away. */
export type Placed = { cx: number; cy: number; width: number; rotDeg: number; turnDeg: number; focalPx: number;
  /** Sideways scale before the turn (about 1). */ squash: number };
export function placed(l: Layers, focalPx: number): Placed {
  const [a, b, c, d] = l.quad;
  // the middle of the picture = where the diagonals cross (not the mean of the corners: the near half looks bigger)
  const den = (a.x - c.x) * (b.y - d.y) - (a.y - c.y) * (b.x - d.x) || 1e-9;
  const p = a.x * c.y - a.y * c.x, q = b.x * d.y - b.y * d.x;
  const x = (p * (b.x - d.x) - (a.x - c.x) * q) / den, y = (p * (b.y - d.y) - (a.y - c.y) * q) / den;
  // The turn is seen from straight in front of the picture, the camera looks at the middle of the view: for a face beside the
  // middle the head's own angle would put the outer edges some pixels off, and the arm would start under the front. So the
  // turn is the one that puts both edges where they belong.
  const half = (m: P2, n: P2) => Math.hypot((m.x + n.x) / 2 - x, (m.y + n.y) / 2 - y), l_ = half(a, d), r_ = half(b, c), W = l.affine.width / 2;
  const u = (2 * l_ * r_) / (l_ + r_), v = ((l_ - r_) / (l_ + r_)) * focalPx;
  return {
    cx: x, cy: y,
    width: l.affine.width, rotDeg: l.affine.rotDeg, turnDeg: (Math.atan2(v, u) * 180) / Math.PI, focalPx, squash: Math.hypot(u, v) / W,
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** How far the nose is below the line between the eyes, px. */
const dropPx = (l: Pt, r: Pt, n: Pt) => { const a = l.x <= r.x ? l : r, b = a === l ? r : l, d = Math.hypot(b.x - a.x, b.y - a.y) || 1; return ((b.x - a.x) * (n.y - a.y) - (b.y - a.y) * (n.x - a.x)) / d; };
const median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];

export type Live = {
  face: FaceMetric; layers: Layers; place: Placed;
  /** Whole mm, as printed on the frame. */
  frameMm: number;
  /** No PD from the customer: the size is approximate and there is no verdict. */
  approx: boolean;
  verdict: 'narrow' | 'good' | 'wide' | null;
};

export class LiveFit {
  private userPd: number | undefined; private irisPd: number | undefined;
  private widths: number[] = []; private sure = 0; private mirror = 0;
  private drops: number[] = []; private pitch0 = 0;
  /** A new person or camera: forget everything measured (the customer's own PD stays). */
  reset() { this.irisPd = undefined; this.widths = []; this.sure = 0; this.mirror = 0; this.drops = []; this.pitch0 = 0; this.stills = []; }
  /** The customer's own PD (prescription, far), or null. */
  setPd(mm: number | null | undefined) { this.userPd = mm ?? undefined; }
  /** PD from the iris stills, already converted with farPdMm(). */
  setIris(mm: number | undefined) { this.irisPd = mm; }
  private stills: { up: number; fwd: number; ear: number }[] = [];
  /** A straight still with the full face mesh (Android): head width, nose root and ear height of this person, as parts of the PD. */
  addStill(f: FaceMetric, farPd: number) {
    this.addWidth(f.earHalfMm / farPd);
    if (f.noseFwdMm === undefined || f.earUpMm === undefined) return;
    this.stills.push({ up: f.noseUpMm / farPd, fwd: f.noseFwdMm / farPd, ear: f.earUpMm / farPd }); if (this.stills.length > 9) this.stills.shift();
  }
  /** Half the head width divided by the PD, from a still with the full face mesh (better than the outline of the live camera). */
  addWidth(halfPerPd: number) { if (halfPerPd > 0.8 && halfPerPd < 1.7) { if (!this.sure) this.widths = []; this.sure++; this.widths.push(halfPerPd); } }
  get widthKnown() { return this.sure > 0 || this.widths.length >= 5; }

  next(s: FaceSample, view: { w: number; h: number }, spec: FrameSpec, kids = false): Live | null {
    if (!s.leftEye || !s.rightEye) return null;
    const midX = (s.leftEye.x + s.rightEye.x) / 2, eye = Math.hypot(s.leftEye.x - s.rightEye.x, s.leftEye.y - s.rightEye.y) || 1;
    // Which way the head turns on screen. The preview is mirrored on some phones, so the first clear turn is compared with
    // the nose; after that the camera's own sign is used and the frame does not flicker while facing the phone.
    const raw = s.yawDeg ?? 0, off = s.nose ? (s.nose.x - midX) / eye : 0;
    if (Math.abs(raw) > 8 && Math.abs(off) > 0.05) this.mirror = Math.max(-4, Math.min(4, this.mirror + Math.sign(raw) * Math.sign(off)));
    const yawDeg = this.mirror ? raw * Math.sign(this.mirror) : s.nose ? Math.abs(raw) * Math.sign(off) : raw;

    // ML Kit: positive = looking up. Its zero is a few degrees off from person to person, so it is not followed all the way.
    const pitchDeg = -PITCH_TRUST * (s.pitchDeg ?? 0);

    const focalPx = viewFocal(view, s.frame);
    const base = this.userPd ?? this.irisPd ?? (kids ? KIDS_PD_MM : DEFAULT_PD_MM);
    const eyes = { leftEye: s.leftEye, rightEye: s.rightEye, yawDeg, pitchDeg, faceWidthPx: s.bounds.width };
    // the eyes turn inwards when the phone comes closer: distance first, then the PD the camera really sees
    const first = measureFromEyes(eyes, { w: view.w, h: view.h, focalPx, kids, pdMm: base });
    const near = first ? nearPdMm(base, first.distMm) : base;
    let face = first && measureFromEyes(eyes, { w: view.w, h: view.h, focalPx, kids, pdMm: near });
    if (!face) return null;
    // On a turned head the distance between the eyes says little about the size (it shrinks with the turn). The height from
    // the eyes to the nose does not change with a turn: learned while facing the phone, it holds the size.
    const drop = s.nose ? dropPx(s.leftEye, s.rightEye, s.nose) / face.pxPerMm : 0, level = Math.abs(pitchDeg - this.pitch0) < 8;
    if (drop > 15 && Math.abs(yawDeg) < 8) { this.drops.push(drop / base); if (this.drops.length > 31) this.drops.shift(); this.pitch0 += (pitchDeg - this.pitch0) * 0.1; }
    else if (drop > 15 && level && this.drops.length >= 5) {
      const w = Math.min(1, (Math.abs(yawDeg) - 8) / 10), k = 1 + w * (clamp(drop / base / median(this.drops), 0.82, 1.08) - 1);
      face = measureFromEyes(eyes, { w: view.w, h: view.h, focalPx, kids, pdMm: near / k }) ?? face;
      face.pdMm = near;
    }
    if (s.outlinePx && !this.sure && Math.abs(yawDeg) < 8 && Math.abs(face.rollDeg) < 12) {
      const r = (s.outlinePx / face.pxPerMm / 2) * (1 + OUTLINE_BACK_MM / face.distMm) / base;
      if (r > 0.8 && r < 1.7) { this.widths.push(r); if (this.widths.length > 31) this.widths.shift(); }
    }
    if (this.widthKnown) face.earHalfMm = median(this.widths) * base;
    if (this.stills.length) {
      const S = this.stills, md = (k: 'up' | 'fwd' | 'ear') => median(S.map((x) => x[k])) * base;
      face.noseUpMm = md('up'); face.noseFwdMm = md('fwd'); face.earUpMm = md('ear');
    }
    const layers = solveLayers(face, spec);
    const approx = this.userPd === undefined;
    return {
      face, layers, place: placed(layers, focalPx), frameMm: Math.round(layers.info.frameWidthMm), approx,
      verdict: !approx && this.widthKnown ? fitVerdict(layers.info.frameWidthMm, layers.info.faceWidthMm) : null,
    };
  }
}
