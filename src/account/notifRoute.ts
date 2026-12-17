// Maps a tapped notification's `data` to a screen. Pure so it is unit-testable.
export type NotifTarget = { name: 'Booking' } | { name: 'Product'; params: { handle: string } } | null;
export function notifTarget(data: unknown): NotifTarget {
  if (!data || typeof data !== 'object') return null;
  const d = data as { screen?: unknown; handle?: unknown };
  if (d.screen === 'Booking') return { name: 'Booking' };
  if (d.screen === 'Product' && typeof d.handle === 'string' && /^[a-z0-9][a-z0-9-]*$/i.test(d.handle)) return { name: 'Product', params: { handle: d.handle } };
  return null;
}
