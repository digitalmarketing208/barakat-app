// Is the arm of the glasses covered (hijab, shemagh, ghutra, long hair)? Port of the `cover` block of the website
// (theme assets/bo-tryon-photo.js, branch tryon-arms 8786fb3): same cells, same edges, same thresholds. Change both together.
// There is no list of skin or cloth colours: a patch of the camera picture along the side of the head is compared with this
// person's own cheek in the same picture, as ratios, so it works the same on light and dark skin and in any light. Hair and
// cloth in front of the ear have one long edge from the arm down past the jaw, with cheek before it and something else behind it; a
// bare head has none. The answer belongs to the head: both sides count together, views turned further count more, and a
// decision is only given up against clear evidence. Nothing is drawn before the first decision, and that needs a turn of 17
// degrees or more: nearer to the front a scarf cannot be told from skin. Once a head is known to be bare its arm shows at small
// angles too; a covered one stays without. A face that was away or changed starts afresh (sameHead).
// Left out: the website's rules for a single uploaded photo (the app has no photo mode).
import type { TempleLayer } from './fit3d';

const W = 56, H = 20;
/** Points read per cell (the picture is already averaged down when it is read, see snapshot.ts). */
const QX = 2, QY = 4;
/** Adds the colour at a point of the view to out[0..2]; false = outside the picture. */
export type Sampler = (x: number, y: number, out: Float64Array) => boolean;

type Line = { ox: number; oy: number; ax: number; ay: number; bx: number; by: number };
// patch x: -10 % .. 130 % of the line from beside the eye to the ear; patch y: 20 mm above .. 60 mm below it
function grid(probe: Pick<TempleLayer, 'from' | 'to'>, pxPerMm: number): Line {
  const len = Math.hypot(probe.to.x - probe.from.x, probe.to.y - probe.from.y) || 1, ux = (probe.to.x - probe.from.x) / len, uy = (probe.to.y - probe.from.y) / len;
  let vx = -uy, vy = ux; if (vy < 0) { vx = -vx; vy = -vy; }
  return {
    ax: (ux * len * 1.4) / W, ay: (uy * len * 1.4) / W, bx: (vx * 80 * pxPerMm) / H, by: (vy * 80 * pxPerMm) / H,
    ox: probe.from.x - ux * len * 0.1 - vx * 20 * pxPerMm, oy: probe.from.y - uy * len * 0.1 - vy * 20 * pxPerMm,
  };
}
/** The area of the view that a look needs, view px. */
export function patchBox(probe: Pick<TempleLayer, 'from' | 'to'>, pxPerMm: number) {
  const g = grid(probe, pxPerMm), xs: number[] = [], ys: number[] = [];
  for (const [i, j] of [[0, 0], [W, 0], [0, H], [W, H]]) { xs.push(g.ox + g.ax * i + g.bx * j); ys.push(g.oy + g.ay * i + g.by * j); }
  return { x0: Math.min(...xs) - 1, y0: Math.min(...ys) - 1, x1: Math.max(...xs) + 1, y1: Math.max(...ys) + 1 };
}
/** The picture along the side of the head as W x H cells (r, g, b). Beyond the picture: like the last cell, so that its border is no edge. */
export function readCells(sample: Sampler, probe: Pick<TempleLayer, 'from' | 'to'>, pxPerMm: number): Float32Array {
  const g = grid(probe, pxPerMm), P = new Float32Array(W * H * 3), sum = new Float64Array(3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let n = 0; sum[0] = sum[1] = sum[2] = 0;
    for (let j = 0; j < QY; j++) for (let i = 0; i < QX; i++) { const u = x + (i + 0.5) / QX, v = y + (j + 0.5) / QY; if (sample(g.ox + g.ax * u + g.bx * v, g.oy + g.ay * u + g.by * v, sum)) n++; }
    const k = (y * W + x) * 3;
    for (let c = 0; c < 3; c++) P[k + c] = n ? sum[c] / n : x ? P[k - 3 + c] : 0;
  }
  return P;
}

const mid = (v: ArrayLike<number>) => Array.from(v).sort((a, b) => a - b)[v.length >> 1];
const ramp = (v: number, at: number, w: number) => Math.max(0, Math.min(1, (v - at + w) / (2 * w)));
/** Cells -> [log R/G, log G/B, brightness]. */
function feats(P: Float32Array, add: number, wl: number): Float32Array {
  const F = new Float32Array(P.length);
  for (let i = 0; i < P.length; i += 3) { const R = P[i] + add, G = P[i + 1] + add, B = P[i + 2] + add; F[i] = Math.log(R / G); F[i + 1] = Math.log(G / B); F[i + 2] = wl * Math.log((R + G + B) / 3); }
  return F;
}
/** Running sums along each row. */
function sums(F: Float32Array): Float32Array {
  const C = new Float32Array((W + 1) * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) C[(y * (W + 1) + x + 1) * 3 + k] = C[(y * (W + 1) + x) * 3 + k] + F[(y * W + x) * 3 + k];
  return C;
}
type Edge = { r: number; x: number[]; m: number };
/** All straight edges through the rows r0..r1 with l cells before and n cells behind them: the column in every row, and the mean column. */
function edges(r0: number, r1: number, l: number, n: number, x0: number, x1: number, s1: number, end: number): Edge[] {
  const o: Edge[] = [];
  for (let t = x0; t <= x1; t++) for (let s = -2; s <= s1; s += 2) {
    const X: number[] = []; let ok = true, m = 0;
    for (let r = r0; r <= r1; r++) { const x = Math.round(t + (s * (r - r0)) / (r1 - r0)); X.push(x); m += x / (r1 - r0 + 1); if (x < l || x + n > end) ok = false; }
    if (ok) o.push({ r: r0, x: X, m });
  }
  return o;
}
const D = new Float64Array(3);
/** What lies behind the edge minus what lies before it, w cells wide (hair can begin right beside the eye: then fewer before it). Result in D. */
function step(C: Float32Array, e: Edge, w: number): Float64Array {
  D[0] = D[1] = D[2] = 0; const n = e.x.length;
  for (let i = 0; i < n; i++) { const b = ((e.r + i) * (W + 1) + e.x[i]) * 3, l = Math.min(w, e.x[i]); for (let k = 0; k < 3; k++) D[k] += ((C[b + w * 3 + k] - C[b + k]) / w - (C[b + k] - C[b - l * 3 + k]) / l) / n; }
  return D;
}
const size = (d: Float64Array) => Math.hypot(d[0], d[1], d[2]);
const area = (F: Float32Array, x0: number, x1: number, y0: number, y1: number) => [0, 1, 2].map((k) => { const v: number[] = []; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) v.push(F[(y * W + x) * 3 + k]); return mid(v); });

let sets: { lit: Edge[]; dim: Edge[]; arm: Edge[] } | null = null;
const lines = () => (sets ??= { lit: edges(9, 15, 3, 7, 3, 33, 18, 42), dim: edges(8, 14, 7, 7, 6, 33, 18, 42), arm: edges(3, 7, 3, 3, 3, 33, 12, 46) });

/** Head turns in which a look says something, degrees. */
export const TURN_MIN = 17, TURN_MAX = 48;
export type Room = { /** dark room: the picture is full of grain */ dark: boolean; /** screen light on */ lamp: boolean };
/** One side of the head in the dark: the last looks, and the running sums over them. */
type Grain = { looks: { p: Float32Array; v: Float32Array }[]; s1: Float64Array; s2: Float64Array };

/** Away for a second, or back at another place: maybe somebody else. A shorter gap (dark room) is the same head. */
export function sameHead(before: { x: number; y: number }, now: { x: number; y: number }, gapMs: number, pxPerMm: number): boolean {
  return gapMs <= 1000 && Math.hypot(now.x - before.x, now.y - before.y) <= (75 + 0.075 * gapMs) * pxPerMm;
}
/** An arm is either there or not: past 13 degrees it comes, below 11 it goes. No half transparent arm on a head held still. */
export const armUp = (opacity: number, was: boolean) => opacity > (was ? 0.25 : 0.7);
/** Arms come and go within this time, ms. */
export const ARM_FADE = 150;

export class ArmCover {
  private hid = 0; private seen = 0; private since = 0; private cuts: number[] = []; private side: [Grain | null, Grain | null] = [null, null];
  private state: '' | 'ear' | 'part' | 'none' = '';
  reset() { this.hid = this.seen = this.since = 0; this.cuts = []; this.side = [null, null]; this.state = ''; }
  get decided() { return this.state !== ''; }
  /** Null = no decision yet: draw no arm. 1 = to the ear, 0 = covered from the start, else where cloth crosses the arm. */
  get cut(): number | null { return this.state === '' ? null : this.state === 'ear' ? 1 : this.state === 'part' ? Math.min(0.85, mid(this.cuts)) : 0; }
  /** How long to wait before the next look, ms. In grain many looks are compared; later on a look now and then is enough. */
  pause(room: Room) { return room.dark ? (this.state ? 200 : 20) : !this.state ? 90 : this.seen < 6 ? 200 : 500; }

  private decide(now: number) {
    if (this.seen < 1.5) return; // two good looks, or more from a small turn
    const e = this.hid / this.seen; let to: 'ear' | 'part' | 'none' = 'ear';
    // cloth that leaves the front of the arm free (shemagh, ghutra) crosses it beyond 40 % in nearly every look; hijab and hair cross it earlier
    if (e > (!this.state ? 0.45 : this.state === 'ear' ? 0.6 : 0.4)) to = this.cuts.length > 1 && mid(this.cuts) > (this.state === 'part' ? 0.34 : 0.38) && this.cuts.filter((x) => x < 0.34).length < this.cuts.length * 0.3 ? 'part' : 'none';
    if (to === this.state) { this.since = now; return; }
    if (!this.state || now - this.since > 700) { this.state = to; this.since = now; }
  }

  /** One look: the cells of the side turned to the camera (readCells), how far the head is turned (degrees). */
  look(cells: Float32Array, left: boolean, turnDeg: number, now: number, room: Room) {
    const turn = Math.abs(turnDeg); if (turn < TURN_MIN || turn > TURN_MAX) return;
    const { lit, dim, arm } = lines(), at = left ? 0 : 1; let P = cells, best = 0, vote: number;
    if (!room.dark) {
      const F = feats(P, 16, 1), C = sums(F); this.side[at] = null;
      for (const e of lit) best = Math.max(best, size(step(C, e, 2)) ** 0.75 * size(step(C, e, 7)) ** 0.25);
      // turned less than 24 degrees the side of the head is seen shorter and the same edge is weaker: below `bare` it is clearly a bare head, above
      // at0 + 0.05 clearly covered, and between the two this look says nothing (vote -1): the arm waits until the head turns further
      const at0 = Math.min(0.22, 0.15 + (turn - 17) * 0.01), bare = turn < 24 ? 0.1 + (turn - 17) * 0.0171 : 0;
      vote = !bare ? ramp(best, at0, 0.05) : best < bare ? 0 : best > at0 + 0.05 ? 1 : -1;
      // a full beard joined to the sideburns is such an edge too, but behind it comes the ear: this person's skin again
      const ck = area(F, 3, 8, 11, 15), er = area(F, 40, 47, 5, 10), bd = area(F, 22, 33, 6, 11);
      if (Math.hypot(er[0] - ck[0], er[1] - ck[1]) < 0.22 && Math.abs(er[2] - ck[2]) < 0.4 && er[2] - bd[2] > 0.3 && bd[2] - ck[2] < -0.25) vote = 0;
    } else {
      const C = sums(feats(P, 50, 0.45)), N = dim.length, v = new Float32Array(N * 6);
      for (let q = 0; q < N; q++) for (let f = 0; f < 2; f++) { step(C, dim[q], f ? 7 : 3); for (let k = 0; k < 3; k++) v[q * 6 + f * 3 + k] = D[k]; }
      const S = (this.side[at] ??= { looks: [], s1: new Float64Array(N * 6), s2: new Float64Array(N * 6) });
      S.looks.push({ p: P, v }); for (let i = 0; i < v.length; i++) { S.s1[i] += v[i]; S.s2[i] += v[i] * v[i]; }
      if (S.looks.length > 14) { const o = S.looks.shift()!.v; for (let i = 0; i < o.length; i++) { S.s1[i] -= o[i]; S.s2[i] -= o[i] * o[i]; } }
      const n = S.looks.length; if (n < 6) return;
      for (let q = 0; q < N; q++) { // near and far step, each as the mean product of two different looks: grain cancels out
        let z2 = 1;
        for (let f = 0; f < 2; f++) { let all = 0; for (let k = 0; k < 3; k++) { const i = q * 6 + f * 3 + k; all += S.s1[i] * S.s1[i] - S.s2[i]; } z2 *= Math.max(0, all / (n * (n - 1))); }
        best = Math.max(best, z2 ** 0.25);
      }
      // without the screen light the picture is mostly grain: clearer evidence is asked for
      const gt = room.lamp ? 0.1 : 0.14; vote = ramp(best, gt, 0.02); if (turn < 24 && best > gt - 0.02 && best < gt + 0.02) vote = -1;
      if (vote > 0.5) { P = new Float32Array(cells.length); for (const l of S.looks) for (let i = 0; i < P.length; i++) P[i] += l.p[i] / n; }
    }
    if (vote < 0) return;
    if (vote > 0.5) { // where it crosses the arm: the first strong edge in the arm's own rows
      const C = sums(feats(P, room.dark ? 30 : 16, 1)), z = arm.map((e) => size(step(C, e, 3))), top = Math.max(...z); let first = 99;
      if (top > 0.15) { arm.forEach((e, q) => { if (z[q] >= Math.max(0.15, 0.6 * top)) first = Math.min(first, e.m); }); this.cuts.push(first * 0.025 - 0.1); if (this.cuts.length > 15) this.cuts.shift(); }
    }
    const wt = Math.min(1, 0.3 + (turn - 17) * 0.12), cap = room.dark ? 5 : 12, keep = this.seen > cap ? cap / this.seen : 1; // in grain each look already sums up the last 14
    this.hid = this.hid * keep + wt * vote; this.seen = this.seen * keep + wt;
    this.decide(now);
  }
}
