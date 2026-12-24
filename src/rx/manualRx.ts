// Manual prescription entry in the lens flow (owner approval, v2.6.1).
// Values go on the frame's cart line with the SAME keys and format as the website lens flow
// (theme assets/bo-pdp.js, rx === 'type'): "العين اليمنى"/"Right eye" and "العين اليسرى"/"Left eye" =
// "SPH -1.25 / CYL -0.50 / AXIS 90" (CYL and AXIS only when CYL is not 0), "PD" = "62 mm".
// The website has no ADD field: the app adds it as its own "ADD" key ("+1.50") only when chosen.

export type EyeEntry = { sph: string; cyl: string; axis: string };
export type ManualRx = { right: EyeEntry; left: EyeEntry; add: string; pdMode: 'single' | 'dual'; pd: string; pdR: string; pdL: string };

export const emptyManualRx = (): ManualRx => ({
  right: { sph: '', cyl: '', axis: '' }, left: { sph: '', cyl: '', axis: '' }, add: '', pdMode: 'single', pd: '', pdR: '', pdL: '',
});

/** Same as the website's pl(): 0 -> "0.00", else a sign and two decimals. */
export const pl = (n: number) => (n === 0 ? '0.00' : (n > 0 ? '+' : '-') + Math.abs(n).toFixed(2));

const range = (from: number, to: number, step: number) => {
  const out: number[] = [];
  const k = Math.round((to - from) / step);
  for (let i = 0; i <= k; i++) out.push(Math.round((from + i * step) * 100) / 100);
  return out;
};
const half = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** SPH -20.00 to +12.00 step 0.25 (minus first, as on a prescription). */
export const SPH_OPTIONS = range(-20, 12, 0.25).map(pl);
/** CYL -6.00 to +6.00 step 0.25. */
export const CYL_OPTIONS = range(-6, 6, 0.25).map(pl);
/** AXIS 0 to 180 step 1. */
export const AXIS_OPTIONS = range(0, 180, 1).map(String);
/** ADD +0.75 to +3.50 step 0.25 (optional). */
export const ADD_OPTIONS = range(0.75, 3.5, 0.25).map(pl);
/** PD 50 to 80 mm step 0.5, or per eye 25 to 40 mm step 0.5. */
export const PD_OPTIONS = range(50, 80, 0.5).map(half);
export const PD_EYE_OPTIONS = range(25, 40, 0.5).map(half);

export const needsAxis = (e: EyeEntry) => !!e.cyl && e.cyl !== '0.00';

export type RxIssue = { field: string; ar: string; en: string } | null;

/** First missing field, or null when the entry is complete. AXIS is required only when CYL is not 0; ADD is optional. */
export function manualRxIssue(rx: ManualRx): RxIssue {
  for (const side of ['right', 'left'] as const) {
    const e = rx[side];
    const ar = side === 'right' ? 'اليمنى' : 'اليسرى';
    if (!e.sph) return { field: `${side}.sph`, ar: `اختر SPH للعين ${ar}`, en: `Choose SPH for the ${side} eye` };
    if (needsAxis(e) && !e.axis) return { field: `${side}.axis`, ar: `اختر AXIS من 0 إلى 180 للعين ${ar}`, en: `Choose AXIS from 0 to 180 for the ${side} eye` };
  }
  if (rx.pdMode === 'single' && !rx.pd) return { field: 'pd', ar: 'اختر PD المسافة بين الحدقتين', en: 'Choose your PD (pupil distance)' };
  if (rx.pdMode === 'dual' && (!rx.pdR || !rx.pdL)) return { field: 'pd', ar: 'اختر PD لكل عين', en: 'Choose the PD for each eye' };
  return null;
}

const eyeText = (e: EyeEntry) => 'SPH ' + e.sph + (needsAxis(e) ? ' / CYL ' + e.cyl + ' / AXIS ' + e.axis : '');

/** Cart line attributes for a complete entry, keys in the app language as the website does. */
export function manualRxAttrs(rx: ManualRx, lang: string): { key: string; value: string }[] {
  const ar = lang === 'ar';
  const out = [
    { key: ar ? 'العين اليمنى' : 'Right eye', value: eyeText(rx.right) },
    { key: ar ? 'العين اليسرى' : 'Left eye', value: eyeText(rx.left) },
  ];
  if (rx.add) out.push({ key: 'ADD', value: rx.add });
  const pd = rx.pdMode === 'dual' ? (rx.pdR && rx.pdL ? `R ${rx.pdR} / L ${rx.pdL} mm` : '') : rx.pd ? `${rx.pd} mm` : '';
  if (pd) out.push({ key: 'PD', value: pd });
  return out;
}
