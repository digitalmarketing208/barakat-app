// Money formatting from the API's currencyCode (each store answers in its own currency: SAR or AED). Pure, unit-tested.
export type Lang = 'ar' | 'en';
type M = { amount: string; currencyCode?: string | null };

/** Arabic / English short labels. Unknown codes show the ISO code itself. */
const LABELS: Record<string, { ar: string; en: string }> = {
  SAR: { ar: 'ر.س', en: 'SAR' },
  AED: { ar: 'د.إ', en: 'AED' },
};

export const currencyLabel = (code: string | null | undefined, lang: Lang): string => {
  const c = (code ?? '').toUpperCase();
  return LABELS[c]?.[lang] ?? c;
};

/** "199" or "199.50": whole amounts without decimals (same rule as shopify.ts money()). */
export const amountText = (m: { amount: string }): string => {
  const n = Number(m.amount);
  if (!Number.isFinite(n)) return '0';
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
};

/** "199 ر.س" / "199 SAR" / "45.50 AED". `fallback` is the store currency when the API gave none (local placeholders). */
export const formatMoney = (m: M, lang: Lang, fallback = 'SAR'): string => {
  const label = currencyLabel(m.currencyCode || fallback, lang);
  return label ? `${amountText(m)} ${label}` : amountText(m);
};

/** A zero amount in the store currency (local cart placeholders before Shopify answers). */
export const zero = (currency: string) => ({ amount: '0', currencyCode: currency });
