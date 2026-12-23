// Photo-mode helpers for the app (pure, unit-tested): decode -> find the eyes -> draw the lens on two small patches.
// The screen shows the original photo and lays the two patches over it, so only a few thousand pixels are re-encoded
// when the shopper switches colour.
import { Eye, Frame, Look, Pt, Texture, eyesFromLandmarks, findIrisScored, renderEye, EyeStats } from './engine';

export type Patch = { side: 'right' | 'left'; x: number; y: number; w: number; h: number; rgba: Uint8Array; stats: EyeStats };

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LUT = (() => { const t = new Int16Array(128).fill(-1); for (let i = 0; i < 64; i++) t[B64.charCodeAt(i)] = i; return t; })();
/** base64 -> bytes (no atob dependency, ignores whitespace and padding). */
export function fromBase64(s: string): Uint8Array {
  let n = 0; for (let i = 0; i < s.length; i++) if (LUT[s.charCodeAt(i) & 127] >= 0) n++;
  const out = new Uint8Array(Math.floor((n * 3) / 4)); let acc = 0, bits = 0, o = 0;
  for (let i = 0; i < s.length; i++) {
    const v = LUT[s.charCodeAt(i) & 127]; if (v < 0) continue;
    acc = (acc << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out[o++] = (acc >> bits) & 255; }
  }
  return out;
}

/** 478 landmarks as a flat [x, y, z, ...] array in pixels (native barakat-face-mesh result) -> points. */
export function pointsToLandmarks(points: number[] | undefined | null): Pt[] | null {
  if (!points || points.length < 478 * 3) return null;
  const out: Pt[] = new Array(478);
  for (let i = 0; i < 478; i++) out[i] = { x: points[i * 3], y: points[i * 3 + 1] };
  return out;
}

/** Eyes for a photo: from landmarks when the native model is in the build, else from two taps (one per eye). */
export function eyesForPhoto(f: Frame, lm: Pt[] | null, taps?: Pt[], scales: number[] = [0.11, 0.16, 0.24]): Eye[] {
  if (lm) {
    const e = eyesFromLandmarks(lm); if (!e) return [];
    const open = (x: Eye) => { const ys = x.lid!.map((p) => p.y); return (Math.max(...ys) - Math.min(...ys)) / (2 * x.r) > 0.28; };
    return [e.right, e.left].filter((x) => x.r >= 4 && open(x));
  }
  const out: Eye[] = [];
  for (const t of taps ?? []) {
    // the tap is somewhere on the eye: search boxes of three sizes around it. A pupil inside a light iris is also a
    // dark disc with a sharp edge, so among near-equal candidates the larger circle wins.
    const cands: { eye: Eye; score: number }[] = [];
    for (const k of scales) {      // box width as a share of the photo width (defaults suit a selfie)
      const w = f.width * k; const c = findIrisScored(f, { x: t.x - w / 2, y: t.y - w * 0.3, w, h: w * 0.6 });
      if (c && Math.hypot(c.eye.cx - t.x, c.eye.cy - t.y) < c.eye.r * 2.2) cands.push(c);
    }
    if (!cands.length) continue;
    const top = Math.max(...cands.map((c) => c.score));
    out.push(cands.filter((c) => c.score >= top * 0.85).sort((a, b) => b.eye.r - a.eye.r)[0].eye);
  }
  return out;
}

/** Draw the lens for every eye on its own copy of the surrounding pixels. The source frame is not changed. */
export function renderPatches(f: Frame, eyes: Eye[], tex: Texture, look: Look, graphicScale = 1.04): Patch[] {
  const out: Patch[] = [];
  eyes.forEach((e, i) => {
    const bot = e.lid ? Math.max(...e.lid.map((p) => p.y)) : e.cy + e.r;
    const x0 = Math.max(0, Math.floor(e.cx - e.r * 2.3)), y0 = Math.max(0, Math.floor(e.cy - e.r * 1.8));
    const x1 = Math.min(f.width, Math.ceil(e.cx + e.r * 2.3)), y1 = Math.min(f.height, Math.ceil(Math.max(bot, e.cy + e.r) + e.r * 1.6));
    const w = x1 - x0, h = y1 - y0; if (w < 8 || h < 8) return;
    const rgba = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) rgba.set(f.data.subarray(((y + y0) * f.width + x0) * 4, ((y + y0) * f.width + x1) * 4), y * w * 4);
    const local: Eye = { cx: e.cx - x0, cy: e.cy - y0, r: e.r, lid: e.lid?.map((p) => ({ x: p.x - x0, y: p.y - y0 })) };
    const stats = renderEye({ data: rgba, width: w, height: h }, local, tex, { look, graphicScale, refine: true });
    for (let k = 3; k < rgba.length; k += 4) rgba[k] = 255;
    out.push({ side: i === 0 ? 'right' : 'left', x: x0, y: y0, w, h, rgba, stats });
  });
  return out;
}

export type LensEntry = { b: string; n: string; a: string; h: string; c: number[]; s?: number; d?: string };
export type LensManifest = { v: number; lenses: Record<string, LensEntry> };
/** Shopify handle -> texture key ("colored-contact-lenses-lensme-honey" -> "lensme-honey"). */
export const lensKey = (handle: string) => handle.replace(/^colored-contact-lenses-/, '');
/** Keys to offer: the opened product first, then the same brand, then the rest. */
export function orderKeys(m: LensManifest, current: string): string[] {
  const cur = m.lenses[current]; const ks = Object.keys(m.lenses);
  const rank = (k: string) => (k === current ? 0 : cur && m.lenses[k].b === cur.b ? 1 : 2);
  return ks.map((k, i) => ({ k, i })).sort((a, b) => rank(a.k) - rank(b.k) || a.i - b.i).map((x) => x.k);
}
