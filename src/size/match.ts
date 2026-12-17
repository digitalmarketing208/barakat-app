// Size finder: pure matching over the site's frame-size data (assets/bo-frame-sizes.json, compacted).
export type SizedFrame = { h: string; t: string; te: string; i: string; p: number | null; l: number; b: number; tw: number; type: string };
export type Fit = 'narrow' | 'medium' | 'wide';

/** Owner rule: width = 2 x lens + bridge. <=120 narrow, <=132 medium, else wide. */
export const fitFor = (lens: number, bridge: number): Fit => {
  const w = 2 * lens + bridge;
  return w <= 120 ? 'narrow' : w <= 132 ? 'medium' : 'wide';
};
const sane = (f: SizedFrame) => f.l >= 38 && f.l <= 66 && f.b >= 10 && f.b <= 26;
export const fitOfFrame = (f: SizedFrame): Fit | null => (sane(f) ? fitFor(f.l, f.b) : null);

export type Query = { lens?: number; temple?: number; bridge?: number; tol?: number };
/** Frames whose measurements are within `tol` mm (default 1) of every number entered; closest first. */
export function matchFrames(all: SizedFrame[], q: Query, limit = 40): SizedFrame[] {
  const tol = q.tol ?? 1;
  const has = (n?: number): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
  if (!has(q.lens) && !has(q.temple) && !has(q.bridge)) return [];
  const dist = (f: SizedFrame) => (has(q.lens) ? Math.abs(f.l - q.lens) : 0) + (has(q.temple) ? Math.abs(f.tw - q.temple) : 0) + (has(q.bridge) ? Math.abs(f.b - q.bridge) : 0);
  return all
    .filter((f) => (!has(q.lens) || Math.abs(f.l - q.lens) <= tol) && (!has(q.temple) || Math.abs(f.tw - q.temple) <= tol) && (!has(q.bridge) || Math.abs(f.b - q.bridge) <= tol))
    .sort((a, b) => dist(a) - dist(b) || a.t.localeCompare(b.t))
    .slice(0, limit);
}
/** Parses text typed in a number box ("52", "٥٢", "52 mm") to a number or undefined. */
export function parseMm(v: string): number | undefined {
  const w = v.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const m = w.match(/\d+(\.\d+)?/);
  return m ? Number(m[0]) : undefined;
}
