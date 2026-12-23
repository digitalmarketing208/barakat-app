// Coloured contact lens try-on engine. Pure TypeScript, no dependencies: the SAME file runs in the app (photo mode),
// on the website (bundled to assets/bo-lens-engine.js) and in the Node audit harness.
//
// Input : an RGBA frame, the two irises (from MediaPipe Face Landmarker 478 points, or found in the pixels from a rough
//         eye box when the tracker has no iris points), and a lens texture (256x256 RGBA, clear pupil, soft edge).
// Output: the frame with the lens drawn in place. Nothing is uploaded; nothing is stored.
//
// What makes it look real:
//  - the lens is an opaque print, so it is alpha-blended (works on very dark eyes), not multiplied or soft-lighted
//  - exposure: the lens is dimmed/brightened to the scene using the white of the eye (or the skin) as the reference
//  - the pupil opening stays clear (texture alpha) and the wearer's own iris shows through the inner fade
//  - catch-lights are kept (bright pixels inside the iris are not painted over)
//  - eyelids and lashes cover the lens: lid polygon from the landmarks x a per-pixel skin / lash test
//  - a soft upper-lid shadow and a share of the original shading stay on top of the lens

export type Pt = { x: number; y: number };
export type Eye = { cx: number; cy: number; r: number; lid?: Pt[] };
export type Frame = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };
export type Texture = { data: Uint8ClampedArray | Uint8Array; size: number; mips?: { data: Uint8Array; size: number }[] };
export type Look = 'natural' | 'bold';
export type RenderOpts = {
  look?: Look;
  /** printed diameter relative to the wearer's iris (coloured lenses are a little larger than the iris). */
  graphicScale?: number;
  /** move/resize the iris circle on the pixels before drawing (recommended). */
  refine?: boolean;
  /** when set, receives the final per-pixel alpha (0..255) for the whole frame: used by the audit. */
  maskOut?: Uint8Array;
};
export type EyeStats = { cx: number; cy: number; r: number; exposure: number; irisY: number; coverage: number; drawn: boolean };

// MediaPipe Face Landmarker indices. "right" = the person's right eye (image left when not mirrored).
export const IRIS_RIGHT = [468, 469, 470, 471, 472];
export const IRIS_LEFT = [473, 474, 475, 476, 477];
export const LID_RIGHT = [33, 246, 161, 160, 159, 158, 157, 173, 133, 155, 154, 153, 145, 144, 163, 7];
export const LID_LEFT = [263, 466, 388, 387, 386, 385, 384, 398, 362, 382, 381, 380, 374, 373, 390, 249];

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
const sstep = (lo: number, hi: number, v: number) => { const t = clamp((v - lo) / (hi - lo), 0, 1); return t * t * (3 - 2 * t); };

/** Landmarks in PIXELS (x, y). Returns the two eyes ready for renderEye. */
export function eyesFromLandmarks(lm: Pt[]): { right: Eye; left: Eye } | null {
  if (!lm || lm.length < 478) return null;
  const one = (iris: number[], lid: number[]): Eye => {
    const c = lm[iris[0]];
    let r = 0;
    for (let i = 1; i < 5; i++) r += Math.hypot(lm[iris[i]].x - c.x, lm[iris[i]].y - c.y);
    return { cx: c.x, cy: c.y, r: r / 4, lid: lid.map((i) => ({ x: lm[i].x, y: lm[i].y })) };
  };
  return { right: one(IRIS_RIGHT, LID_RIGHT), left: one(IRIS_LEFT, LID_LEFT) };
}

function lumaAt(f: Frame, x: number, y: number): number {
  const w = f.width, h = f.height;
  const x0 = clamp(Math.floor(x), 0, w - 2), y0 = clamp(Math.floor(y), 0, h - 2);
  const fx = clamp(x - x0, 0, 1), fy = clamp(y - y0, 0, 1);
  const d = f.data; const i = (y0 * w + x0) * 4, j = i + w * 4;
  const l = (k: number) => 0.299 * d[k] + 0.587 * d[k + 1] + 0.114 * d[k + 2];
  return (l(i) * (1 - fx) + l(i + 4) * fx) * (1 - fy) + (l(j) * (1 - fx) + l(j + 4) * fx) * fy;
}

/** Signed distance to a polygon (positive inside), in pixels. */
export function polyDist(poly: Pt[], x: number, y: number): number {
  let inside = false, best = 1e18;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    const vx = b.x - a.x, vy = b.y - a.y; const L = vx * vx + vy * vy || 1;
    const t = clamp(((x - a.x) * vx + (y - a.y) * vy) / L, 0, 1);
    const dx = x - (a.x + vx * t), dy = y - (a.y + vy * t); const d2 = dx * dx + dy * dy;
    if (d2 < best) best = d2;
  }
  return (inside ? 1 : -1) * Math.sqrt(best);
}

const ARC_SIDE_R = [-35, -25, -15, -5, 5, 15, 25, 35];
const ARC_SIDE_L = ARC_SIDE_R.map((a) => a + 180);
const ARC_BOTTOM = [55, 70, 90, 110, 125];

/** Limbus contrast: how much brighter the outside of the circle is than the inside, on the two side arcs and below. */
function limbusScore(f: Frame, cx: number, cy: number, r: number, lid?: Pt[]): number {
  const arc = (angs: number[]) => {
    let s = 0, n = 0;
    for (const a of angs) {
      const c = Math.cos((a * Math.PI) / 180), si = Math.sin((a * Math.PI) / 180);
      const xo = cx + c * r * 1.13, yo = cy + si * r * 1.13;
      if (lid && polyDist(lid, xo, yo) < 0) continue;      // outside the eye opening: skin, not sclera
      s += lumaAt(f, xo, yo) - lumaAt(f, cx + c * r * 0.9, cy + si * r * 0.9); n++;
    }
    return n >= 2 ? s / n : NaN;
  };
  const a = arc(ARC_SIDE_R), b = arc(ARC_SIDE_L), c = arc(ARC_BOTTOM);
  let sides: number;
  if (isNaN(a) && isNaN(b)) return -1e9;
  if (isNaN(a)) sides = b; else if (isNaN(b)) sides = a; else sides = Math.min(a, b) * 0.7 + (a + b) * 0.15;
  return sides + (isNaN(c) ? 0 : 0.2 * c);
}

/** Nudge the circle onto the real limbus. Small search around the tracker's guess; returns the guess when unsure. */
export function refineIris(f: Frame, eye: Eye, maxShift = 0.2, rLo = 0.86, rHi = 1.13): Eye {
  let { cx, cy, r } = eye;
  if (r < 4) return eye;
  let sc = limbusScore(f, cx, cy, r, eye.lid);
  if (sc < -1e8) return eye;
  const base = sc;
  for (const step of [r * 0.1, r * 0.05, r * 0.025]) {
    let moved = true, guard = 0;
    while (moved && guard++ < 12) {
      moved = false;
      for (const [dx, dy, dr] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
        const nx = cx + dx * step, ny = cy + dy * step, nr = r + dr * step;
        if (Math.hypot(nx - eye.cx, ny - eye.cy) > maxShift * eye.r || nr < rLo * eye.r || nr > rHi * eye.r) continue;
        const s2 = limbusScore(f, nx, ny, nr, eye.lid);
        if (s2 > sc + 0.25) { sc = s2; cx = nx; cy = ny; r = nr; moved = true; }
      }
    }
  }
  // accept only a clear improvement on a clear edge
  if (sc < 12 || sc < base + 1.5) return eye;
  return { cx, cy, r, lid: eye.lid };
}

/**
 * Find an iris with no landmarks: exhaustive search inside a rough eye box (app photo mode: the user lines the eyes
 * up with two guides). Returns null when no convincing circle is found.
 */
export function findIris(f: Frame, box: { x: number; y: number; w: number; h: number }): Eye | null {
  const r = findIrisScored(f, box); return r ? r.eye : null;
}
/** findIris with its confidence score (limbus contrast in grey levels, minus unevenness inside). */
export function findIrisScored(f: Frame, box: { x: number; y: number; w: number; h: number }): { eye: Eye; score: number } | null {
  let best = { s: -1e9, cx: 0, cy: 0, r: 0 };
  const step = Math.max(1, box.w / 48);
  for (let r = box.w * 0.1; r <= box.w * 0.215; r += step) {
    for (let cy = box.y + r * 0.5; cy <= box.y + box.h - r * 0.5; cy += step) {
      for (let cx = box.x + r; cx <= box.x + box.w - r; cx += step) {
        let s = limbusScore(f, cx, cy, r);
        if (s < best.s) continue;
        // the inside must be one even, darker disc (rejects eyebrows and lash lines)
        let m = 0, m2 = 0, n = 0;
        for (let a = -30; a <= 210; a += 30) {
          const v = lumaAt(f, cx + Math.cos((a * Math.PI) / 180) * r * 0.7, cy + Math.sin((a * Math.PI) / 180) * r * 0.7);
          m += v; m2 += v * v; n++;
        }
        m /= n; s -= 0.8 * Math.sqrt(Math.max(0, m2 / n - m * m));
        if (s > best.s) best = { s, cx, cy, r };
      }
    }
  }
  if (best.s < 14) return null;
  const e = refineIris(f, { cx: best.cx, cy: best.cy, r: best.r }, 0.3, 0.85, 1.15);
  const lid = estimateLids(f, e);
  return { eye: lid ? { ...e, lid } : e, score: best.s };
}

/**
 * Eyelids with no landmarks: in each column over the iris, walk up and down from the centre until the pixels turn
 * from iris into skin. The upper edge is pulled down a little so the lash line stays uncoloured.
 */
export function estimateLids(f: Frame, eye: Eye): Pt[] | null {
  const { cx, cy, r } = eye; const W = f.width, H = f.height, d = f.data;
  const at = (x: number, y: number) => { const i = (clamp(Math.round(y), 0, H - 1) * W + clamp(Math.round(x), 0, W - 1)) * 4; const Y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; return [Y, (d[i] - Y) * 0.713]; };
  const medOf = (v: number[]) => { v.sort((a, b) => a - b); return v[v.length >> 1]; };
  const ir: number[][] = [], sk: number[][] = [];
  for (const a of [0, 20, 160, 180, 200, 340, 60, 120]) ir.push(at(cx + Math.cos((a * Math.PI) / 180) * r * 0.7, cy + Math.sin((a * Math.PI) / 180) * r * 0.7));
  for (const dx of [-0.9, -0.45, 0, 0.45, 0.9]) for (const dy of [1.9, 2.2, 2.5]) sk.push(at(cx + dx * r, cy + dy * r));
  const iY = medOf(ir.map((p) => p[0])), iC = medOf(ir.map((p) => p[1])), kY = medOf(sk.map((p) => p[0])), kC = medOf(sk.map((p) => p[1]));
  const sY = Math.max(14, Math.abs(kY - iY) / 3);
  if (Math.abs(kY - iY) < 18 && Math.abs(kC - iC) < 7) return null;        // skin and iris look alike here: do not guess
  const skinLike = (x: number, y: number) => {
    const [Y, C] = at(x, y);
    const di = ((Y - iY) / sY) ** 2 + ((C - iC) / 8) ** 2, dk = ((Y - kY) / sY) ** 2 + ((C - kC) / 8) ** 2;
    return dk < di;
  };
  const xs: number[] = [], up: number[] = [], lo: number[] = [];
  for (let dx = -1.05; dx <= 1.051; dx += 0.15) {
    const x = cx + dx * r; const span = Math.sqrt(Math.max(0.05, 1.21 - dx * dx)) * r;   // do not look beyond the lens
    let yu = -span, yl = span, run = 0;
    for (let t = r * 0.15; t <= span; t += 1) { if (skinLike(x, cy - t)) { if (++run >= 3) { yu = -(t - 2); break; } } else run = 0; }
    run = 0;
    for (let t = r * 0.3; t <= span; t += 1) { if (skinLike(x, cy + t)) { if (++run >= 3) { yl = t - 2; break; } } else run = 0; }
    xs.push(x); up.push(yu); lo.push(yl);
  }
  const med3 = (v: number[]) => v.map((_, i) => medOf([v[Math.max(0, i - 1)], v[i], v[Math.min(v.length - 1, i + 1)]]));
  const u = med3(up), l = med3(lo);
  const top: Pt[] = [], bot: Pt[] = [];
  top.push({ x: cx - r * 2.2, y: cy + u[0] + r * 0.14 }); bot.push({ x: cx - r * 2.2, y: cy + l[0] });
  for (let i = 0; i < xs.length; i++) { top.push({ x: xs[i], y: cy + u[i] + r * 0.14 }); bot.push({ x: xs[i], y: cy + l[i] - r * 0.02 }); }
  top.push({ x: cx + r * 2.2, y: cy + u[u.length - 1] + r * 0.14 }); bot.push({ x: cx + r * 2.2, y: cy + l[l.length - 1] });
  return top.concat(bot.reverse());
}

function buildMips(t: Texture) {
  if (t.mips) return t.mips;
  const mips: { data: Uint8Array; size: number }[] = [];
  let src = { data: t.data as Uint8Array, size: t.size };
  // premultiplied box filter so transparent texels do not bleed colour
  while (src.size > 8) {
    const n = src.size >> 1; const d = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let k = 0; k < 4; k++) {
        const i = ((y * 2 + (k >> 1)) * src.size + x * 2 + (k & 1)) * 4; const al = src.data[i + 3];
        r += src.data[i] * al; g += src.data[i + 1] * al; b += src.data[i + 2] * al; a += al;
      }
      const o = (y * n + x) * 4;
      if (a > 0) { d[o] = r / a; d[o + 1] = g / a; d[o + 2] = b / a; }
      d[o + 3] = a / 4;
    }
    src = { data: d, size: n }; mips.push(src);
  }
  t.mips = mips; return mips;
}

const OPACITY: Record<Look, number> = { natural: 0.84, bold: 0.97 };
const DETAIL: Record<Look, number> = { natural: 0.45, bold: 0.2 };

/** Draw one lens in place. Returns what was measured (for smoothing in video and for the audit). */
export function renderEye(f: Frame, eyeIn: Eye, tex: Texture, opts: RenderOpts = {}): EyeStats {
  const look = opts.look ?? 'natural';
  const eye = opts.refine === false ? eyeIn : refineIris(f, eyeIn);
  const { cx, cy, r, lid } = eye;
  const W = f.width, H = f.height, d = f.data;
  const none: EyeStats = { cx, cy, r, exposure: 1, irisY: 0, coverage: 0, drawn: false };
  if (!(r >= 3) || cx < 0 || cy < 0 || cx >= W || cy >= H) return none;
  const R = r * (opts.graphicScale ?? 1.04);

  // ---- colour statistics: iris (side arcs of the ring), skin (below the eye), sclera (beside the iris) ----
  const px = (x: number, y: number) => { const i = (clamp(Math.round(y), 0, H - 1) * W + clamp(Math.round(x), 0, W - 1)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const ycc = (c: number[]) => { const y = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]; return [y, (c[2] - y) * 0.564, (c[0] - y) * 0.713]; };
  const iris: number[][] = [];
  for (const rr of [0.5, 0.62, 0.74, 0.84]) for (const a of [-30, -15, 0, 15, 30, 150, 165, 180, 195, 210, 60, 90, 120]) {
    const x = cx + Math.cos((a * Math.PI) / 180) * r * rr, y = cy + Math.sin((a * Math.PI) / 180) * r * rr;
    if (lid && polyDist(lid, x, y) < r * 0.08) continue;
    iris.push(ycc(px(x, y)));
  }
  if (iris.length < 8) return none;
  const med = (arr: number[][], k: number) => { const v = arr.map((p) => p[k]).sort((a, b) => a - b); return v[v.length >> 1]; };
  const iY = med(iris, 0), iCb = med(iris, 1), iCr = med(iris, 2);
  let sY = 0; for (const p of iris) sY += Math.abs(p[0] - iY); sY = Math.max(7, (sY / iris.length) * 1.5);
  const lidBottom = lid ? Math.max(...lid.map((p) => p.y)) : cy + r * 1.1;
  const skin: number[][] = [];
  for (const dy of [0.75, 1.0, 1.3]) for (const dx of [-0.9, -0.45, 0, 0.45, 0.9]) skin.push(ycc(px(cx + dx * r, lidBottom + dy * r)));
  const kY = med(skin, 0), kCb = med(skin, 1), kCr = med(skin, 2);
  const scl: number[][] = [];
  for (const dx of [-1.75, -1.55, -1.38, 1.38, 1.55, 1.75]) for (const dy of [-0.12, 0.08, 0.25]) {
    const x = cx + dx * r, y = cy + dy * r;
    if (lid && polyDist(lid, x, y) < r * 0.1) continue;
    const p = ycc(px(x, y)); if (p[0] > iY + 22 && p[0] > kY - 25) scl.push(p);
  }
  const hasScl = scl.length >= 2;
  const wY = hasScl ? med(scl, 0) : 0, wCb = hasScl ? med(scl, 1) : 0, wCr = hasScl ? med(scl, 2) : 0;
  // exposure: textures were made from studio macros where the white of the eye sits near 205 and skin near 165
  // (compressed: a dim selfie still has to show the colour the shopper is choosing)
  const exposure = clamp(Math.pow(hasScl ? wY / 205 : kY / 165, 0.6), 0.62, 1.1);
  const lightIris = iY > 85;
  const specLo = iY + Math.max(42, 3.2 * sY);
  const lashLo = iY - Math.max(30, 2.6 * sY);

  // ---- per-pixel alpha in the region of interest ----
  const x0 = Math.max(0, Math.floor(cx - R - 2)), x1 = Math.min(W - 1, Math.ceil(cx + R + 2));
  const y0 = Math.max(0, Math.floor(cy - R - 2)), y1 = Math.min(H - 1, Math.ceil(cy + R + 2));
  const rw = x1 - x0 + 1, rh = y1 - y0 + 1; if (rw < 3 || rh < 3) return none;
  const al = new Float32Array(rw * rh), shade = new Float32Array(rw * rh);
  const mips = buildMips(tex);
  // pick the mip whose size is just above the drawn size (avoids shimmer on small eyes)
  let T: { data: Uint8Array | Uint8ClampedArray; size: number } = tex;
  for (const m of mips) { if (m.size >= R * 2 * 1.0) T = m; }
  const half = T.size / 2;
  const tr = new Float32Array(rw * rh), tg = new Float32Array(rw * rh), tb = new Float32Array(rw * rh);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x - cx, dy = y - cy; const rad = Math.sqrt(dx * dx + dy * dy) / R; const o = (y - y0) * rw + (x - x0);
    if (rad >= 1) continue;
    // texture, bilinear
    const u = clamp(half + (dx / R) * half - 0.5, 0, T.size - 1.001), v = clamp(half + (dy / R) * half - 0.5, 0, T.size - 1.001);
    const u0 = Math.floor(u), v0 = Math.floor(v), fu = u - u0, fv = v - v0; const td = T.data, ts = T.size;
    const i00 = (v0 * ts + u0) * 4, i10 = i00 + 4, i01 = i00 + ts * 4, i11 = i01 + 4;
    const w00 = (1 - fu) * (1 - fv) * td[i00 + 3], w10 = fu * (1 - fv) * td[i10 + 3], w01 = (1 - fu) * fv * td[i01 + 3], w11 = fu * fv * td[i11 + 3];
    const wa = w00 + w10 + w01 + w11; if (wa < 1) continue;
    tr[o] = (td[i00] * w00 + td[i10] * w10 + td[i01] * w01 + td[i11] * w11) / wa;
    tg[o] = (td[i00 + 1] * w00 + td[i10 + 1] * w10 + td[i01 + 1] * w01 + td[i11 + 1] * w11) / wa;
    tb[o] = (td[i00 + 2] * w00 + td[i10 + 2] * w10 + td[i01 + 2] * w01 + td[i11 + 2] * w11) / wa;
    let a = wa / 255;
    // eyelids from the landmarks (soft, slightly generous: the pixel test below finds the exact edge)
    let lidShade = 1;
    if (lid) {
      const sd = polyDist(lid, x, y);
      a *= sstep(-r * 0.1, r * 0.06, sd);
      if (a <= 0.003) continue;
      if (dy < 0) lidShade = 1 - 0.3 * (1 - sstep(0, r * 0.42, sd));          // shadow under the upper lid
    } else {
      // no landmarks: almond-shaped prior (most eyes show less iris at the top than at the bottom)
      a *= 1 - sstep(0.62, 0.98, -dy / r) * 0.999;
      a *= 1 - sstep(0.86, 1.12, dy / r);
      lidShade = 1 - 0.3 * sstep(0.2, 0.7, -dy / r);
    }
    const i = (y * W + x) * 4; const Y = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const Cb = (d[i + 2] - Y) * 0.564, Cr = (d[i] - Y) * 0.713;
    // skin / eyelid: closer to the skin sample than to the iris or the white
    const dist = (my: number, mcb: number, mcr: number, s: number) => Math.sqrt(((Y - my) / (s * 2.2)) ** 2 + ((Cb - mcb) / 9) ** 2 + ((Cr - mcr) / 9) ** 2);
    let dEye = dist(iY, iCb, iCr, sY);
    if (hasScl) dEye = Math.min(dEye, dist(wY, wCb, wCr, 12));
    const dSkin = dist(kY, kCb, kCr, 12);
    const rel = (dEye - dSkin) / (dEye + dSkin + 1e-3);
    a *= 1 - sstep(0.05, 0.45, rel);
    // catch-lights stay
    const irisRad = rad * (R / r);
    if (irisRad < 0.93) a *= 1 - sstep(specLo, specLo + 28, Y);
    // dark lashes over a light iris stay dark
    if (lightIris) a *= 1 - 0.85 * (1 - sstep(lashLo - 18, lashLo, Y)) * sstep(0.45, 0.6, irisRad);
    al[o] = a;
    // keep a share of the eye's own shading under the lens
    shade[o] = lidShade * Math.pow(clamp((Y + 12) / (iY + 12), 0.7, 1.35), DETAIL[look]);
  }
  // soften the mask (3x3) so the pixel tests never leave speckle
  const al2 = new Float32Array(rw * rh);
  for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
    let s = 0, n = 0;
    for (let yy = Math.max(0, y - 1); yy <= Math.min(rh - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(rw - 1, x + 1); xx++) { s += al[yy * rw + xx]; n++; }
    al2[y * rw + x] = Math.min(al[y * rw + x] * 1.15 + 0.02, s / n);
  }
  const op = OPACITY[look]; let cov = 0;
  for (let y = 0; y < rh; y++) for (let x = 0; x < rw; x++) {
    const o = y * rw + x; const a = clamp(al2[o], 0, 1) * op; if (a <= 0.004) continue;
    const i = ((y + y0) * W + x + x0) * 4; const k = exposure * shade[o];
    d[i] = clamp(d[i] * (1 - a) + tr[o] * k * a, 0, 255);
    d[i + 1] = clamp(d[i + 1] * (1 - a) + tg[o] * k * a, 0, 255);
    d[i + 2] = clamp(d[i + 2] * (1 - a) + tb[o] * k * a, 0, 255);
    cov += a;
    if (opts.maskOut) opts.maskOut[(y + y0) * W + x + x0] = Math.round(a * 255);
  }
  return { cx, cy, r, exposure, irisY: iY, coverage: cov / (Math.PI * R * R), drawn: cov > 4 };
}

/** Both eyes from 478 MediaPipe landmarks (pixels). Eyes that are closed or turned away are skipped. */
export function renderFace(f: Frame, lm: Pt[], tex: Texture, opts: RenderOpts = {}): { right: EyeStats; left: EyeStats } | null {
  const eyes = eyesFromLandmarks(lm); if (!eyes) return null;
  const open = (e: Eye) => { const ys = e.lid!.map((p) => p.y); return (Math.max(...ys) - Math.min(...ys)) / (2 * e.r); };
  const skip = (e: Eye): EyeStats => ({ cx: e.cx, cy: e.cy, r: e.r, exposure: 1, irisY: 0, coverage: 0, drawn: false });
  return {
    right: open(eyes.right) > 0.28 ? renderEye(f, eyes.right, tex, opts) : skip(eyes.right),
    left: open(eyes.left) > 0.28 ? renderEye(f, eyes.left, tex, opts) : skip(eyes.left),
  };
}

/** Exponential smoothing for video: steady when the eye is still, quick when it moves. */
export function smoothEye(prev: Eye | null, cur: Eye): Eye {
  if (!prev) return cur;
  const move = Math.hypot(cur.cx - prev.cx, cur.cy - prev.cy) / Math.max(cur.r, 1);
  const k = clamp(0.35 + move * 2.2, 0.35, 1);
  return { cx: prev.cx + (cur.cx - prev.cx) * k, cy: prev.cy + (cur.cy - prev.cy) * k, r: prev.r + (cur.r - prev.r) * Math.min(k, 0.5), lid: cur.lid };
}

export const ENGINE_VERSION = '1.0.0';
