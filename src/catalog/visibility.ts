/**
 * Catalogue visibility (WP-B). Lens add-on and other internal SKUs must never reach a customer-facing list.
 *
 * Exports:
 *  - INTERNAL_TYPES: string[]                      lower-case internal productType values
 *  - isInternalProduct(p): boolean                 true for lens add-ons / internal SKUs
 *  - visible<T>(list: T[]): T[]                    list without internal products
 *  - HIDE_QUERY: string                            Storefront search clause excluding the add-on type
 *  - withHideQuery(query?: string): string         query AND HIDE_QUERY (HIDE_QUERY alone when empty)
 *
 * Not applied to fetchProduct(handle): the lens picker and the cart need the add-on products themselves.
 * Pure module: no imports, safe in plain-Node tests.
 */
export const INTERNAL_TYPES = ['add lens options', 'lens add-on', 'lens addon', 'lens option', 'lens options'];

export const isInternalProduct = (p: { handle?: string; productType?: string; tags?: string[]; title?: string }): boolean =>
  /^lens-addon-/.test(p.handle ?? '') ||
  INTERNAL_TYPES.includes((p.productType ?? '').trim().toLowerCase()) ||
  (p.tags ?? []).some((t) => /^(app-hidden|internal|lens-addon)$/i.test(t));

export const visible = <T extends Parameters<typeof isInternalProduct>[0]>(list: T[]): T[] => list.filter((p) => !isInternalProduct(p));

/** Appended to Storefront search queries so pages are not short. */
export const HIDE_QUERY = 'NOT product_type:"ADD LENS OPTIONS"';

export const withHideQuery = (query?: string): string => {
  const q = (query ?? '').trim();
  return q ? `(${q}) AND ${HIDE_QUERY}` : HIDE_QUERY;
};
