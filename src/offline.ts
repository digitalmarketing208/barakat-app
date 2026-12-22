// Disk cache for read-only API responses so everything already browsed loads without internet.
// expo-file-system is loaded lazily so plain-Node tests can import shopify.ts without React Native.
type FS = typeof import('expo-file-system');
type Dir = import('expo-file-system').Directory;
let fsMod: FS | null | undefined;
const fsys = (): FS | null => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy/optional module, keeps web and cold start light
  if (fsMod === undefined) { try { fsMod = require('expo-file-system') as FS; } catch { fsMod = null; } }
  return fsMod;
};

// The legacy API runs writes/deletes on a native thread (async), unlike File.write()/delete() which block JS.
type LegacyFS = typeof import('expo-file-system/legacy');
let legacyMod: LegacyFS | null | undefined;
const legacy = (): LegacyFS | null => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy/optional module, see fsys()
  if (legacyMod === undefined) { try { legacyMod = require('expo-file-system/legacy') as LegacyFS; } catch { legacyMod = null; } }
  return legacyMod;
};
/** Run after the current frame/handler, so cache upkeep never delays a tap or a scroll. */
const later = (fn: () => void, ms = 0) => { setTimeout(fn, ms); };

/** Entries unused for this long are deleted. */
export const CACHE_TTL_MS = 30 * 24 * 3600 * 1000;
/** Total size cap; least-recently-used entries are deleted first. */
export const CACHE_MAX_BYTES = 40 * 1024 * 1024;
const PREFIX = 'c2_';
const LRU_FILE = '_lru.json';

type Rec<T> = { k: string; t: number; d: T };
export type CacheHit<T> = { data: T; at: number };

let dir: Dir | null = null;
const getDir = (): Dir | null => {
  const fs = fsys();
  if (!fs) return null;
  if (!dir) {
    const d = new fs.Directory(fs.Paths.document, 'shopify-cache');
    try { d.create({ idempotent: true, intermediates: true }); } catch { /* exists */ }
    dir = d;
  }
  return dir;
};

// File name = two independent 32-bit hashes + length. The full key is also stored inside the record and
// verified on read, so even a hash collision can never return another request's data.
export const cacheFileName = (s: string) => {
  let a = 5381, b = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = ((a * 33) ^ c) >>> 0;
    b = Math.imul(b ^ c, 0x01000193) >>> 0;
  }
  return `${PREFIX}${a.toString(36)}_${b.toString(36)}_${s.length.toString(36)}.json`;
};
const fileFor = (key: string) => { const d = getDir(); const fs = fsys(); return d && fs ? new fs.File(d, cacheFileName(key)) : null; };

// Last-use times (LRU). Kept in memory and flushed to one small file, so reads never rewrite big entries.
let used: Record<string, number> | null = null;
let lruTimer: ReturnType<typeof setTimeout> | null = null;
const lru = (): Record<string, number> => {
  if (used) return used;
  used = {};
  try {
    const d = getDir(); const fs = fsys();
    if (d && fs) { const f = new fs.File(d, LRU_FILE); if (f.exists) used = JSON.parse(f.textSync()) as Record<string, number>; }
  } catch { used = {}; }
  return used!;
};
const saveLru = () => {
  lruTimer = null;
  try {
    const d = getDir(); const fs = fsys(); if (!d || !fs || !used) return;
    const f = new fs.File(d, LRU_FILE); if (!f.exists) f.create();
    f.write(JSON.stringify(used));
  } catch { /* best-effort */ }
};
const touch = (name: string) => {
  lru()[name] = Date.now();
  if (!lruTimer) lruTimer = setTimeout(saveLru, 4000);
};

const parse = <T>(key: string, text: string): CacheHit<T> | null => {
  const rec = JSON.parse(text) as Rec<T>;
  if (!rec || rec.k !== key || typeof rec.t !== 'number') return null; // other key (collision) or old format
  if (Date.now() - rec.t > CACHE_TTL_MS) return null;
  return { data: rec.d, at: rec.t };
};

/** True when an entry exists on disk for this key (cheap: no read). */
export function cacheHas(key: string): boolean {
  if (pendingWrites.has(key)) return true;
  try { return !!fileFor(key)?.exists; } catch { return false; }
}

/** Async read (preferred: does not block the UI thread on large entries). */
export async function cacheGet<T>(key: string): Promise<CacheHit<T> | null> {
  const p = pendingWrites.get(key);
  if (p) return { data: p.d as T, at: p.t };
  try {
    const f = fileFor(key);
    if (!f || !f.exists) return null;
    const hit = parse<T>(key, await f.text());
    if (hit) touch(f.name);
    return hit;
  } catch { return null; }
}

/** Sync read for small entries (kept for existing callers). */
export function cacheRead<T>(key: string): T | null {
  const p = pendingWrites.get(key);
  if (p) return p.d as T;
  try {
    const f = fileFor(key);
    if (!f || !f.exists) return null;
    const hit = parse<T>(key, f.textSync());
    if (hit) touch(f.name);
    return hit ? hit.data : null;
  } catch { return null; }
}

// Writes are queued and done after the current handler: JSON.stringify + disk I/O of a big catalog page would
// otherwise freeze low-end phones mid-scroll. Reads see queued entries, so a read right after a write still hits.
const pendingWrites = new Map<string, Rec<unknown>>();
let writeTimer: ReturnType<typeof setTimeout> | null = null;
let writes = 0;
let pruneQueued = false;
/** Queued or in-flight writes cancelled by cacheDelete: never written, or removed again once their write lands. */
const cancelled = new WeakSet<Rec<unknown>>();
const writing = new Map<string, Rec<unknown>>();

async function writeOne(rec: Rec<unknown>): Promise<void> {
  if (cancelled.has(rec)) return;
  writing.set(rec.k, rec);
  try {
    const f = fileFor(rec.k);
    if (!f) return;
    const text = JSON.stringify(rec);
    const L = legacy();
    if (L) await L.writeAsStringAsync(f.uri, text);
    else { if (!f.exists) f.create(); f.write(text); }
    // Deleted while the write was on its way: take it back out (a delete must win over an older write).
    if (cancelled.has(rec)) { if (L) await L.deleteAsync(f.uri, { idempotent: true }); else if (f.exists) f.delete(); }
    else touch(f.name);
  } catch { /* cache is best-effort */ } finally {
    if (writing.get(rec.k) === rec) writing.delete(rec.k);
  }
  // A newer write for the same key may have been queued meanwhile; only drop the entry we just wrote.
  if (pendingWrites.get(rec.k) === rec) pendingWrites.delete(rec.k);
}

async function flushWrites() {
  writeTimer = null;
  for (const rec of [...pendingWrites.values()]) {
    if (pendingWrites.get(rec.k) !== rec) continue; // deleted or replaced since the snapshot
    await writeOne(rec);
    await new Promise<void>((r) => later(r)); // yield between entries
  }
}

export function cacheWrite(key: string, data: unknown) {
  pendingWrites.set(key, { k: key, t: Date.now(), d: data });
  if (!writeTimer) writeTimer = setTimeout(() => { void flushWrites(); }, 50);
  if (++writes % 60 === 0) schedulePrune();
}

export function cacheDelete(key: string) {
  const queued = pendingWrites.get(key);
  if (queued) cancelled.add(queued);
  const inFlight = writing.get(key);
  if (inFlight) cancelled.add(inFlight);
  pendingWrites.delete(key);
  try { const f = fileFor(key); if (f?.exists) { delete lru()[f.name]; f.delete(); } } catch { /* ignore */ }
}

/** Queue a prune in the background (deduplicated). */
export function schedulePrune(delayMs = 2000) {
  if (pruneQueued) return;
  pruneQueued = true;
  later(() => { void cachePrune().finally(() => { pruneQueued = false; }); }, delayMs);
}

/** Pure LRU policy: which entries to delete given their size and last use. Exported for tests. */
export function pickEvictions(entries: { name: string; size: number; last: number }[], now: number, ttl = CACHE_TTL_MS, max = CACHE_MAX_BYTES): string[] {
  const out: string[] = [];
  const keep = entries.filter((e) => { if (now - e.last > ttl) { out.push(e.name); return false; } return true; });
  let total = keep.reduce((n, e) => n + e.size, 0);
  if (total > max) {
    keep.sort((x, y) => x.last - y.last); // least recently used first
    for (const e of keep) { if (total <= max * 0.8) break; out.push(e.name); total -= e.size; }
  }
  return out;
}

/** Delete expired entries, entries from older cache formats, and the least recently used ones above the size cap. */
// Deletes go to the native thread when possible, a few at a time with a yield in between.
async function removeFile(file: import('expo-file-system').File): Promise<boolean> {
  try {
    const L = legacy();
    if (L) await L.deleteAsync(file.uri, { idempotent: true });
    else file.delete();
    return true;
  } catch { return false; }
}

export async function cachePrune(): Promise<{ files: number; bytes: number; removed: number }> {
  const res = { files: 0, bytes: 0, removed: 0 };
  try {
    const d = getDir(); const fs = fsys();
    if (!d || !fs) return res;
    const seen = lru();
    const entries: { name: string; size: number; last: number; file: import('expo-file-system').File }[] = [];
    const stale: import('expo-file-system').File[] = [];
    for (const item of d.list()) {
      if (!(item instanceof fs.File) || item.name === LRU_FILE) continue;
      if (!item.name.startsWith(PREFIX)) { stale.push(item); continue; }
      entries.push({ name: item.name, size: item.size ?? 0, last: Math.max(seen[item.name] ?? 0, item.modificationTime ?? 0), file: item });
    }
    const drop = new Set(pickEvictions(entries, Date.now()));
    const doomed = [...stale, ...entries.filter((e) => drop.has(e.name)).map((e) => e.file)];
    for (let i = 0; i < doomed.length; i++) {
      if (await removeFile(doomed[i])) res.removed++;
      if (i % 8 === 7) await new Promise<void>((r) => later(r));
    }
    for (const e of entries) {
      if (drop.has(e.name)) delete seen[e.name];
      else { res.files++; res.bytes += e.size; }
    }
    const names = new Set(entries.map((e) => e.name));
    for (const n of Object.keys(seen)) if (!names.has(n)) delete seen[n];
    saveLru();
  } catch { /* best-effort */ }
  return res;
}

/** Remove every cached entry (e.g. a "clear saved data" setting). */
export function cacheClear() {
  pendingWrites.clear();
  try { const d = getDir(); if (d) for (const item of d.list()) { try { item.delete(); } catch { /* ignore */ } } used = {}; } catch { /* ignore */ }
}
