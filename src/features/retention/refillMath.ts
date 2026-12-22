// Pure date maths for the lens refill reminder (no React Native imports, so it can be unit tested).
const LEAD_DAYS = 5;
const MIN_DAYS = 3;
const HOUR = 10;

export type LineLike = { attributes?: { key: string; value: string }[] | null };

/** Smallest valid `_supply_days` over the lines, or null when none carries one. */
export function supplyDays(lines: LineLike[]): number | null {
  let best: number | null = null;
  for (const l of lines) {
    const v = l.attributes?.find((a) => a.key === '_supply_days')?.value;
    const n = v ? Number.parseInt(v, 10) : NaN;
    if (Number.isFinite(n) && n > 0 && n <= 365) best = best === null ? n : Math.min(best, n);
  }
  return best;
}

/** Notification date: supply days minus 5, at 10:00 local; null when the pack is too short to bother. */
export function refillDate(days: number | null, now = new Date()): Date | null {
  if (days === null || days - LEAD_DAYS < MIN_DAYS) return null;
  const d = new Date(now.getTime());
  d.setDate(d.getDate() + days - LEAD_DAYS);
  d.setHours(HOUR, 0, 0, 0);
  return d.getTime() > now.getTime() ? d : null;
}

