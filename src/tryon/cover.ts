// Is the arm of the glasses covered (hijab, shemagh, ghutra, long hair)? Same test as the website: a small patch of the
// camera picture along the arm; skin is grown from the temple just behind the end piece. Skin reaches the ear = the arm is
// drawn to the ear, else only as far as the skin goes. Averaged over the visit: a scarf does not come and go.
import type { TempleLayer } from './fit3d';

export const PATCH_W = 64, PATCH_H = 24;
type F3 = [number, number, number];
const feat = (r: number, g: number, b: number): F3 => { const R = r + 6, G = g + 6, B = b + 6; return [1.6 * Math.log(R / G), Math.log(G / B), 0.35 * Math.log((R + G + B) / 3)]; };
const dist = (a: F3, b: F3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const mid = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1];
const mean = (f: F3[]): F3 => [0, 1, 2].map((k) => mid(f.map((x) => x[k]))) as F3;

export type Pixel = (x: number, y: number) => [number, number, number] | null;

/** The area of the view that the patch needs, view px (with a small margin). */
export function patchBox(t: TempleLayer, pxPerMm: number) {
  const g = grid(t, pxPerMm), xs: number[] = [], ys: number[] = [];
  for (const [i, j] of [[0, 0], [PATCH_W, 0], [0, PATCH_H], [PATCH_W, PATCH_H]]) { xs.push(g.ox + g.ax * i + g.bx * j); ys.push(g.oy + g.ay * i + g.by * j); }
  return { x0: Math.min(...xs) - 2, y0: Math.min(...ys) - 2, x1: Math.max(...xs) + 2, y1: Math.max(...ys) + 2 };
}
// patch x: -5 % .. 120 % of the arm; patch y: 6 mm above .. 24 mm below it
function grid(t: TempleLayer, pxPerMm: number) {
  const a = (t.angleDeg * Math.PI) / 180, ux = Math.cos(a), uy = Math.sin(a), len = t.lengthPx, u = Math.max(len / 85, pxPerMm);
  let vx = -uy, vy = ux; if (vy < 0) { vx = -vx; vy = -vy; }
  return {
    ax: (ux * len * 1.25) / PATCH_W, ay: (uy * len * 1.25) / PATCH_W, bx: (vx * 30 * u) / PATCH_H, by: (vy * 30 * u) / PATCH_H,
    ox: t.from.x - ux * len * 0.05 - vx * 6 * u, oy: t.from.y - uy * len * 0.05 - vy * 6 * u,
  };
}

/** Median colour of the cheek below the eye on the side turned to the camera, for "is this skin at all". */
export function cheekOf(pixel: Pixel, eye: { x: number; y: number }, pxPerMm: number): F3 | null {
  const out: F3[] = [];
  for (let i = -2; i <= 2; i++) for (let j = 0; j < 4; j++) { const p = pixel(eye.x + i * 2.5 * pxPerMm, eye.y + (24 + j * 3) * pxPerMm); if (p) out.push(feat(...p)); }
  return out.length >= 10 ? mean(out) : null;
}

/** One look at the arm: share of the ear zone that is skin, and how far along the arm the skin goes (0..1.2). Null = patch outside the picture. */
export function lookAtArm(pixel: Pixel, t: TempleLayer, pxPerMm: number, cheek: F3 | null): { ear: number; cut: number } | null {
  const W = PATCH_W, H = PATCH_H, g = grid(t, pxPerMm), f: F3[] = new Array(W * H);
  let gone = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = pixel(g.ox + g.ax * (x + 0.5) + g.bx * (y + 0.5), g.oy + g.ay * (x + 0.5) + g.by * (y + 0.5));
    if (!p) gone++;
    f[y * W + x] = p ? feat(...p) : [9, 9, 9];
  }
  if (gone > W * H * 0.15) return null;
  const seed: F3[] = [];
  for (let y = 13; y < 22; y++) for (let x = 2; x < 11; x++) seed.push(f[y * W + x]);
  const ref = mean(seed); let ear = 0, cut = 0;
  // the temple itself is under hair or cloth when it does not look like the cheek
  if (cheek && dist(ref, cheek) >= 0.4) return { ear, cut };
  const on = new Uint8Array(W * H), st: number[] = [];
  for (let y = 13; y < 22; y++) for (let x = 2; x < 11; x++) if (dist(f[y * W + x], ref) < 0.36) { on[y * W + x] = 1; st.push(y * W + x); }
  const grow = (a: number, b: number) => { if (!on[b] && dist(f[b], f[a]) < 0.08 && dist(f[b], ref) < 0.6) { on[b] = 1; st.push(b); } };
  while (st.length) { const i = st.pop()!, x = i % W; if (x > 0) grow(i, i - 1); if (x < W - 1) grow(i, i + 1); if (i >= W) grow(i, i - W); if (i < W * H - W) grow(i, i + W); }
  for (let y = 10; y < 20; y++) for (let x = 48; x < 62; x++) ear += on[y * W + x] / 140;
  for (let x = 5, miss = 0; x < W && miss < 2; x++) { let k = 0; for (let y = 3; y < 9; y++) k += on[y * W + x]; if (k > 3) { cut = ((x + 1) / W) * 1.25 - 0.05; miss = 0; } else miss++; }
  return { ear, cut };
}

/** Until the arm has been looked at (and on phones where it cannot be), it ends half way: short is right for everybody. */
export const CUT_UNKNOWN = 0.5;
export class ArmCover {
  private side: Record<'l' | 'r', { ear: number; n: number; cuts: number[] }> = { l: { ear: 0, n: 0, cuts: [] }, r: { ear: 0, n: 0, cuts: [] } };
  reset() { this.side = { l: { ear: 0, n: 0, cuts: [] }, r: { ear: 0, n: 0, cuts: [] } }; }
  add(s: 'l' | 'r', o: { ear: number; cut: number }) {
    const q = this.side[s]; q.n = Math.min(q.n + 1, 25); q.ear += (o.ear - q.ear) / q.n; q.cuts.push(o.cut); if (q.cuts.length > 9) q.cuts.shift();
  }
  looks(s: 'l' | 'r') { return this.side[s].n; }
  /** Where the arm ends, as a part of its length. */
  get cut(): number {
    const a = [this.side.l, this.side.r].filter((q) => q.n); if (!a.length) return CUT_UNKNOWN;
    if (Math.min(...a.map((q) => q.ear)) > 0.5) return 1;
    return Math.min(0.85, mid(a.flatMap((q) => q.cuts)));
  }
}
