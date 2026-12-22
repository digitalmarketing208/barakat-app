// F2 wishlist watch. No server: a snapshot per saved handle is kept on the device and compared with fresh
// card data when the app opens (at most once per 6 hours) and whenever the wishlist opens.
// Storage key (per store): storeKey('watch') = JSON { [handle]: Snap }.
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as N from 'expo-notifications';
import { storeKey } from '../../config';
import { fetchCards } from '../../product/api';
import type { Product } from '../../shopify';
import { wText } from './strings';

export type Snap = {
  /** Price when the item was saved (rolls up if the live price rises, so a drop is always measured from the highest recent price). */
  price: number;
  available: boolean;
  at: number;
  /** Set by "notify me": a local notification is scheduled once when it is available again. */
  watch?: boolean;
  notified?: boolean;
  /** Last live values seen by a check. */
  live?: { price: number; available: boolean };
};
export type Status = { drop: number; back: boolean };
type Db = { snaps: Record<string, Snap>; last: number };

const SIX_HOURS = 6 * 3600 * 1000;
const key = () => storeKey('watch');
const lastKey = () => storeKey('watch.last');
const mem: Db = { snaps: {}, last: 0 };
let ready: Promise<void> | null = null;
let readKey = '';
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

const priceOf = (p: Product) => Number(p.priceRange.minVariantPrice.amount) || 0;

function hydrate(): Promise<void> {
  const k = key();
  if (ready && readKey === k) return ready;
  readKey = k;
  ready = AsyncStorage.multiGet([k, lastKey()]).then(([a, b]) => {
    try { const j = a[1] ? JSON.parse(a[1]) : {}; mem.snaps = j && typeof j === 'object' ? j : {}; } catch { mem.snaps = {}; }
    mem.last = Number(b[1]) || 0;
    emit();
  }).catch(() => {});
  return ready;
}
const persist = () => { AsyncStorage.setItem(key(), JSON.stringify(mem.snaps)).catch(() => {}); emit(); };

/** Pure comparison used by the screens and the unit test: what the badge for one saved item shows. */
export function statusOf(s: Snap | undefined): Status {
  if (!s?.live) return { drop: 0, back: false };
  const drop = Math.round((s.price - s.live.price) * 100) / 100;
  return { drop: drop > 0 ? drop : 0, back: !s.available && s.live.available };
}

/** Applies fresh cards to the snapshots (pure on its input; returns the handles that should notify). */
export function applyCards(snaps: Record<string, Snap>, cards: Product[], saved: string[], now: number): { snaps: Record<string, Snap>; notify: Product[] } {
  const out: Record<string, Snap> = {};
  const notify: Product[] = [];
  for (const h of saved) {
    const p = cards.find((c) => c.handle === h);
    const old = snaps[h];
    if (!p) { if (old) out[h] = old; continue; }
    const price = priceOf(p);
    const live = { price, available: p.availableForSale };
    const s: Snap = old ? { ...old, live } : { price, available: p.availableForSale, at: now, live };
    if (old && price > s.price) s.price = price; // a rise moves the baseline up, never a "drop"
    if (s.watch && !s.notified && !s.available && live.available) { s.notified = true; notify.push(p); }
    out[h] = s;
  }
  return { snaps: out, notify };
}

async function notifyBack(list: Product[], lang: 'ar' | 'en') {
  if (Platform.OS === 'web' || !list.length) return;
  try {
    const perm = await N.getPermissionsAsync();
    if (!perm.granted) return; // denied: in-app badges only, no error
    for (const p of list) {
      await N.scheduleNotificationAsync({
        content: { title: wText(lang, 'notifTitle'), body: wText(lang, 'notifBody', { t: p.title }), data: { url: `barakat://products/${p.handle}` } },
        trigger: null,
      });
    }
  } catch { /* notifications are best effort */ }
}

/** Checks the saved handles against live data. `force` skips the 6 hour throttle (wishlist open). Resolves when snapshots are updated. */
export async function checkWatch(saved: string[], lang: 'ar' | 'en', force = false): Promise<void> {
  await hydrate();
  // Removing from the wishlist deletes the snapshot.
  const keep = new Set(saved);
  let changed = false;
  for (const h of Object.keys(mem.snaps)) if (!keep.has(h)) { delete mem.snaps[h]; changed = true; }
  if (changed) persist();
  const now = Date.now();
  const missing = saved.some((h) => !mem.snaps[h]?.live);
  if (!saved.length || (!force && !missing && now - mem.last < SIX_HOURS)) return;
  try {
    const cards = await fetchCards(saved.slice(0, 60), lang === 'ar' ? 'AR' : 'EN');
    const r = applyCards(mem.snaps, cards, saved, now);
    mem.snaps = r.snaps; mem.last = now;
    AsyncStorage.setItem(lastKey(), String(now)).catch(() => {});
    persist();
    await notifyBack(r.notify, lang);
  } catch { /* offline: keep what we have */ }
}

/** Saves a "tell me when it is back" snapshot for a sold-out product. */
export async function watchProduct(p: Product, on = true): Promise<void> {
  await hydrate();
  if (!on) { if (mem.snaps[p.handle]) { mem.snaps[p.handle] = { ...mem.snaps[p.handle], watch: false }; persist(); } return; }
  mem.snaps[p.handle] = { price: priceOf(p), available: p.availableForSale, at: Date.now(), watch: true, notified: false, live: { price: priceOf(p), available: p.availableForSale } };
  persist();
}

export const isWatching = (h: string) => !!mem.snaps[h]?.watch;

/** Badges for the saved handles; runs a check on mount (forced on the wishlist, throttled elsewhere). */
export function useWatch(saved: string[], lang: 'ar' | 'en', force = false) {
  const [, tick] = useState(0);
  const id = saved.join(',');
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    subs.add(f); hydrate().then(f);
    return () => { subs.delete(f); };
  }, []);
  useEffect(() => { checkWatch(saved, lang, force); }, [id, lang, force]); // eslint-disable-line react-hooks/exhaustive-deps
  const status = useCallback((h: string): Status => statusOf(mem.snaps[h]), []);
  return { status, snaps: mem.snaps };
}
