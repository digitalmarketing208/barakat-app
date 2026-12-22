// "My size" maths (pure, tested in verdict.test.ts). Bands are the ones product/fit.ts already uses:
// lens width under 50 mm is narrow, 50 to 54 medium, 55 and above wide.
import { Fit, fitClass } from '../../product/fit';

export type Size = 'narrow' | 'medium' | 'wide';
export type Verdict = 'fits' | 'narrower' | 'wider';
const ORDER: Record<Size, number> = { narrow: 0, medium: 1, wide: 2 };

export const sizeOfLens = (mm: number): Size => (mm < 50 ? 'narrow' : mm <= 54 ? 'medium' : 'wide');
export const validLens = (mm: number) => Number.isFinite(mm) && mm >= 38 && mm <= 66;

/** The band a frame belongs to, or null when the product carries no size data. */
export function frameSize(fit: Fit | null): Size | null {
  if (!fit) return null;
  const c = fitClass(fit);
  return c === 'fitNarrow' ? 'narrow' : c === 'fitMedium' ? 'medium' : c === 'fitWide' ? 'wide' : null;
}

/** Frame against the shopper's saved size. Null when either side is unknown. */
export function verdictFor(mine: Size | null, fit: Fit | null): Verdict | null {
  const f = frameSize(fit);
  if (!mine || !f) return null;
  return f === mine ? 'fits' : ORDER[f] < ORDER[mine] ? 'narrower' : 'wider';
}

export type MyFit = { size: Size; lens?: number; bridge?: number; temple?: number };
/** Validates a stored value; anything malformed is dropped. */
export function parseMyFit(v: unknown): MyFit | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (o.size !== 'narrow' && o.size !== 'medium' && o.size !== 'wide') return null;
  const n = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? x : undefined);
  return { size: o.size, lens: n(o.lens), bridge: n(o.bridge), temple: n(o.temple) };
}
