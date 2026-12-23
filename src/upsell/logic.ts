// Up-sell / cross-sell rules (2.5.0), the same as the website's bo-upsell.js (pure, tested in logic.test.ts).
// Lens ladder skips GAMERS (gaming lens, not a general upgrade). No case is offered (none is sold online).

/** Lens add-on handle -> the upgrade offered. UV PROTECT -> BLUE CUT, BLUE CUT -> NIGHT DRIVE. GAMERS / NIGHT DRIVE: none. */
export const LADDER: Record<string, string> = {
  'lens-addon-uv': 'lens-addon-blue-cut',
  'lens-addon-blue-cut': 'lens-addon-night-driving',
};
export const nextLens = (handle: string | null | undefined): string | null => (handle && LADDER[handle]) || null;

/** Price difference rounded to halalas, and the 4-payment split (tabby / Tamara), or null when not an upgrade. */
export function upgradeDiff(from: number, to: number): { diff: number; quarter: number } | null {
  const d = Math.round((to - from) * 100) / 100;
  if (!Number.isFinite(d) || d <= 0) return null;
  return { diff: d, quarter: Math.round((d / 4) * 100) / 100 };
}

const RX = {
  spray: /spray|clean|بخاخ|منظف|تنظيف/i,
  chain: /chain|cord|strap|سلسلة|حبل/i,
  solution: /solution|saline|multi-?purpose|محلول/i,
  case: /\bcase\b|علبة|حافظة|جراب/i,
};
export type AddonKind = 'spray' | 'chain' | 'solution';
type P = { handle: string; title: string; productType: string; tags: string[]; availableForSale: boolean };
const hay = (p: P) => `${p.title} ${p.productType} ${p.tags.join(' ')}`;

/** Tick-box add-ons for a product page: frames get a cleaner spray + a chain, contact lenses a lens solution. Never a case. */
export function pickAddons<T extends P>(kind: 'frame' | 'contact' | 'other', pool: T[], exclude: string[] = [], max = 2): { kind: AddonKind; product: T }[] {
  if (kind === 'other') return [];
  const wanted: AddonKind[] = kind === 'frame' ? ['spray', 'chain'] : ['solution'];
  const out: { kind: AddonKind; product: T }[] = [];
  const seen = new Set(exclude);
  for (const k of wanted) {
    const p = pool.find((x) => x.availableForSale && !seen.has(x.handle) && RX[k].test(hay(x)) && !RX.case.test(hay(x)));
    if (p) { seen.add(p.handle); out.push({ kind: k, product: p }); }
    if (out.length >= max) break;
  }
  return out;
}

/** Frame type for "pairs well with": eyeglasses pages show sunglasses and the reverse. */
export const frameType = (p: { productType: string; tags: string[] }): 'eye' | 'sun' | null => {
  const s = `${p.productType} ${p.tags.join(' ')}`;
  if (/sunglass|شمسي/i.test(s)) return 'sun';
  if (/eyeglass|optical frame|طبي/i.test(s)) return 'eye';
  return null;
};
export const isSelfie = (p: { vendor: string; tags: string[] }) => /^selfie$/i.test(p.vendor.trim()) || p.tags.some((t) => /^selfie$/i.test(t));
const isBest = (p: { tags: string[] }) => p.tags.some((t) => /^best seller$/i.test(t));

/**
 * Selfie-first score (website fallback): 0.40 Selfie + 0.25 best seller + 0.20 price >= 700 + 0.15 newness (falls to 0 over 90 days).
 * Selfie always on top. `createdAt` may be missing (then newness = 0).
 */
export function pairScore(p: { vendor: string; tags: string[]; price: number; createdAt?: string }, now = Date.now()): number {
  const age = p.createdAt ? (now - Date.parse(p.createdAt)) / 864e5 : Infinity;
  const fresh = Number.isFinite(age) && age >= 0 ? Math.max(0, 1 - age / 90) : 0;
  return (isSelfie(p) ? 0.4 : 0) + (isBest(p) ? 0.25 : 0) + (p.price >= 700 ? 0.2 : 0) + 0.15 * fresh;
}
/** Keeps the other frame type, drops the product itself and sold-out items, then ranks Selfie first. */
export function rankPairs<T extends { handle: string; vendor: string; productType: string; tags: string[]; availableForSale: boolean; price: number; createdAt?: string }>(
  me: { handle: string; productType: string; tags: string[] }, list: T[], max = 8, now = Date.now()): T[] {
  const mine = frameType(me);
  const want = mine === 'eye' ? 'sun' : mine === 'sun' ? 'eye' : null;
  const seen = new Set<string>([me.handle]);
  const ok = list.filter((x) => { if (seen.has(x.handle) || !x.availableForSale || (want && frameType(x) !== want)) return false; seen.add(x.handle); return true; });
  return ok.map((x, i) => ({ x, i, s: pairScore(x, now) })).sort((a, b) => b.s - a.s || a.i - b.i).slice(0, max).map((r) => r.x);
}

/** Hidden line property recorded on every item added from a slot (shows on the order in admin), like the website. */
export const upsellTag = (slot: 'addon' | 'pairs' | 'post-add' | 'cart-lens' | 'pdp-lens', source: string) => ({ key: '_bo_upsell', value: `${slot}|${source}` });

/** Post-add sheet: once per product per app session. */
const shownPostAdd = new Set<string>();
export const postAddOnce = (handle: string) => { if (shownPostAdd.has(handle)) return false; shownPostAdd.add(handle); return true; };
