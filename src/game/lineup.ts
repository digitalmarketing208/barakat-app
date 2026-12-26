// Barakat Merge – the ten products of a round, picked fresh from the whole home-brand range (./pool.json).
// Rules: every step costs more than the one before, Selfie has three steps and always the top one, no brand but
// Selfie more than twice, and the ten must look different from each other. No gamer editions: they are not in the pool.
// PURE module: no React Native imports, so tests and scripts can load it.
import raw from './pool.json';

/** One product: handle, brand, type (E eyeglasses, S sunglasses), price when the pool was built, width/height of the
 *  cutout, lens colour + opacity (0-255) and overall colour. The index in the array is the image number. */
export interface PoolItem { h: string; b: string; t: 'E' | 'S'; p: number; a: number; /** how much ink the photo has: rimless frames are nearly invisible when small */ k: number; l: [number, number, number, number]; c: [number, number, number] }
export const POOL = raw as unknown as readonly PoolItem[];

export interface Pick { /** image number */ i: number; handle: string; brand: string; ar: string; type: 'E' | 'S'; ratio: number; faint: boolean; /** SAR; null when today's price is not known on this phone */ price: number | null }
/** handle -> price of every product that can be bought right now */
export type Prices = ReadonlyMap<string, number>;

export const BRAND_AR: Record<string, string> = {
  Selfie: 'سيلفي', Galia: 'قاليا', Aziz: 'عزيز', Badaro: 'بادارو', She: 'شي', 'She Kids': 'شي كيدز', Monaco: 'موناكو', 'Monaco Lite': 'موناكو لايت',
  'Rossi Club': 'روسي كلوب', 'Ultra Lite': 'ألترا لايت', 'Mr.I': 'مستر آي', 'Blue Beat': 'بلو بيت', 'Blue Beat Kids': 'بلو بيت كيدز', Macaron: 'ماكارون', 'R&B': 'آر آند بي',
};
export const HERO = 'Selfie';
const STEPS = 10, HEROES = 3, TRIES = 80;
/** Two steps are at least this far apart in price (SAR), so "dearer" is always visible. */
const GAP = 5;
/** Below this a frame is rimless or hair-thin: at most one a round, and only on a big step. */
const FAINT = 0.055, FAINT_FROM = 5;

function prng(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** How different two frames look, 0 = twins. */
export function difference(x: PoolItem, y: PoolItem): number {
  const over = (p: PoolItem, k: 0 | 1 | 2) => (p.l[k] * p.l[3] + 255 * (255 - p.l[3])) / 255; // the lens as seen on white
  let lens = 0, body = 0;
  for (const k of [0, 1, 2] as const) { lens += Math.abs(over(x, k) - over(y, k)); body += Math.abs(x.c[k] - y.c[k]); }
  return lens / 3 + body / 3 + Math.abs(x.a - y.a) * 45 + (x.t === y.t ? 0 : 20) + (x.b === y.b ? 0 : 8);
}

type Cand = { i: number; it: PoolItem; p: number };

/**
 * Picks the ten products of a round. `prices` = today's prices (sold-out products missing); null when unknown, then
 * the order follows the bundled prices and no number is shown. `recent` = handles to avoid when possible.
 */
export function pickLineup(seed: number, prices: Prices | null = null, recent: ReadonlySet<string> = new Set(), pool: readonly PoolItem[] = POOL): Pick[] {
  const rnd = prng(seed);
  const all: Cand[] = [];
  pool.forEach((it, i) => { const p = prices ? prices.get(it.h) : it.p; if (p && p > 0) all.push({ i, it, p }); });
  const heroes = all.filter((c) => c.it.b === HERO);
  // an unusable price list (store being edited, half a download): fall back to the bundled one, without numbers
  if (prices && (heroes.length < 8 || all.length < 60)) return pickLineup(seed, null, recent, pool);
  const some = <X,>(a: readonly X[]): X => a[Math.floor(rnd() * a.length)];
  const byBrand = new Map<string, Cand[]>();
  for (const c of all) if (c.it.b !== HERO) byBrand.set(c.it.b, [...(byBrand.get(c.it.b) ?? []), c]);
  const brands = [...byBrand.keys()];
  // bigger ranges come up more often, small ones still get their turn
  const weights = brands.map((b) => Math.sqrt(byBrand.get(b)!.length)), sum = weights.reduce((x, y) => x + y, 0);
  const someBrand = () => { let r = rnd() * sum; for (let k = 0; k < brands.length; k++) { r -= weights[k]; if (r <= 0) return brands[k]; } return brands[brands.length - 1]; };
  const sorted = heroes.map((c) => c.p).sort((x, y) => x - y);
  const topFrom = sorted[Math.floor(sorted.length * 0.6)];
  const strong = heroes.filter((c) => c.p >= topFrom && c.it.k >= FAINT), tops = strong.length ? strong : heroes;

  let best: Cand[] = [], bestScore = -1;
  for (let n = 0; n < TRIES; n++) {
    const top = some(tops), set = [top], count: Record<string, number> = {};
    const fits = (c: Cand) => c.p <= top.p - GAP && set.every((o) => Math.abs(o.p - c.p) >= GAP);
    for (let k = 0; k < 30 && set.length < HEROES; k++) { const c = some(heroes); if (fits(c)) set.push(c); }
    for (let k = 0; k < 300 && set.length < STEPS; k++) {
      const b = someBrand();
      if ((count[b] ?? 0) >= 2) continue;
      const c = some(byBrand.get(b)!);
      if (!fits(c)) continue;
      count[b] = (count[b] ?? 0) + 1;
      set.push(c);
    }
    if (set.length < STEPS) { if (set.length > best.length && bestScore < 0) best = set; continue; }
    const faint = [...set].sort((x, y) => x.p - y.p).flatMap((c, k) => (c.it.k < FAINT ? [k] : []));
    if (faint.length > 1 || faint.some((k) => k < FAINT_FROM)) continue;
    let near = 1e9;
    for (let x = 0; x < STEPS; x++) for (let y = 0; y < x; y++) near = Math.min(near, difference(set[x].it, set[y].it));
    const sun = set.filter((c) => c.it.t === 'S').length;
    const score = near - 6 * set.filter((c) => recent.has(c.it.h)).length - 10 * Math.max(0, 3 - Math.min(sun, STEPS - sun)) + 1000;
    if (score > bestScore) { bestScore = score; best = set; }
  }
  // Prices so flat that ten distinct steps do not exist (a one-price sale): use the bundled order, without numbers.
  if (best.length < STEPS && prices) return pickLineup(seed, null, recent, pool);
  return best.sort((x, y) => x.p - y.p).map((c) => ({
    i: c.i, handle: c.it.h, brand: c.it.b, ar: BRAND_AR[c.it.b] ?? c.it.b, type: c.it.t, ratio: c.it.a, faint: c.it.k < FAINT, price: prices ? c.p : null,
  }));
}
