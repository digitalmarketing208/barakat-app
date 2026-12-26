// Which products have a prepared try-on asset: the keys of the try-on manifest (store.ts). The list shipped inside
// the app answers on the first frame; cards and the product page ask `hasTryOn(handle)` synchronously and re-render
// when a newer list arrives.
import { useEffect, useState } from 'react';
import { TRYON_ASSETS_URL, TRYON_V2 } from '../config';
import { manifestStore, resetManifestStores } from './store';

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

const take = (m: unknown) => {
  const list = handlesOf(m);
  if (!list.length && handles?.size) return;
  order = list; handles = new Set(list);
  subs.forEach((f) => f());
};

export async function loadTryOnIndex(base: string = TRYON_ASSETS_URL): Promise<void> {
  if (!TRYON_V2 || !/^https:\/\//.test(base)) { handles = new Set(); return; }
  const store = manifestStore(base);
  if (!watched.has(base)) { watched.add(base); store.subscribe(() => take(store.peek())); }
  take(store.peek()); // synchronous with the bundled list
  take(await store.get());
}

/** True when the product has a prepared asset. False until the first component has subscribed. */
export const hasTryOn = (handle: string | undefined | null): boolean => !!handle && !!handles?.has(handle);
/** Null until the manifest has loaded (so a screen can tell "not yet known" from "no asset"). */
export const tryOnKnown = (): boolean => handles !== null;
export const tryOnHandles = (): string[] => order;

/** Subscribes the component to the manifest; returns the number of frames (0 while loading). */
export function useTryOnIndex(): number {
  const [n, setN] = useState(handles?.size ?? 0);
  useEffect(() => {
    const f = () => setN(handles?.size ?? 0);
    subs.add(f);
    void loadTryOnIndex().then(f);
    return () => { subs.delete(f); };
  }, []);
  return n;
}
export const __test = { reset: () => { handles = null; order = []; watched.clear(); resetManifestStores(); } };
