// Country-specific wording over the shared dictionaries (i18n.tsx, product/strings.ts). Pure, unit-tested.
// Saudi Arabia with its standard 150 SAR threshold keeps the dictionary text exactly as written.
import type { StoreConfig } from '../config';
import { currencyLabel } from './money';

type Lang = 'ar' | 'en';
/** Arabic currency word used in sentences ("150 ريال" / "150 درهم"). */
const WORD_AR: Record<string, string> = { SAR: 'ريال', AED: 'درهم' };

const isDefault = (s: StoreConfig) => s.country === 'SA' && s.currency === 'SAR' && s.freeDeliveryOver === 150;

/** Replaces Saudi currency tokens with the store's (SAR / ر.س / ريال -> AED / د.إ / درهم). No-op for SAR. */
export function swapCurrency(text: string, currency: string): string {
  if (currency === 'SAR') return text;
  return text
    .replace(/\bSAR\b/g, currencyLabel(currency, 'en'))
    .replace(/ر\.س/g, currencyLabel(currency, 'ar'))
    .replace(/ريال/g, WORD_AR[currency] ?? currencyLabel(currency, 'ar'));
}

/** Override for one i18n key in this store, or undefined to use the dictionary. */
export function countryText(store: StoreConfig, lang: Lang, key: string): string | undefined {
  if (isDefault(store)) return undefined;
  const n = store.freeDeliveryOver;
  const ar = lang === 'ar';
  const cur = currencyLabel(store.currency, lang);
  const word = ar ? (WORD_AR[store.currency] ?? cur) : cur;
  const uae = store.country === 'AE';
  switch (key) {
    case 'sar': return cur;
    case 'freeDelivery': return ar ? `توصيل مجاني للطلبات فوق ${n} ${word}` : `Free delivery over ${cur} ${n}`;
    case 'freeDeliveryLeft': return ar ? `أضف {n} ${word} للحصول على توصيل مجاني` : `Add ${cur} {n} more for free delivery`;
    case 'freeShipNote': return ar ? `شحن مجاني عند الطلب بـ${n} ${word} أو أكثر` : `Free shipping on orders of ${cur} ${n} or more`;
    case 'p2s': return uae ? (ar ? 'داخل الإمارات العربية المتحدة' : 'Across the UAE') : undefined;
    case 'shipReturnsBody': return uae
      ? (ar ? 'الإرجاع خلال 7 أيام عمل · ضمان 12 شهراً · توصيل داخل الإمارات' : 'Returns within 7 working days · 12-month warranty · delivery across the UAE')
      : undefined;
    default: return undefined;
  }
}
