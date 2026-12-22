// Mobile numbers per country, for Shopify customer addresses (E.164 without "+"). Pure, unit-tested.
// Saudi and UAE mobiles both look like 05XXXXXXXX locally, so the country decides the prefix (+966 / +971).
import type { CountryCode } from '../config';

const latin = (s: string) => s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));

/** 9665XXXXXXXX (SA) / 9715XXXXXXXX (AE), or null when it is not a mobile of that country. */
export function normalizeMobileFor(country: CountryCode, input: string | null | undefined): string | null {
  if (!input) return null;
  let d = latin(input).replace(/[\s\-().‎‏‪-‮]/g, '');
  const cc = country === 'AE' ? '971' : '966';
  if (d.startsWith('+')) d = d.slice(1);
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith(cc)) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  if (!/^\d+$/.test(d)) return null;
  return /^5\d{8}$/.test(d) ? `${cc}${d}` : null;
}
