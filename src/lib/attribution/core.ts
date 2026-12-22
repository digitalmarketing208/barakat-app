// Pure logic shared by the SDK (no React Native imports, unit-tested from the repo root).
import { encodeCoarse, encodeFine, shouldLock, type SkanState } from "./skan";

export type SdkEvent = { event_id: string; install_id: string; name: string; revenue_sar?: number; order_ref?: string; props?: Record<string, unknown>; at: string };

export function skanWindow(firstOpenIso: string, nowMs = Date.now()): 1 | 2 | 3 | null {
  const d = (nowMs - Date.parse(firstOpenIso)) / 86400e3;
  if (d < 0) return 1;
  if (d < 3) return 1;
  if (d < 8) return 2;
  if (d < 36) return 3;
  return null;
}

/** Fold an event into the SKAN state and return the update the native module should send (or null if nothing changed). */
export function skanUpdate(prev: SkanState, ev: { name: string; revenue_sar?: number }, windowNo: 1 | 2 | 3 | null) {
  if (!windowNo) return { state: prev, update: null };
  const s: SkanState = { ...prev };
  if (ev.name === "registration" || ev.name === "login" || ev.name === "rewards_join") s.registered = true;
  if (ev.name === "add_to_cart" || ev.name === "begin_checkout") s.addToCart = true;
  if (ev.name === "eye_test_booked" || ev.name === "lens_reorder") s.bookedOrReorder = true;
  if ((ev.name === "purchase" || ev.name === "plan_purchase" || ev.name === "lens_reorder") && ev.revenue_sar) s.revenueSar += ev.revenue_sar;
  const fine = encodeFine(s), coarse = encodeCoarse(s);
  if (fine === encodeFine(prev) && coarse === encodeCoarse(prev)) return { state: s, update: null };
  return { state: s, update: { fine, coarse, lock: shouldLock(s, windowNo) } };
}

/** Bounded offline queue: keep newest 500, drop events older than 30 days. */
export function trimQueue(q: SdkEvent[], nowMs = Date.now()): SdkEvent[] {
  return q.filter((e) => nowMs - Date.parse(e.at) < 30 * 86400e3).slice(-500);
}

export function routeFromUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol === "barakat:") return "/" + (u.host + u.pathname).replace(/^\/+/, "");
    return null;
  } catch { return null; }
}
