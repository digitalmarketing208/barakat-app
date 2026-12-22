// Pure discount-code logic for the Shopify cart (no React Native; tested in discount.test.ts).
// Shopify's cartDiscountCodesUpdate REPLACES the whole list, so every change is computed from the current codes.

export type CartCode = { code: string; applicable: boolean };
export type Allocation = { discountedAmount: { amount: string } };

/** Upper case, no spaces, at most 40 characters. '' when nothing usable is left. */
export function normalizeCode(raw: string | null | undefined): string {
  return String(raw ?? '').replace(/\s+/g, '').toUpperCase().slice(0, 40);
}
const same = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();

/** The list to send when adding `code`: applicable codes already on the cart stay, the new one goes last, no duplicates. */
export function codesWith(current: CartCode[] | undefined, code: string): string[] {
  const keep = (current ?? []).filter((c) => c.applicable && !same(c.code, code)).map((c) => c.code);
  return [...keep, code];
}
/** The list to send when removing `code` (non-applicable leftovers are dropped too). */
export function codesWithout(current: CartCode[] | undefined, code: string): string[] {
  return (current ?? []).filter((c) => c.applicable && !same(c.code, code)).map((c) => c.code);
}

export type CodeStatus =
  /** on the cart and applicable: the discount shows in the totals and goes to checkout */
  | 'applied'
  /** kept on the phone, will be applied when the cart has items / when back online */
  | 'saved'
  /** Shopify does not know the code (or refused it) */
  | 'invalid'
  /** the code exists but does not apply to this cart (products, minimum, expired, once per customer...) */
  | 'inapplicable'
  /** a known minimum order (e.g. a spin or points code) is not reached yet */
  | 'min_order'
  /** could not reach Shopify */
  | 'offline';

export type CodeResult = { status: CodeStatus; code: string; /** SAR still missing for 'min_order' */ short?: number };

/**
 * Reads Shopify's answer for one code. `known` is the code list Shopify returned; `userErrors` the mutation errors.
 * Shopify keeps unknown and non-applicable codes in the list with applicable=false and does not say which, so a
 * known minimum (from the Rewards / spin prize) is used to give the more helpful message.
 */
export function explainCode(code: string, known: CartCode[] | undefined, userErrors: number, opts: { subtotal?: number; minOrderSar?: number } = {}): CodeResult {
  const hit = (known ?? []).find((c) => same(c.code, code));
  if (hit?.applicable) return { status: 'applied', code };
  const min = opts.minOrderSar ?? 0, sub = opts.subtotal ?? 0;
  if (min > 0 && sub < min) return { status: 'min_order', code, short: Math.round((min - sub) * 100) / 100 };
  if (userErrors > 0 || !hit) return { status: 'invalid', code };
  return { status: 'inapplicable', code };
}

/** Total discount Shopify allocated (cart level + line level), in SAR, rounded to halalas. */
export function discountTotal(cart: { discountAllocations?: Allocation[]; lines: { discountAllocations?: Allocation[] }[] } | null | undefined): number {
  if (!cart) return 0;
  const sum = (a?: Allocation[]) => (a ?? []).reduce((n, x) => n + (Number(x.discountedAmount.amount) || 0), 0);
  const v = sum(cart.discountAllocations) + cart.lines.reduce((n, l) => n + sum(l.discountAllocations), 0);
  return Math.round(v * 100) / 100;
}

/** Codes saved on the phone that are not on the cart yet (applied when possible). */
export function pendingNotOnCart(pending: string[], onCart: CartCode[] | undefined): string[] {
  return pending.filter((p) => !(onCart ?? []).some((c) => same(c.code, p)));
}

/** Checkout URL carrying codes Shopify has not confirmed yet (?discount=A,B is honoured by the hosted checkout). */
export function checkoutUrlWith(url: string, codes: string[]): string {
  if (!url || !codes.length) return url;
  return `${url}${url.includes('?') ? '&' : '?'}discount=${codes.map(encodeURIComponent).join(',')}`;
}
