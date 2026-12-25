// Disk cache for the try-on frame images: downloaded on demand, verified, size-capped, least recently used removed
// first. An image URL carries `?v=`, so a re-upload is a new entry and the old version of the same picture is dropped.
// Pure (all I/O injected) so plain-Node tests can run it.
export type CacheIO = {
  list(): { name: string; size: number }[];
  read(name: string): Promise<Uint8Array | null>;
  /** Downloads url into the file `name`; rejects on any HTTP or network error. */
  download(url: string, name: string): Promise<void>;
  /** Must be awaited: expo-file-system's move() finishes later. */
  rename(from: string, to: string): Promise<void>;
  remove(name: string): void;
  uri(name: string): string;
  readIndex(): Promise<string | null>;
  writeIndex(text: string): void;
  now(): number;
};

/** About 500 frames at the live sizes (WebP front + arm, about 50 KB). */
export const FRAME_CACHE_MAX_BYTES = 30 * 1024 * 1024;
export const DOWNLOAD_TIMEOUT_MS = 20000;
const INDEX_DELAY_MS = 2000;
const PART = '.part';

const hash = (s: string) => {
  let a = 5381, b = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = ((a * 33) ^ c) >>> 0; b = Math.imul(b ^ c, 0x01000193) >>> 0; }
  return `${a.toString(36)}${b.toString(36)}`;
};
/** `<picture>-<version>`: the same picture re-uploaded keeps the first half. */
export function frameFileName(url: string): string {
  const q = url.indexOf('?');
  return `${hash(q < 0 ? url : url.slice(0, q))}-${hash(q < 0 ? '' : url.slice(q + 1))}`;
}

/** A whole WebP, PNG or JPEG: the right signature AND the right ending, so a cut download never passes. */
export function intactImage(b: Uint8Array | null | undefined): boolean {
  if (!b || b.length < 64) return false;
  const at = (i: number, s: string) => [...s].every((c, j) => b[i + j] === c.charCodeAt(0));
  const end = b.length;
  if (at(0, 'RIFF') && at(8, 'WEBP')) {
    const declared = (b[4] | (b[5] << 8) | (b[6] << 16) | (b[7] << 24)) >>> 0;
    return end >= declared + 8;
  }
  if (b[0] === 0x89 && at(1, 'PNG')) return at(end - 8, 'IEND');
  if (b[0] === 0xff && b[1] === 0xd8) return b[end - 2] === 0xff && b[end - 1] === 0xd9;
  return false;
}

type Ent = { s: number; t: number };

export function createFrameCache(io: CacheIO, maxBytes = FRAME_CACHE_MAX_BYTES, timeoutMs = DOWNLOAD_TIMEOUT_MS) {
  let idx: Map<string, Ent> | null = null;
  let ready: Promise<Map<string, Ent>> | null = null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const inflight = new Map<string, Promise<string>>();
  let cleared = 0;

  const save = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    if (idx) { try { io.writeIndex(JSON.stringify([...idx])); } catch { /* rebuilt from the folder next run */ } }
  };
  const later = () => { if (!timer) timer = setTimeout(save, INDEX_DELAY_MS); };

  const init = () => (ready ??= (async () => {
    let saved = new Map<string, Ent>();
    try { saved = new Map(JSON.parse((await io.readIndex()) ?? '[]') as [string, Ent][]); } catch { /* corrupted index: rebuild */ }
    const m = new Map<string, Ent>();
    for (const f of io.list()) {
      if (f.name.endsWith(PART)) { io.remove(f.name); continue; } // an interrupted download
      const e = saved.get(f.name);
      if (e && e.s !== f.size) { io.remove(f.name); continue; }   // cut or changed on disk
      m.set(f.name, e ?? { s: f.size, t: 0 });                    // unknown file: verified on first use
    }
    idx = m;
    return m;
  })());

  const bytes = () => { let n = 0; idx?.forEach((e) => { n += e.s; }); return n; };
  const drop = (name: string) => { io.remove(name); idx?.delete(name); later(); };

  function evict(keep: string) {
    if (!idx || bytes() <= maxBytes) return;
    let total = bytes();
    for (const [name, e] of [...idx].sort((x, y) => x[1].t - y[1].t)) {
      if (total <= maxBytes) break;
      if (name === keep) continue;
      drop(name); total -= e.s;
    }
  }

  async function fetchOnce(url: string, name: string, m: Map<string, Ent>): Promise<void> {
    const part = name + PART;
    const gen = cleared;
    io.remove(part);
    let t: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([io.download(url, part), new Promise<never>((_, no) => { t = setTimeout(() => no(new Error('timeout')), timeoutMs); })]);
      const b = await io.read(part);
      if (!intactImage(b)) throw new Error('damaged download');
      if (gen !== cleared) throw new Error('cache cleared');
      io.remove(name);
      await io.rename(part, name);
      m.set(name, { s: b!.length, t: io.now() });
    } finally { if (t) clearTimeout(t); io.remove(part); }
  }

  async function load(url: string, name: string): Promise<string> {
    const m = await init();
    const e = m.get(name);
    if (e) {
      // read on every hit: the system may have emptied the cache folder, or the file may be damaged
      if (intactImage(await io.read(name))) {
        e.t = io.now(); later();
        return io.uri(name);
      }
      drop(name); // corrupted: download again
    }
    try { await fetchOnce(url, name, m); }
    catch { await fetchOnce(url, name, m); } // one retry, then the caller shows the error
    const picture = name.split('-')[0];
    for (const other of [...m.keys()]) if (other !== name && other.startsWith(`${picture}-`)) drop(other);
    evict(name);
    later();
    return io.uri(name);
  }

  return {
    /** Local file of this image, downloading it when needed. Rejects when it cannot be had. */
    ensure(url: string): Promise<string> {
      const name = frameFileName(url);
      let job = inflight.get(name);
      if (!job) { job = load(url, name).finally(() => inflight.delete(name)); inflight.set(name, job); }
      return job;
    },
    /** The image would not draw: forget the file so the next ensure() downloads it again. */
    async invalidate(url: string) { await init(); drop(frameFileName(url)); },
    async clear() {
      const m = await init();
      cleared++;
      for (const f of io.list()) io.remove(f.name);
      m.clear(); save();
    },
    async stats() { const m = await init(); return { files: m.size, bytes: bytes() }; },
    /** Writes the index now (tests). */
    flush: save,
  };
}
export type FrameCache = ReturnType<typeof createFrameCache>;
