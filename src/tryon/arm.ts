// How an arm is drawn with plain views (React Native cannot warp a picture into four corners): the flat strip of fit3d.ts,
// seen in perspective, as a row of slices that get smaller towards the ear. Pure, so plain-Node tests can check it.
import { EndPiece, FaceMetric, FrameSpec, P2, Pixels, TempleLayer, eulerToR, solveLayers } from './fit3d';
import { CUT_UNKNOWN } from './cover';

/** hr: height at the ear end / at the hinge. persp: see TempleLayer. share: length of the tested line / of the arm, on screen. */
export type ArmShape = { hr: number; persp: number; share: number };
const len = (a: P2, b: P2) => Math.hypot(a.x - b.x, a.y - b.y);
const r2 = (v: number) => Math.round(v * 50) / 50;

/** Height at the hinge, px. */
export const hingePx = (a: TempleLayer) => (a.quad ? len(a.quad[0], a.quad[3]) : a.heightPx);
/** Direction of the hinge edge, top to bottom, degrees (the arm itself: angleDeg). */
export const edgeDeg = (a: TempleLayer) => (a.quad ? (Math.atan2(a.quad[3].y - a.quad[0].y, a.quad[3].x - a.quad[0].x) * 180) / Math.PI : a.angleDeg + 90);

/**
 * The edges of an arm stand upright on a head while the arm itself runs down to the ear: a slanted box. Android views cannot be
 * slanted, but every slant is a turn, a stretch and another turn: outer view = rotate `turn` + scale (`sx`, `sy`), inner view =
 * rotate -45 degrees. `sy` is negative for the arm that runs to the left (its picture is mirrored).
 */
export function slant(armDeg: number, edge: number): { turn: number; sx: number; sy: number } {
  'worklet';
  const a = (armDeg * Math.PI) / 180, b = (edge * Math.PI) / 180, ex = Math.cos(a), ey = Math.sin(a), dx = Math.cos(b), dy = Math.sin(b);
  const side = ex * dy - ey * dx >= 0 ? 1 : -1;
  return { turn: (Math.atan2(ey + dy, ex + dx) * 180) / Math.PI, sx: Math.max(0.05, Math.hypot(ex + dx, ey + dy) / Math.SQRT2), sy: side * Math.max(0.05, Math.hypot(dx - ex, dy - ey) / Math.SQRT2) };
}

/** Rounded to 2 %, so that the slices are laid out again only when the look really changes. */
export function armShape(a: TempleLayer): ArmShape {
  const q = a.quad, b = a.probe;
  return {
    hr: q ? r2(Math.min(1.2, Math.max(0.5, len(q[1], q[2]) / Math.max(1, len(q[0], q[3]))))) : 1, persp: r2(a.persp ?? 1),
    share: b ? r2(Math.min(1, Math.abs(b.to.x - b.from.x) / Math.max(1, Math.abs(a.to.x - a.from.x)))) : 1,
  };
}
/** The hair and cloth test looks along the line it was tuned on, not along the drawn arm. */
export function probeOf(a: TempleLayer): TempleLayer {
  const p = a.probe; if (!p) return a;
  return { ...a, from: p.from, to: p.to, lengthPx: len(p.from, p.to), angleDeg: (Math.atan2(p.to.y - p.from.y, p.to.x - p.from.x) * 180) / Math.PI };
}

/** One slice: s0..s1 along the arm on screen, t0..t1 in the picture of the arm, height against the hinge, opacity. */
export type Slice = { s0: number; s1: number; t0: number; t1: number; h: number; o: number };
const SOLID = 8, FADE = 7, OVERLAP = 0.025; // slices lie a pixel over each other: no hairlines
/** `cut` = where cloth or hair starts (part of the tested line), 1 = nothing in the way: the arm fades out behind the ear. */
export function armSlices(cut: number, a: ArmShape): Slice[] {
  if (cut < 0.13) return [];
  const p = a.persp, toPicture = (s: number) => s / (p - s * (p - 1)), toScreen = (t: number) => (t * p) / (1 + t * (p - 1));
  // not looked at (or an iPhone, where it cannot be): a long soft end instead of a cut across a bare cheek
  const fade = cut === CUT_UNKNOWN ? 0.35 : 0.1;
  const end = cut < 1 ? cut * a.share : 1, from = cut < 1 ? Math.max(0, cut - fade) * a.share : toScreen(0.72);
  const out: Slice[] = [], add = (s0: number, s1: number, o: number, over: number) => { const e = Math.min(1, s1 + over); if (s1 - s0 > 0.001) out.push({ s0, s1: e, t0: toPicture(s0), t1: toPicture(e), h: 1 - (1 - a.hr) * ((s0 + s1) / 2), o }); };
  for (let i = 0; i < SOLID; i++) add((from * i) / SOLID, (from * (i + 1)) / SOLID, 1, OVERLAP);
  for (let i = 0; i < FADE; i++) add(from + ((end - from) * i) / FADE, from + ((end - from) * (i + 1)) / FADE, 1 - (i + 0.5) / FADE, 0);
  return out;
}

/** Side wall of the end pieces inside the front's own picture (parts of its width and height). It lies in the plane of the front. */
export type Wall = { left: number; top: number; width: number; height: number };
/** The wall stays this far inside its outer corners (mm): a front has round corners, and the arm starts 0.6 mm inside anyway. */
const INSET = 0.3;
export function joinWalls(spec: FrameSpec): { l: Wall; r: Wall } | null {
  if (!spec.temple?.join) return null;
  // seen straight from very far away with 1 px per mm: the corners are millimetres
  const face: FaceMetric = { pxPerMm: 1, mid: { x: 0, y: 0 }, R: eulerToR(0, 0, 0), yawDeg: 0, pitchDeg: 0, rollDeg: 0, pdMm: 63, noseUpMm: 6.5, noseOffMm: 0, earHalfMm: 73, distMm: 1e7, pp: { x: 0, y: 0 }, metric: true };
  const L = solveLayers(face, spec), o = L.quad[0], w = L.quad[1].x - o.x, h = L.quad[3].y - o.y;
  const wall = (a: TempleLayer): Wall => { const q = a.join!, out = q[1].x - Math.sign(q[1].x - q[0].x) * INSET, x0 = Math.min(q[0].x, out), x1 = Math.max(q[0].x, out); return { left: (x0 - o.x) / w, top: (q[0].y + INSET - o.y) / h, width: (x1 - x0) / w, height: (q[2].y - q[1].y - 2 * INSET) / h }; };
  return { l: wall(L.left!), r: wall(L.right!) };
}

/** Colour of the front just inside the outer edge of an end piece, a little darker: the outside of a frame gets less light. */
export function wallColour(px: Pixels, spec: FrameSpec, e: EndPiece, side: -1 | 1): [number, number, number] | null {
  const k = px.width / spec.widthMm, cx = spec.cxFrac * px.width, cy = spec.cyFrac * px.height, c: number[][] = [[], [], []];
  for (let j = 0; j < 24; j++) {
    const y = Math.round(cy - (e.top - ((j + 0.5) / 24) * (e.top - e.bot)) * k), x = Math.round(cx + side * (e.xIn - 0.8) * k);
    for (let i = 0; i < 3; i++) { const q = (y * px.width + x - side * i) * 4; if (y >= 0 && y < px.height && px.data[q + 3] > 250) { for (let n = 0; n < 3; n++) c[n].push(px.data[q + n]); break; } }
  }
  if (c[0].length < 3) return null;
  return c.map((v) => Math.round(v.sort((a, b) => a - b)[v.length >> 1] * 0.88)) as [number, number, number];
}
