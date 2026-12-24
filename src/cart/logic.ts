// Pure cart helpers (no React): totals shown in the cart, the Rx answer, and the checkout locale.
type Money = { amount: string };
type LineLike = { quantity: number; merchandise: { price: Money } };

/** True for 'Yes', 'yes', 'Yes (photo via WhatsApp)'... : any value starting with "yes" (the Rx attribute is free text from the product page). */
export const isYes = (v: string | null | undefined): boolean => /^\s*yes/i.test(String(v ?? ''));
/** A yes that still needs the prescription sent on WhatsApp: not when the numbers were typed in the app. */
export const needsRxSend = (v: string | null | undefined): boolean => isYes(v) && !/typed/i.test(String(v ?? ''));

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * Gross subtotal = sum of the line prices before any discount; discount = what Shopify allocated;
 * total = Shopify's own totalAmount (never computed here). While the cart is out of sync (or has no discount) the
 * net subtotal is shown as is.
 */
export function cartTotals(cart: { cost: { subtotalAmount: Money; totalAmount: Money }; lines: LineLike[] } | null | undefined, discount: number) {
  if (!cart) return { gross: 0, discount: 0, total: 0 };
  const net = Number(cart.cost.subtotalAmount.amount) || 0;
  if (!(discount > 0)) return { gross: net, discount: 0, total: net };
  const lineSum = r2(cart.lines.reduce((n, l) => n + (Number(l.merchandise.price.amount) || 0) * l.quantity, 0));
  const total = Number(cart.cost.totalAmount.amount);
  return { gross: lineSum > 0 ? lineSum : r2(net + discount), discount, total: Number.isFinite(total) ? total : net };
}

/** Opens Shopify's hosted checkout in the app language: swaps the /en-sa style path locale and sets ?locale. */
export function checkoutUrlLang(url: string, lang: 'ar' | 'en'): string {
  if (!url) return url;
  let u = url.replace(/\/(?:ar|en)(-[a-z]{2})?(?=$|[/?#])/i, (_, region: string | undefined) => `/${lang}${region ?? ''}`);
  if (/[?&]locale=/i.test(u)) u = u.replace(/([?&]locale=)[^&#]*/i, `$1${lang}`);
  else { const h = u.indexOf('#'); const base = h < 0 ? u : u.slice(0, h); u = `${base}${base.includes('?') ? '&' : '?'}locale=${lang}${h < 0 ? '' : u.slice(h)}`; }
  return u;
}
