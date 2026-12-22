// Contact-lens power picker maths (pure, tested in logic.test.ts).
export type Opt = { name: string; values: string[] };
export type V = { id: string; title: string; availableForSale: boolean; price: { amount: string }; selectedOptions: { name: string; value: string }[] };
export type Line = { variantId: string; quantity: number; attributes?: { key: string; value: string }[] };

/** More values than this and the chip wall is replaced by the picker. */
export const PICKER_OVER = 12;
const POWER_NAME = /power|diopter|dioptre|sph|sphere|strength|قوة|درجة/i;
const NUMERIC = /^[+\-−]?\d+(\.\d+)?$/;

export const powerNum = (v: string): number => Number(v.replace('−', '-').replace('+', '').trim());

/** The power option when it has more than 12 values; null for any other product. */
export function powerOption(options: Opt[]): Opt | null {
  for (const o of options) {
    if (o.values.length <= PICKER_OVER) continue;
    const numeric = o.values.filter((v) => NUMERIC.test(v.trim())).length >= o.values.length * 0.8;
    if (POWER_NAME.test(o.name) || numeric) return o;
  }
  return null;
}

/** Values low to high (-10.00 ... +6.00), non numeric ones last in their original order. */
export const sortedPowers = (values: string[]): string[] =>
  [...values].sort((a, b) => {
    const x = NUMERIC.test(a.trim()), y = NUMERIC.test(b.trim());
    return x && y ? powerNum(a) - powerNum(b) : x === y ? 0 : x ? -1 : 1;
  });

/** Variant for one power value, keeping the other selected options (base curve, colour...). Prefers one in stock. */
export function variantFor(variants: V[], powerName: string, value: string, sel: Record<string, string>): V | undefined {
  const m = variants.filter((v) => v.selectedOptions.some((o) => o.name === powerName && o.value === value)
    && v.selectedOptions.every((o) => o.name === powerName || sel[o.name] === undefined || sel[o.name] === o.value));
  return m.find((v) => v.availableForSale) ?? m[0];
}

/** Value -> in stock, given the other selected options. */
export function powerStock(variants: V[], powerName: string, sel: Record<string, string>): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const v of variants) {
    const p = v.selectedOptions.find((o) => o.name === powerName)?.value;
    if (p == null || !v.selectedOptions.every((o) => o.name === powerName || sel[o.name] === undefined || sel[o.name] === o.value)) continue;
    out[p] = out[p] || v.availableForSale;
  }
  return out;
}

/** Days of supply for the refill reminder: monthly 30, daily = pack size when the title carries it. */
export function supplyDays(title: string, productType = ''): number | undefined {
  const t = `${title} ${productType}`;
  if (/monthly|شهري/i.test(t)) return 30;
  if (/daily|dailies|يومي/i.test(t)) {
    const m = t.match(/(\d{2,3})\s*(?:pack|pcs|pieces|lenses|lens|عدسة|عدسات|حبة)/i) ?? t.match(/(?:pack of|pack)\s*(\d{2,3})/i);
    const n = m ? Number(m[1]) : NaN;
    return Number.isFinite(n) && n > 0 ? n : undefined;
  }
  return undefined;
}

export type Pick = { variantId: string; power: string; price: number };
export type Config = { right: Pick | null; left: Pick | null; boxesR: number; boxesL: number };

/** Same variant for both eyes: one line with quantity 2. Different powers: one line each. */
export function buildLines(c: Config, supply?: number): Line[] {
  const base = (eye?: 'Right' | 'Left') => {
    const a: { key: string; value: string }[] = [];
    if (eye) a.push({ key: 'Eye', value: eye });
    if (supply) a.push({ key: '_supply_days', value: String(supply) });
    return a.length ? a : undefined;
  };
  const { right, left } = c;
  if (right && left && right.variantId === left.variantId) return [{ variantId: right.variantId, quantity: c.boxesR + c.boxesL, attributes: base() }];
  const out: Line[] = [];
  if (right) out.push({ variantId: right.variantId, quantity: c.boxesR, attributes: base('Right') });
  if (left) out.push({ variantId: left.variantId, quantity: c.boxesL, attributes: base('Left') });
  return out;
}

export const linesQty = (lines: Line[]) => lines.reduce((n, l) => n + l.quantity, 0);
