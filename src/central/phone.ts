import { normalizeMobileFor } from '../country/phone';
import type { CountryCode } from '../config';

// Saudi mobile normalisation. Accepts Arabic-Indic (٠-٩) and Persian (۰-۹) digits, spaces, dashes, brackets,
// and the forms 05XXXXXXXX, 5XXXXXXXX, 9665XXXXXXXX, +9665XXXXXXXX, 009665XXXXXXXX.

/** Converts Arabic-Indic and Eastern Arabic (Persian) digits to 0-9; other characters are kept. */
export function toLatinDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** Returns the mobile as 9665XXXXXXXX (12 digits), or null if it is not a valid Saudi mobile number. */
export function normalizeSaMobile(input: string | null | undefined): string | null {
  if (!input) return null;
  let d = toLatinDigits(input).replace(/[\s\-().‎‏‪-‮]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (!/^\d+$/.test(d)) return null;
  if (d.startsWith('00966')) d = d.slice(5);
  else if (d.startsWith('966')) d = d.slice(3);
  if (d.startsWith('0')) d = d.slice(1);
  return /^5\d{8}$/.test(d) ? `966${d}` : null;
}

/** 9665XXXXXXXX / 9715XXXXXXXX -> "05X XXX XXXX" for display (country defaults to Saudi Arabia). */
export const displayMobile = (m: string, country: CountryCode = 'SA') => {
  const n = country === 'SA' ? normalizeSaMobile(m) : normalizeMobileFor(country, m);
  if (!n) return m;
  const l = '0' + n.slice(3);
  return `${l.slice(0, 3)} ${l.slice(3, 6)} ${l.slice(6)}`;
};

/** Order number as typed (#BO-1023, ١٠٢٣) -> canonical "1023" / "BO-1023" form without '#' or spaces. */
export function normalizeOrderNo(input: string | null | undefined): string {
  return toLatinDigits(input ?? '').replace(/[#\s‎‏]/g, '').toUpperCase().slice(0, 32);
}

/** Basic name check: 2-60 chars, at least two letters (any script). */
export const validName = (s: string) => { const t = s.trim(); return t.length >= 2 && t.length <= 60 && (t.match(/\p{L}/gu)?.length ?? 0) >= 2; };
