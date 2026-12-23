// Branch stock + pickup branches (2.5.0). Pure: no React, no network (tested in data.test.ts).
// Same data and rules as the website (theme snippets bo-branch-stock, bo-pickup-branches, assets/bo-pickup.js):
//   metafield barakat.branch_stock (json) keyed by variant SKU: {"FR00030711":{"B101":2,"B120":1,"WH":1,"upd":"2026-12-22"}}
//   values are BANDS, never quantities (2 = available, 1 = limited). Keys = SL site codes; any other key = warehouse.
//   Data older than 10 days is not shown. The list is never a promise: the branch confirms on WhatsApp 800 124 8882.
import { BRANCH_STOCK_STALE_DAYS } from '../config';

/** [SL code, Arabic name, English name, city AR, city EN]: the 36 optical pickup branches, Riyadh first (bo-pickup-branches.liquid). */
export type PickupRow = [string, string, string, string, string];
export const PICKUP_BRANCHES: PickupRow[] = [
  ['B101', 'العليا المملكة', 'Olaya Kingdom', 'الرياض', 'Riyadh'], ['B102', 'الأفنيوز مول', 'Avenue Mall', 'الرياض', 'Riyadh'],
  ['B104', 'الصحافة', 'Sahafa', 'الرياض', 'Riyadh'], ['B105', 'شارع التخصصي', 'Takhassusi Street', 'الرياض', 'Riyadh'],
  ['B106', 'النخيل', 'Nakheel', 'الرياض', 'Riyadh'], ['B107', 'مربع العقيق', 'Ageeg Square', 'الرياض', 'Riyadh'],
  ['B108', 'الضباب', 'Dabab', 'الرياض', 'Riyadh'], ['B109', 'طريق أبي بكر الصديق', 'Abi Bakr As Siddiq', 'الرياض', 'Riyadh'],
  ['B110', 'إشبيلية', 'Ishbiliya', 'الرياض', 'Riyadh'], ['B112', 'العروبة', 'Urubah', 'الرياض', 'Riyadh'],
  ['B114', 'السليمانية', 'Sulimaniyah', 'الرياض', 'Riyadh'], ['B117', 'أم الحمام', 'Um Al Hamam', 'الرياض', 'Riyadh'],
  ['B120', 'غرناطة مول', 'Granada Mall', 'الرياض', 'Riyadh'], ['B123', 'الروضة', 'Rowdha', 'الرياض', 'Riyadh'],
  ['B124', 'النسيم', 'Nassim', 'الرياض', 'Riyadh'], ['B131', 'شارع الستين', 'Sitteen', 'الرياض', 'Riyadh'],
  ['B133', 'البطحاء 1 (العود)', 'Batha 1 (Al Oud)', 'الرياض', 'Riyadh'], ['B134', 'البطحاء 2', 'Batha 2', 'الرياض', 'Riyadh'],
  ['B137', 'العزيزية', 'Aziziyah', 'الرياض', 'Riyadh'], ['B141', 'السويدي', 'Suwaidi', 'الرياض', 'Riyadh'],
  ['B143', 'البديعة 2', 'Badiya 2', 'الرياض', 'Riyadh'], ['B146', 'البديعة 3', 'Badiya 3', 'الرياض', 'Riyadh'],
  ['B151', 'الشفا', 'Shifa', 'الرياض', 'Riyadh'], ['B164', 'أنس بن مالك (الملقا)', 'Anas Ibn Malik (Malqa)', 'الرياض', 'Riyadh'],
  ['B201', 'جدة - المكرونة', 'Makarunah', 'جدة', 'Jeddah'], ['B203', 'جدة - التحلية', 'Tahlia', 'جدة', 'Jeddah'],
  ['B206', 'جدة - رد سي مول', 'Red Sea Mall', 'جدة', 'Jeddah'], ['B251', 'مكة المكرمة', 'Makkah', 'مكة المكرمة', 'Makkah'],
  ['B262', 'الطائف', 'Taif', 'الطائف', 'Taif'], ['B301', 'الخبر', 'Khobar', 'الخبر', 'Khobar'],
  ['B351', 'الجبيل', 'Jubail', 'الجبيل', 'Jubail'], ['B391', 'الهفوف', 'Al Hofuf', 'الهفوف', 'Al Hofuf'],
  ['B199', 'القصيم - بريدة', 'Buraydah', 'القصيم', 'Al Qassim'], ['B701', 'خميس مشيط 1', 'Khamis Mushait 1', 'خميس مشيط', 'Khamis Mushait'],
  ['B704', 'خميس مشيط - ريدان', 'Riydan', 'خميس مشيط', 'Khamis Mushait'], ['B705', 'خميس مشيط - النهدي', 'Al Nahdi', 'خميس مشيط', 'Khamis Mushait'],
];
const BY_CODE = new Map(PICKUP_BRANCHES.map((r) => [r[0], r]));
export const pickupRow = (code: string) => BY_CODE.get(code);
export const rowName = (r: PickupRow, lang: 'ar' | 'en') => (lang === 'ar' ? r[1] : r[2]);
export const rowCity = (r: PickupRow, lang: 'ar' | 'en') => (lang === 'ar' ? r[3] : r[4]);
/** Cities in list order (Riyadh first). */
export const pickupCities = (): string[] => [...new Set(PICKUP_BRANCHES.map((r) => r[4]))];

/** One SKU's bands: { B101: 2, B120: 1, upd: '2026-12-22' }. */
export type StockMap = Record<string, number | string>;
export type Band = 1 | 2;

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const parse = (v: unknown): unknown => { if (typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return null; } };

/** "2026-12-16" -> age in days at `now` (NaN when missing or malformed). */
export function ageDays(upd: unknown, now = Date.now()): number {
  if (typeof upd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(upd)) return NaN;
  const t = Date.parse(`${upd}T00:00:00+03:00`);
  return Number.isFinite(t) ? (now - t) / 864e5 : NaN;
}
/** Same rule as bo-pickup.js: a map with no date counts as fresh; a dated one only within the stale window. */
export const isFresh = (m: StockMap | null | undefined, now = Date.now()) => {
  if (!m) return false;
  if (m.upd == null) return true;
  const a = ageDays(m.upd, now);
  return Number.isFinite(a) && a <= BRANCH_STOCK_STALE_DAYS;
};

/**
 * Stock map of one variant: its own variant metafield first, else the product metafield's entry for its SKU
 * (exactly the theme's lookup). Values are coerced to bands; anything else is dropped.
 */
export function variantStock(productMeta: unknown, variant: { sku?: string | null; meta?: unknown }): StockMap | null {
  const own = parse(variant.meta);
  const pm = parse(productMeta);
  const raw = isObj(own) ? own : isObj(pm) && variant.sku && isObj(pm[variant.sku]) ? (pm[variant.sku] as Record<string, unknown>) : null;
  if (!raw) return null;
  const out: StockMap = {};
  for (const [k, v] of Object.entries(raw)) {
    if (k === 'upd') { if (typeof v === 'string') out.upd = v; continue; }
    const n = Number(v);
    if (n >= 1) out[k] = n >= 2 ? 2 : 1;
  }
  return out;
}

export type BranchAvail = { code: string; row: PickupRow; band: Band };
/** Branches (pickup list only, warehouse dropped) where the map has stock, in list order. Empty when stale. */
export function branchesWith(m: StockMap | null | undefined, now = Date.now()): BranchAvail[] {
  if (!m || !isFresh(m, now)) return [];
  const out: BranchAvail[] = [];
  for (const r of PICKUP_BRANCHES) {
    const b = Number(m[r[0]]);
    if (b >= 1) out.push({ code: r[0], row: r, band: b >= 2 ? 2 : 1 });
  }
  return out;
}
/** Every item of the cart in stock at that branch (bo-pickup.js avail()). `has` = any usable data at all. */
export function cartAvail(maps: (StockMap | null)[], now = Date.now()): { has: boolean; ok: Set<string> } {
  const L = maps.filter((m): m is StockMap => !!m && isFresh(m, now));
  const ok = new Set<string>();
  if (!L.length) return { has: false, ok };
  for (const r of PICKUP_BRANCHES) if (L.every((m) => Number(m[r[0]]) >= 1)) ok.add(r[0]);
  return { has: true, ok };
}
/** City chips: [cityEN, count] for the branches given, in list order. */
export function cityCounts(list: BranchAvail[]): [string, number][] {
  const m = new Map<string, number>();
  for (const b of list) m.set(b.row[4], (m.get(b.row[4]) ?? 0) + 1);
  return [...m.entries()];
}
/** "16 ديسمبر" / "16 Dec" from the feed date ('' when missing). */
export function updLabel(upd: unknown, lang: 'ar' | 'en'): string {
  if (typeof upd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(upd)) return '';
  const [, mo, d] = upd.split('-').map(Number);
  const ar = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const en = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${(lang === 'ar' ? ar : en)[mo - 1] ?? ''}`.trim();
}

// ---- pickup cart attributes (identical to the website) ----
export const METHOD_DELIVERY = 'Delivery - توصيل';
export const METHOD_PICKUP = 'Pickup in branch - استلام من الفرع';
export const SERVICE_PICKUP = 'Pickup only - استلام فقط';
export const SERVICE_EYE_TEST = 'Eye test then pickup - فحص نظر ثم الاستلام';
/** "B101 | العليا المملكة | Olaya Kingdom | Riyadh" (bo-pickup.js value()). '' for an unknown code. */
export const pickupValue = (code: string) => { const r = BY_CODE.get(code); return r ? `${r[0]} | ${r[1]} | ${r[2]} | ${r[4]}` : ''; };
export type Fulfilment = { method: 'delivery' | 'pickup'; branch?: string; service?: 'pickup' | 'eye-test' };
/** Cart attributes for the choice: same keys and values the website writes (order emails read "Pickup branch"). */
export function pickupAttributes(f: Fulfilment): { key: string; value: string }[] {
  const p = f.method === 'pickup' && !!f.branch && !!BY_CODE.get(f.branch);
  const v = p ? pickupValue(f.branch!) : '';
  return [
    { key: 'Delivery method', value: p ? METHOD_PICKUP : METHOD_DELIVERY },
    { key: 'pickup_branch', value: v },
    { key: 'Pickup branch', value: v },
    { key: 'Branch service', value: p ? (f.service === 'eye-test' ? SERVICE_EYE_TEST : SERVICE_PICKUP) : '' },
  ];
}
/** Reads the choice back from cart attributes (the website's or ours). */
export function fulfilmentOf(attrs: { key: string; value: string }[] | undefined): Fulfilment {
  const get = (k: string) => attrs?.find((a) => a.key === k)?.value ?? '';
  if (!/Pickup/.test(get('Delivery method'))) return { method: 'delivery' };
  const code = (get('pickup_branch') || get('Pickup branch')).split(' ')[0];
  return { method: 'pickup', branch: BY_CODE.has(code) ? code : undefined, service: /Eye test/.test(get('Branch service')) ? 'eye-test' : 'pickup' };
}

// ---- WhatsApp messages (number is always CONTACT.whatsapp = 800 124 8882) ----
export function reserveTryText(i: { lang: 'ar' | 'en'; title: string; variant?: string | null; sku?: string | null; branch?: PickupRow | null; url?: string }): string {
  const ar = i.lang === 'ar';
  const name = i.variant && !/^default title$/i.test(i.variant) ? `${i.title} (${i.variant})` : i.title;
  return [
    i.branch ? (ar ? `أبغى أحجزها للتجربة في فرع ${i.branch[1]} (${i.branch[3]})` : `I would like to reserve this to try at ${i.branch[2]} (${i.branch[4]})`)
      : (ar ? 'أبغى أحجزها للتجربة في أقرب فرع' : 'I would like to reserve this to try at the nearest branch'),
    name,
    i.sku ? `SKU: ${i.sku}` : '',
    i.url ?? '',
    ar ? 'أرجو تأكيد التوفر قبل زيارتي' : 'Please confirm availability before my visit',
  ].filter(Boolean).join('\n');
}
export function confirmStockText(i: { lang: 'ar' | 'en'; title: string; variant?: string | null; url?: string }): string {
  const ar = i.lang === 'ar';
  const name = i.variant && !/^default title$/i.test(i.variant) ? `${i.title} (${i.variant})` : i.title;
  return [ar ? 'أبغى أتأكد من توفر هذا المنتج في الفروع' : 'I would like to check if this is available in a branch', name, i.url ?? ''].filter(Boolean).join('\n');
}

// ---- "Try it in branch" feed: shop metafield barakat.try_in_branch ----
export type TryItem = { b: string; m: string; t: 'optical' | 'sun'; ft: string; sz: string; cl: string[]; ref?: string; a: string[]; l: string[] };
export type TryFeed = { upd: string; items: TryItem[] };
/** Validates the feed; null when missing, malformed or older than the stale window. */
export function parseTryFeed(raw: unknown, now = Date.now()): TryFeed | null {
  const j = parse(raw);
  if (!isObj(j) || !Array.isArray(j.items)) return null;
  const a = ageDays(j.upd, now);
  if (!Number.isFinite(a) || a > BRANCH_STOCK_STALE_DAYS) return null;
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  const items: TryItem[] = [];
  for (const x of j.items) {
    if (!isObj(x) || typeof x.b !== 'string' || typeof x.m !== 'string') continue;
    items.push({ b: x.b, m: x.m, t: x.t === 'sun' ? 'sun' : 'optical', ft: typeof x.ft === 'string' ? x.ft : '', sz: typeof x.sz === 'string' ? x.sz : '',
      cl: strs(x.cl), ref: typeof x.ref === 'string' ? x.ref : undefined, a: strs(x.a).filter((c) => BY_CODE.has(c)), l: strs(x.l).filter((c) => BY_CODE.has(c)) });
  }
  return { upd: j.upd as string, items };
}
/** "MO921 108-Y22" -> "MO921 108" (bo-try-card). */
export const modelName = (m: string) => m.split('-Y')[0].split(' Y2')[0].trim();
/** "54-18-140" -> "54▫18 · 140". */
export const sizeLabel = (sz: string) => { const p = sz.split(/[-x×]/).map((x) => x.trim()).filter(Boolean); return p.length === 3 ? `${p[0]}▫${p[1]} · ${p[2]}` : sz; };
export const frameShape = (ft: string): 'full' | 'half' | 'rimless' => (/half/i.test(ft) ? 'half' : /rimless/i.test(ft) ? 'rimless' : 'full');
/** SL colour codes -> swatch colours (unknown codes are skipped). */
export const SWATCH: Record<string, string> = { BK: '#111111', GD: '#C9A54A', SL: '#C9CDD2', GR: '#7D8288', GY: '#7D8288', BR: '#6B4A2B', TO: '#7A4B22', HV: '#7A4B22', BL: '#2D4A8A', NV: '#22325C', RD: '#B3121A', WH: '#F2F2F2', PK: '#E7A3B5', GN: '#3E6B48', PU: '#6A4C93', CR: '#E8E1D0', MT: '#9A9A9A', GM: '#555B61' };
export const tryText = (i: { lang: 'ar' | 'en'; item: TryItem }) => {
  const ar = i.lang === 'ar';
  return [ar ? 'أبغى أحجز هذا الموديل وأجرّبه في الفرع' : 'I would like to reserve this model and try it at a branch',
    `${i.item.b} ${modelName(i.item.m)}`, i.item.ref ? `Ref: ${i.item.ref}` : '', ar ? 'أرجو تأكيد التوفر قبل زيارتي' : 'Please confirm availability before my visit'].filter(Boolean).join('\n');
};
export const notifyPhotosText = (i: { lang: 'ar' | 'en'; item: TryItem }) =>
  [i.lang === 'ar' ? 'أبلغوني عند توفر صور هذا الموديل في الموقع' : 'Please tell me when photos of this model are on the website', `${i.item.b} ${modelName(i.item.m)}`].join('\n');

const norm = (s: string) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');

/** Pure for tests: branches to list for a city / search, in-stock first. */
export function pickupList(city: string | null, q: string, ok: Set<string>, order?: string[]): PickupRow[] {
  const base = order ? order.map((c) => PICKUP_BRANCHES.find((r) => r[0] === c)!).filter(Boolean) : PICKUP_BRANCHES;
  const n = norm(q.trim());
  const list = base.filter((r) => (!city || r[4] === city) && (!n || norm(`${r[1]} ${r[2]} ${r[3]} ${r[4]}`).includes(n)));
  return [...list.filter((r) => ok.has(r[0])), ...list.filter((r) => !ok.has(r[0]))];
}

