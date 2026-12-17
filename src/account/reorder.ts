// Contact-lens reorder reminder: pure date logic (no native imports) so it is unit-testable.
export type ReorderPlan = { id: string; days: number; ar: string; en: string };
/** Typical wear cycles: the reminder fires 5 days before the supply runs out. */
export const REORDER_PLANS: ReorderPlan[] = [
  { id: 'daily30', days: 30, ar: 'يومية - عبوة ٣٠', en: 'Daily - box of 30' },
  { id: 'monthly', days: 30, ar: 'شهرية', en: 'Monthly' },
  { id: 'quarterly', days: 90, ar: 'ربع سنوية (٣ أشهر)', en: 'Quarterly (3 months)' },
  { id: 'yearly', days: 365, ar: 'سنوية', en: 'Yearly' },
];
export const REORDER_LEAD_DAYS = 5;
export const REORDER_HOUR = 10;

/** When to remind: (supplyDays - lead) days from `now`, at 10:00 local; never earlier than tomorrow 10:00. */
export function reorderFireDate(supplyDays: number, now = new Date()): Date {
  const d = new Date(now);
  d.setDate(d.getDate() + Math.max(1, Math.round(supplyDays) - REORDER_LEAD_DAYS));
  d.setHours(REORDER_HOUR, 0, 0, 0);
  return d;
}
