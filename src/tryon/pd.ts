// The customer's own PD (pupil distance) for the try-on: optional, kept encrypted on this phone only, never sent anywhere.
// Same meaning and wording as the website (theme assets/bo-tryon-photo.js). Pure parts first, so plain-Node tests can run them.
import type { ManualRx } from '../rx/manualRx';

export const PD_MIN = 44, PD_MAX = 80;

/** "62", "62.5", "31/31.5", Arabic digits. Null = empty, NaN = not a PD. */
export function readPd(text: string | null | undefined): number | null {
  const t = String(text ?? '').replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632)).replace(/[٫,]/g, '.');
  const n = (t.match(/\d+(?:\.\d+)?/g) ?? []).map(Number);
  if (!n.length) return t.trim() ? NaN : null;
  const v = n.length === 2 && n[0] < 42 && n[1] < 42 ? n[0] + n[1] : n.length === 1 ? n[0] : NaN;
  return v >= PD_MIN && v <= PD_MAX ? v : NaN;
}

/** The PD typed in the prescription step, or null while it is not complete. */
export function pdOfRx(rx: ManualRx | null | undefined): number | null {
  if (!rx) return null;
  if (rx.pdMode === 'dual' && !(rx.pdR && rx.pdL)) return null;
  const v = readPd(rx.pdMode === 'dual' ? `${rx.pdR}/${rx.pdL}` : rx.pd);
  return v === null || Number.isNaN(v) ? null : v;
}

// Seen in the prescription step since the app was opened. Only offered: the try-on uses it after the customer's tap.
let fromRx: number | null = null;
export const noteRxPd = (rx: ManualRx | null | undefined) => { const v = pdOfRx(rx); if (v !== null) fromRx = v; };
export const offeredPd = () => fromRx;

/** pd null = asked and skipped. */
export type SavedPd = { pd: number | null };
const KEY = 'tryon.pd';
// eslint-disable-next-line @typescript-eslint/no-require-imports -- native storage, loaded when the try-on opens
const vault = () => require('../auth/vault') as typeof import('../auth/vault');

export async function loadPd(): Promise<SavedPd | null> {
  try {
    const v = await vault().vaultGet<SavedPd>(KEY);
    if (!v) return null;
    return { pd: typeof v.pd === 'number' && v.pd >= PD_MIN && v.pd <= PD_MAX ? v.pd : null };
  } catch { return null; }
}
export async function savePd(pd: number | null): Promise<void> { try { await vault().vaultSet(KEY, { pd } satisfies SavedPd); } catch { /* kept for this visit only */ } }
/** "Remove my data from this phone". */
export async function forgetPd(): Promise<void> { fromRx = null; try { await vault().vaultRemove(KEY); } catch { /* nothing saved */ } }
