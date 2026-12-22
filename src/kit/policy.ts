// One source for the policy numbers shown in the trust row and elsewhere, so they cannot drift.
import { activeCountry, storeTimeZone } from '../config';

export const policy = {
  /** Working days for returns. */
  returnDays: 7,
  /** Warranty in months. */
  warrantyMonths: 12,
  /** Delivery promise in hours. */
  deliveryHours: 48,
} as const;

/** Date the delivery promise works out to, e.g. "Tuesday 2 December". Null when Intl is unavailable. */
export function deliveryDate(lang: 'ar' | 'en', from: number = Date.now()): string | null {
  try {
    const d = new Date(from + policy.deliveryHours * 3600 * 1000);
    return new Intl.DateTimeFormat(lang === 'ar' ? `ar-${activeCountry()}-u-ca-gregory-nu-latn` : 'en-GB', {
      weekday: 'long', day: 'numeric', month: 'long', timeZone: storeTimeZone(),
    }).format(d);
  } catch { return null; }
}
