// Bundled list first, saved copy, refresh, offline, corrupted data and a new version.
import { Manifest, ManifestDeps, REFRESH_MS, createManifestStore } from './manifestStore';
import bundled from '../data/tryon-manifest.json';
import { parseEntry } from './assets';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } };
const SRC = 'https://cdn/x/tryon-manifest.json?v=1';
const entry = (f: string) => ({ front: f, spec: { w: 1 } });

function world(opts: { bundledAt?: number } = {}) {
  const w = {
    online: true, calls: [] as { url: string; headers: Record<string, string> }[], saved: null as string | null,
    time: 10 * REFRESH_MS, status: 200, body: { a: entry('a1') } as unknown, etag: null as string | null,
  };
  const deps: ManifestDeps = {
    bundled: () => (opts.bundledAt === undefined ? null : { generatedAt: opts.bundledAt, source: SRC, data: { b: entry('bundled') } }),
    read: async () => w.saved,
    write: (t) => { w.saved = t; },
    fetch: async (url, init) => {
      w.calls.push({ url, headers: init?.headers ?? {} });
      if (!w.online) throw new Error('offline');
      return { ok: w.status === 200, status: w.status, headers: { get: (k) => (k === 'etag' ? w.etag : null) }, json: async () => w.body };
    },
    now: () => w.time,
  };
  return { w, deps };
}
const keys = (m: Manifest | null) => Object.keys(m ?? {}).join();
const settle = () => new Promise((r) => setTimeout(r, 5));

(async () => {
  // the shipped snapshot is real and every entry is drawable
  const all = Object.values(bundled.data);
  ok(all.length >= 174 && all.every((e) => !!parseEntry(bundled.source, e)), `bundled snapshot: ${all.length} drawable entries`);

  // bundled answers at once, offline included
  let { w, deps } = world({ bundledAt: 10 * REFRESH_MS });
  w.online = false;
  let s = createManifestStore(SRC, deps);
  ok(keys(s.peek()) === 'b', 'bundled list is synchronous');
  ok(keys(await s.get()) === 'b' && w.calls.length === 0, 'fresh bundle: no network');
  w.time += REFRESH_MS + 1;
  ok(keys(await s.get()) === 'b', 'offline with an old list: still served'); await settle();
  ok(w.calls.length === 1, 'tried to refresh once');
  await s.get(); await settle();
  ok(w.calls.length === 1, 'no retry storm after a failure');

  // new version: served next, saved, subscribers told
  ({ w, deps } = world({ bundledAt: 0 }));
  s = createManifestStore(SRC, deps);
  let told = 0; s.subscribe(() => told++);
  ok(keys(await s.get()) === 'b', 'old bundle served while refreshing'); await settle();
  ok(keys(s.peek()) === 'a' && told === 1 && !!w.saved, 'new version applied and saved');
  ok(/\?v=1&bo=\d+$/.test(w.calls[0].url), 'own URL per window (CDN keeps a URL for a year)');

  // next run: saved copy beats the older bundle, no network while fresh
  const again = createManifestStore(SRC, deps);
  ok(keys(await again.get()) === 'a' && w.calls.length === 1, 'saved copy used');
  // a newer app build beats an older saved copy
  const newer = world({ bundledAt: w.time + 1 }); newer.w.saved = w.saved; newer.w.online = false;
  ok(keys(await createManifestStore(SRC, newer.deps).get()) === 'b', 'newer bundle wins');

  // ETag: revalidated on the same URL, 304 keeps the list
  ({ w, deps } = world());
  w.etag = '"v1"';
  s = createManifestStore(SRC, deps);
  ok(keys(await s.get()) === 'a', 'no bundle: waits for the network');
  w.status = 304; w.time += 1;
  await s.refresh(true);
  ok(w.calls[1].headers['If-None-Match'] === '"v1"' && keys(s.peek()) === 'a', 'ETag sent, 304 keeps list');

  // bad answers never replace a good list
  for (const [status, body] of [[200, {}], [200, '<html>'], [200, [1]], [500, { z: entry('z') }]] as const) {
    w.status = status; w.body = body; w.time += REFRESH_MS;
    await s.refresh(true);
    ok(keys(s.peek()) === 'a', `kept after ${status} ${JSON.stringify(body)}`);
  }
  // corrupted saved file: falls back to the bundle
  ({ w, deps } = world({ bundledAt: 10 * REFRESH_MS }));
  w.saved = '{"source":"'; w.online = false;
  ok(keys(await createManifestStore(SRC, deps).get()) === 'b', 'half-written saved file ignored');
  // nothing anywhere
  ({ w, deps } = world()); w.online = false;
  ok(keys(await createManifestStore(SRC, deps).get()) === '', 'no list and offline: empty');

  if (fail) process.exit(1);
  console.log('tryon manifest store ok');
})();
