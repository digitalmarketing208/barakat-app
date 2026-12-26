// The try-on manifest, one copy for the whole app: the snapshot shipped inside the build answers at once, a newer
// copy saved on the phone replaces it, and the network refreshes it in the background (stale-while-revalidate).
// Pure (all I/O injected) so plain-Node tests can run it.
export type Manifest = Record<string, unknown>;
export type Snapshot = { generatedAt: number; source: string; data: Manifest };
type Saved = { source: string; fetchedAt: number; url?: string; etag?: string; lastModified?: string; data: Manifest };

export type ManifestDeps = {
  /** A list shipped inside the build. None today. */
  bundled?: () => Snapshot | null;
  read: () => Promise<string | null>;
  write: (text: string) => void;
  fetch: (url: string, init?: { headers?: Record<string, string>; signal?: AbortSignal }) => Promise<{ ok: boolean; status: number; headers?: { get(n: string): string | null }; json(): Promise<unknown> }>;
  now: () => number;
  /** What counts as a good file (default: a try-on manifest). */
  usable?: (x: unknown) => boolean;
  /** The file was taken down (404 / 410) or is broken: forget the saved copy instead of keeping it. */
  strict?: boolean;
};

/** How old the list may be before the network is asked again. */
export const REFRESH_MS = 6 * 3600 * 1000;
/** After a failed refresh, wait this long before the next try. */
export const RETRY_MS = 60 * 1000;
const TIMEOUT_MS = 8000;

/** At least one entry with an image and a spec. Anything else (empty, error page, cut file) is rejected. */
export function usableManifest(m: unknown): m is Manifest {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return false;
  return Object.values(m as Record<string, { front?: unknown; spec?: unknown } | null>).some((e) => !!e && typeof e.front === 'string' && !!e.spec);
}
/** The CDN keeps a URL for a year, so each refresh window asks for its own URL. */
export const refreshUrl = (source: string, now: number) => `${source}${source.includes('?') ? '&' : '?'}bo=${Math.floor(now / REFRESH_MS)}`;

export function createManifestStore(source: string, deps: ManifestDeps) {
  let cur: Saved | null = null;
  let ready: Promise<void> | null = null;
  let job: Promise<void> | null = null;
  let failedAt = -Infinity;
  const subs = new Set<() => void>();
  const emit = () => subs.forEach((f) => f());
  const usable = (m: unknown): m is Manifest => (deps.usable ?? usableManifest)(m);

  const fromBundle = (): Saved | null => {
    const b = deps.bundled?.() ?? null;
    // fetchedAt = when the snapshot was taken, so an old build refreshes on first use
    return b && b.source === source && usable(b.data) ? { source, fetchedAt: b.generatedAt, data: b.data } : null;
  };

  const load = () => (ready ??= (async () => {
    cur = cur ?? fromBundle();
    try {
      const raw = await deps.read();
      if (raw) {
        const s = JSON.parse(raw) as Saved;
        if (s.source === source && typeof s.fetchedAt === 'number' && usable(s.data) && (!cur || s.fetchedAt > cur.fetchedAt)) { cur = s; emit(); }
      }
    } catch { /* corrupted or half-written file: keep the bundled list; the next refresh rewrites it */ }
  })());

  async function fetchNew() {
    const now = deps.now();
    const url = refreshUrl(source, now);
    const headers: Record<string, string> = {};
    if (cur?.url === url && cur.etag) headers['If-None-Match'] = cur.etag;
    if (cur?.url === url && cur.lastModified) headers['If-Modified-Since'] = cur.lastModified;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), TIMEOUT_MS) : null;
    try {
      const r = await deps.fetch(url, { headers, signal: ctrl?.signal });
      const drop = () => {
        failedAt = now;
        if (cur) { cur = null; emit(); }
        try { deps.write(''); } catch { /* nothing saved */ }
      };
      if (deps.strict && (r.status === 404 || r.status === 410)) { drop(); return; }
      if (r.status === 304 && cur) { cur = { ...cur, fetchedAt: now }; }
      else {
        // not JSON at all = a broken file; any other error here = the connection
        const data = r.ok ? await r.json().catch((e: unknown) => { if (e instanceof SyntaxError) return null; throw e; }) : null;
        if (!usable(data)) { if (deps.strict && r.ok) drop(); else failedAt = now; return; }
        const changed = JSON.stringify(data) !== JSON.stringify(cur?.data);
        cur = { source, fetchedAt: now, url, etag: r.headers?.get('etag') ?? undefined, lastModified: r.headers?.get('last-modified') ?? undefined, data: changed ? data : cur!.data };
        if (changed) emit();
      }
      try { deps.write(JSON.stringify(cur)); } catch { /* disk full: the memory copy still works */ }
    } catch { failedAt = now; } finally { if (timer) clearTimeout(timer); }
  }

  function refresh(force = false): Promise<void> {
    if (job) return job;
    const now = deps.now();
    if (!force && ((cur && now - cur.fetchedAt < REFRESH_MS) || now - failedAt < RETRY_MS)) return Promise.resolve();
    job = fetchNew().finally(() => { job = null; });
    return job;
  }

  return {
    /** Current list, or null when there is none yet. Never waits. */
    peek(): Manifest | null { cur = cur ?? fromBundle(); return cur?.data ?? null; },
    /** Current list at once when there is one (refreshing behind it), else waits for the network. {} = none. */
    async get(): Promise<Manifest> {
      await load();
      if (!cur) await refresh(!deps.strict); // a list that is not there is not asked for again within a minute
      else void refresh();
      return cur?.data ?? {};
    },
    refresh: async (force?: boolean) => { await load(); await refresh(force); },
    subscribe(fn: () => void) { subs.add(fn); return () => { subs.delete(fn); }; },
  };
}
export type ManifestStore = ReturnType<typeof createManifestStore>;
