// SKAdNetwork 4 / AdAttributionKit conversion value schema for Barakat Optical.
// Fine value (0-63) is only returned in postback 1 (days 0-2) at higher privacy tiers;
// postbacks 2 (days 3-7) and 3 (days 8-35) only carry a coarse value (low/medium/high).
// Fine value layout: bits 5..3 = revenue bucket (0-7), bits 2..0 = funnel flags.

export const REVENUE_BUCKETS_SAR = [0, 1, 250, 500, 750, 1000, 1500, 2500] as const; // lower bounds; bucket 0 = no purchase
export const FLAGS = { registered: 1, add_to_cart: 2, booked_or_reorder: 4 } as const;

export type Coarse = "low" | "medium" | "high";
export interface SkanState { revenueSar: number; registered: boolean; addToCart: boolean; bookedOrReorder: boolean }

export function revenueBucket(sar: number): number {
  if (!(sar > 0)) return 0;
  let b = 1;
  for (let i = 1; i < REVENUE_BUCKETS_SAR.length; i++) if (sar >= REVENUE_BUCKETS_SAR[i]) b = i;
  return b;
}

export function encodeFine(s: SkanState): number {
  const flags = (s.registered ? FLAGS.registered : 0) | (s.addToCart ? FLAGS.add_to_cart : 0) | (s.bookedOrReorder ? FLAGS.booked_or_reorder : 0);
  return (revenueBucket(s.revenueSar) << 3) | flags;
}

/** Coarse: high = any purchase; medium = cart, booking, reorder or registration; low = opened only. */
export function encodeCoarse(s: SkanState): Coarse {
  if (s.revenueSar > 0) return "high";
  if (s.addToCart || s.bookedOrReorder || s.registered) return "medium";
  return "low";
}

/** Lock window 1 early once a purchase of SAR 500+ happens (median optical package is above this), so the postback comes sooner. */
export function shouldLock(s: SkanState, windowNo: 1 | 2 | 3): boolean {
  return windowNo === 1 ? s.revenueSar >= 500 : false;
}

export function decodeFine(v: number) {
  if (!Number.isInteger(v) || v < 0 || v > 63) throw new Error("fine value out of range");
  const bucket = v >> 3;
  const lo = REVENUE_BUCKETS_SAR[bucket];
  const hi = bucket < REVENUE_BUCKETS_SAR.length - 1 ? REVENUE_BUCKETS_SAR[bucket + 1] - 1 : null;
  return {
    revenue_bucket: bucket, revenue_min_sar: bucket === 0 ? 0 : lo, revenue_max_sar: bucket === 0 ? 0 : hi,
    est_revenue_sar: bucket === 0 ? 0 : hi === null ? lo : Math.round((lo + hi) / 2),
    registered: !!(v & FLAGS.registered), add_to_cart: !!(v & FLAGS.add_to_cart), booked_or_reorder: !!(v & FLAGS.booked_or_reorder),
  };
}

/** Planning value for coarse-only postbacks (used in modelled ROAS; owner can tune in settings). */
export const COARSE_EST_SAR: Record<Coarse, number> = { low: 0, medium: 0, high: 500 };

/** Exported for the app SDK and for ad-network SKAN schema setup screens (Meta/Google/TikTok accept a mapping). */
export function schemaDoc() {
  return {
    version: 1,
    fine: Array.from({ length: 64 }, (_, v) => ({ value: v, ...decodeFine(v) })),
    coarse: { low: "app opened", medium: "registered / add to cart / eye-test booked / lens reorder", high: "purchase (any amount)" },
    lock: "window 1 locks when purchase >= SAR 500",
    windows: ["days 0-2 (fine+coarse)", "days 3-7 (coarse)", "days 8-35 (coarse)"],
  };
}
