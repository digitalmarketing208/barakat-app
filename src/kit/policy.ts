// One source for the policy numbers shown in the trust row and elsewhere, so they cannot drift.
import { activeCountry, storeTimeZone } from '../config';

export const policy = {
  /** Working days for returns. */
  returnDays: 7,
  /** Warranty in months. */
  warrantyMonths: 12,
  /** Delivery promise in working days (owner, 23 Dec 2026): 2–4 working days, no dated promise. */
  deliveryDaysMin: 2,
  deliveryDaysMax: 4,
} as const;

/** Delivery promise text, the same everywhere: «من 2 إلى 4 أيام عمل» / "2–4 working days". */
export const deliveryText = (lang: 'ar' | 'en') => (lang === 'ar' ? `من ${policy.deliveryDaysMin} إلى ${policy.deliveryDaysMax} أيام عمل` : `${policy.deliveryDaysMin}–${policy.deliveryDaysMax} working days`);

/**
 * Dated delivery promise: switched off (2.5.0). The promise is a range of working days, never a date, so this returns null
 * and every caller shows deliveryText instead. Kept for older imports.
 */
export function deliveryDate(lang: 'ar' | 'en', from: number = Date.now()): string | null {
  if (from >= 0) return null;
  try {
    const d = new Date(from + policy.deliveryDaysMax * 86400 * 1000);
    return new Intl.DateTimeFormat(lang === 'ar' ? `ar-${activeCountry()}-u-ca-gregory-nu-latn` : 'en-GB', {
      weekday: 'long', day: 'numeric', month: 'long', timeZone: storeTimeZone(),
    }).format(d);
  } catch { return null; }
}
