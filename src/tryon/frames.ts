// The frame cache on the phone (cache folder: the system may empty it when storage runs out, and we download again)
// and the hook the try-on screen draws with. No file system (web): the images come straight from the network.
import { useCallback, useEffect, useState } from 'react';
import { isWifi, onReconnect } from '../net/status';
import type { TryOnAsset } from './assets';
import { approvedAsset } from './assets';
import { FrameCache, createFrameCache } from './frameCache';

type FS = typeof import('expo-file-system');
/** Shopify sends PNG (about 3.5 x bigger) unless the request asks for WebP. */
export const FRAME_HEADERS = { Accept: 'image/webp' };
const INDEX = '_index.json';

let cache: FrameCache | null | undefined;
export function frameCache(): FrameCache | null {
  if (cache !== undefined) return cache;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- optional native module (absent on web)
    const fs = require('expo-file-system') as FS;
    const dir = new fs.Directory(fs.Paths.cache, 'tryon-frames');
    const file = (n: string) => new fs.File(dir, n);
    const ensureDir = () => dir.create({ idempotent: true, intermediates: true });
    ensureDir();
    cache = createFrameCache({
      list: () => { ensureDir(); return dir.list().filter((x) => x instanceof fs.File && x.name !== INDEX).map((x) => ({ name: x.name, size: (x as InstanceType<FS['File']>).size ?? 0 })); },
      read: async (n) => { const f = file(n); return f.exists ? f.bytes() : null; },
      download: async (url, n) => { ensureDir(); await fs.File.downloadFileAsync(url, file(n), { idempotent: true, headers: FRAME_HEADERS }); },
      rename: async (a, b) => { await file(a).move(file(b)); },
      remove: (n) => { try { const f = file(n); if (f.exists) f.delete(); } catch { /* already gone */ } },
      uri: (n) => file(n).uri,
      readIndex: async () => { const f = file(INDEX); return f.exists ? f.text() : null; },
      writeIndex: (text) => { ensureDir(); const f = file(INDEX); if (!f.exists) f.create(); f.write(text); },
      now: Date.now,
    });
  } catch { cache = null; }
  return cache;
}

/** Used by "Clear offline data". */
export const clearTryOnCache = async (): Promise<void> => { try { await frameCache()?.clear(); } catch { /* nothing to clear */ } };

/** Product page on Wi-Fi: have the frame on the phone before the try-on button is tapped. Never throws. */
export async function prefetchTryOn(handle: string, variant?: string | null): Promise<void> {
  const c = frameCache();
  if (!c || !isWifi()) return;
  try {
    const a = await approvedAsset(handle, variant);
    if (a) await Promise.all([a.front, a.temple].filter((u): u is string => !!u).map((u) => c.ensure(u)));
  } catch { /* the try-on downloads it when opened */ }
}

export type FrameSource = string | { uri: string; headers: Record<string, string> };
export type FrameImages = {
  state: 'idle' | 'loading' | 'ready' | 'error';
  front: FrameSource | null;
  temple: FrameSource | null;
  retry: () => void;
  /** <Image onError>: a file that will not draw is downloaded again, once. */
  broken: () => void;
};
type Loaded = { key: string; state: 'ready' | 'error'; front: FrameSource | null; temple: FrameSource | null };
const remote = (uri: string): FrameSource => ({ uri, headers: FRAME_HEADERS });

export function useFrameImages(asset: TryOnAsset | null): FrameImages {
  const [attempt, setAttempt] = useState(0);
  const [done, setDone] = useState<Loaded | null>(null);
  const [repaired, setRepaired] = useState<string | null>(null);
  const front = asset?.front ?? null, temple = asset?.temple ?? null;
  const key = `${front}|${temple}|${attempt}`;
  useEffect(() => {
    if (!front) return;
    let live = true;
    const c = frameCache();
    (c
      // the arm is optional: a frame without its arm still tries on
      ? Promise.all([c.ensure(front), temple ? c.ensure(temple).catch(() => null) : null])
      : Promise.resolve([front, temple] as const).then(([f, t]) => [remote(f), t ? remote(t) : null] as const))
      .then(([f, t]) => { if (live) setDone({ key, state: 'ready', front: f, temple: t }); })
      .catch(() => { if (live) setDone({ key, state: 'error', front: null, temple: null }); });
    return () => { live = false; };
  }, [front, temple, key]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  const broken = useCallback(() => {
    if (!front) return;
    if (repaired === front) { setDone({ key, state: 'error', front: null, temple: null }); return; }
    setRepaired(front);
    const c = frameCache();
    if (c) void Promise.all([front, temple].map((u) => (u ? c.invalidate(u) : null))).then(retry, retry);
    else retry();
  }, [front, temple, key, repaired, retry]);
  const failed = done?.key === key && done.state === 'error';
  useEffect(() => (failed ? onReconnect(retry) : undefined), [failed, retry]);

  const now = front && done?.key === key ? done : null;
  return { state: !front ? 'idle' : now ? now.state : 'loading', front: now?.front ?? null, temple: now?.temple ?? null, retry, broken };
}
