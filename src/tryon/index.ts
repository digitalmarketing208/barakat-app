// Which products can be tried on: named in the approved list (approved.ts, the website uses the same file) AND with a
// prepared asset in the manifest (store.ts). Cards and the product page ask `hasTryOn(handle, variant)` synchronously and
// re-render when a newer list arrives. No approved list = nothing can be tried on.
import { useEffect, useState } from 'react';
import { TRYON_ASSETS_URL, TRYON_V2 } from '../config';
import { approvedMap, variantNo } from './approved';
import { approvedStore, manifestStore, resetManifestStores } from './store';

let handles: Set<string> | null = null;
let order: string[] = [];
const watched = new Set<string>();
const subs = new Set<() => void>();

/** Pure: manifest JSON -> handles that carry a usable front image. Exported for tests. */
export function handlesOf(manifest: unknown): string[] {
  if (!manifest || typeof manifest !== 'object') return [];
  return Object.entries(manifest as Record<string, { front?: unknown; spec?: unknown }>)
    .filter(([, e]) => !!e && typeof e.front === 'string' && !!e.spec).map(([h]) => h);
}

let colours = new Map<string, string[]>();
/** Pure: what can be tried on, in the order of the manifest. Exported for tests. */
export function listed(manifest: unknown, approved: unknown): { order: string[]; colours: Map<string, string[]> } {
  const ok = approvedMap(approved);
  const order = handlesOf(manifest).filter((h) => ok.has(h));
  return { order, colours: new Map(order.map((h) => [h, ok.get(h)!])) };
}
let last = '';
const take = (manifest: unknown, approved: unknown) => {
  const r = listed(manifest, approved);
  const key = JSON.stringify([...r.colours]);
  if (handles && key === last) return;
  last = key; order = r.order; colours = r.colours; handles = new Set(order);
  subs.forEach((f) => f());
};

export async function loadTryOnIndex(base: string = TRYON_ASSETS_URL): Promise<void> {
  if (!TRYON_V2 || !/^https:\/\//.test(base)) { handles = new Set(); return; }
  const store = manifestStore(base), ok = approvedStore();
  if (!watched.has(base)) {
    watched.add(base);
    const again = () => take(store.peek(), ok.peek());
    store.subscribe(again); ok.subscribe(again);
  }
  // the manifest first: it answers from the bundled copy; the approved list may have to come over the network
  const m = await store.get();
  take(m, await ok.get());
}

/** True when this frame can be tried on, in this colour (no colour given: in at least one). False until the lists are loaded. */
export const hasTryOn = (handle: string | undefined | null, variant?: string | null): boolean =>
  !!handle && !!handles?.has(handle) && (!variant || !!colours.get(handle)?.includes(variantNo(variant)));
/** True for this colour of the frame. An unknown colour counts as not listed. */
export const hasTryOnColour = (handle: string, variant: string | null | undefined): boolean => !!variant && hasTryOn(handle, variant);
/** Listed colours of a frame (variant numbers). */
export const tryOnColours = (handle: string): string[] => colours.get(handle) ?? [];
/** Null until the manifest has loaded (so a screen can tell "not yet known" from "no asset"). */
export const tryOnKnown = (): boolean => handles !== null;
export const tryOnHandles = (): string[] => order;

/** Subscribes the component to the manifest; returns the number of frames (0 while loading). */
export function useTryOnIndex(): number {
  const [n, setN] = useState(() => ({ size: handles?.size ?? 0 }));
  useEffect(() => {
    let live = true;
    // a new object each time: also re-render when only the colours changed, or when the answer is "nothing"
    const f = () => { if (live) setN({ size: handles?.size ?? 0 }); };
    const known = handles !== null;
    subs.add(f);
    void loadTryOnIndex().then(() => { if (!known) f(); });
    return () => { live = false; subs.delete(f); };
  }, []);
  return n.size;
}
export const __test = { reset: () => { handles = null; order = []; colours = new Map(); last = ''; watched.clear(); resetManifestStores(); } };
