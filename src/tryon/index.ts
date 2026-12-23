// Which products have a prepared try-on asset: the keys of the Shopify Files manifest (174 frames, Dec 2026).
// Loaded once per session; cards and the product page ask `hasTryOn(handle)` synchronously and re-render when it arrives.
import { useEffect, useState } from 'react';
import { TRYON_ASSETS_URL, TRYON_V2 } from '../config';
import { manifestUrl } from './assets';

let handles: Set<string> | null = null;
let order: string[] = [];
let job: Promise<void> | null = null;
const subs = new Set<() => void>();

/** Pure: manifest JSON -> handles that carry a usable front image. Exported for tests. */
export function handlesOf(manifest: unknown): string[] {
  if (!manifest || typeof manifest !== 'object') return [];
  return Object.entries(manifest as Record<string, { front?: unknown; spec?: unknown }>)
    .filter(([, e]) => !!e && typeof e.front === 'string' && !!e.spec).map(([h]) => h);
}

export function loadTryOnIndex(base: string = TRYON_ASSETS_URL): Promise<void> {
  if (!TRYON_V2 || !/^https:\/\//.test(base)) { handles = new Set(); return Promise.resolve(); }
  if (job) return job;
  job = (async () => {
    try {
      const r = await fetch(manifestUrl(base));
      const list = r.ok ? handlesOf(await r.json()) : [];
      order = list; handles = new Set(list);
      if (!list.length) job = null; // retry on the next ask
    } catch { handles = handles ?? new Set(); job = null; }
    subs.forEach((f) => f());
  })();
  return job;
}

/** True when the product has a prepared asset. False while the manifest is still loading. */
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
export const __test = { reset: () => { handles = null; order = []; job = null; } };
