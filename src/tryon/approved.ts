// The list that decides which frames can be tried on, same format as on the website but a file of the app's own (tryon-app-index.json):
// { "v": 1, "f": { "<handle>": [variant ids] } }. Only a frame AND colour named here gets a try-on button.
// No list, a broken list or a frame that is not in it = no button.
export type Approved = { v: number; f: Record<string, (number | string)[]> };

export function usableApproved(x: unknown): x is Approved & Record<string, unknown> {
  const f = (x as Approved | null)?.f;
  return !!x && typeof x === 'object' && !!f && typeof f === 'object' && !Array.isArray(f);
}

/** "gid://shopify/ProductVariant/123" or 123 -> "123". */
export const variantNo = (id: string | number | null | undefined): string => String(id ?? '').replace(/^.*\//, '').replace(/\?.*$/, '');

/** Listed colours per handle. Empty lists are left out. */
export function approvedMap(x: unknown): Map<string, string[]> {
  const out = new Map<string, string[]>();
  if (!usableApproved(x)) return out;
  for (const [h, ids] of Object.entries(x.f)) {
    const list = Array.isArray(ids) ? ids.map(variantNo).filter((s) => /^\d+$/.test(s)) : [];
    if (list.length) out.set(h, list);
  }
  return out;
}
