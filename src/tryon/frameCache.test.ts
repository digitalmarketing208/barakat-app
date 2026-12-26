// Offline, eviction, damaged files, partial downloads and re-uploads, on an in-memory disk.
import { CacheIO, createFrameCache, frameFileName, intactImage } from './frameCache';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } };

/** A well-formed WebP of n bytes. */
const webp = (n: number) => {
  const b = new Uint8Array(n);
  const put = (i: number, s: string) => [...s].forEach((c, j) => { b[i + j] = c.charCodeAt(0); });
  put(0, 'RIFF'); put(8, 'WEBP');
  new DataView(b.buffer).setUint32(4, n - 8, true);
  return b;
};

function disk() {
  const files = new Map<string, Uint8Array>();
  const net = new Map<string, Uint8Array>();
  const state = { online: true, downloads: 0, index: null as string | null, time: 1000, hang: false };
  const io: CacheIO = {
    list: () => [...files].map(([name, b]) => ({ name, size: b.length })),
    read: async (n) => files.get(n) ?? null,
    download: async (url, n) => {
      state.downloads++;
      if (state.hang) { files.set(n, new Uint8Array(10)); await new Promise(() => {}); }
      if (!state.online) throw new Error('offline');
      const b = net.get(url); if (!b) throw new Error('404');
      files.set(n, b);
    },
    // like expo-file-system: the move happens later, and fails if the source is gone by then
    rename: async (a, b) => { await new Promise((r) => setTimeout(r, 2)); const f = files.get(a); if (!f) throw new Error('no source'); files.set(b, f); files.delete(a); },
    remove: (n) => { files.delete(n); },
    uri: (n) => `file:///c/${n}`,
    readIndex: async () => state.index,
    writeIndex: (t) => { state.index = t; },
    now: () => ++state.time,
  };
  return { files, net, state, io };
}
const throws = (p: Promise<unknown>) => p.then(() => false, () => true);

(async () => {
  ok(intactImage(webp(100)), 'whole webp');
  ok(!intactImage(webp(100).slice(0, 80)), 'cut webp');
  ok(!intactImage(new TextEncoder().encode('<html>error page</html>'.repeat(10))), 'html body');
  const png = new Uint8Array(100); png.set([0x89, 0x50, 0x4e, 0x47]); ok(!intactImage(png), 'png without IEND'); png.set([0x49, 0x45, 0x4e, 0x44], 92); ok(intactImage(png), 'whole png');

  const d = disk();
  const A = 'https://cdn/x/a.webp?v=1', B = 'https://cdn/x/b.webp?v=1', C = 'https://cdn/x/c.webp?v=1';
  d.net.set(A, webp(400)); d.net.set(B, webp(400)); d.net.set(C, webp(400));
  let c = createFrameCache(d.io, 1000, 50);

  // download once, then from disk; two callers share one download
  const [u1, u2] = await Promise.all([c.ensure(A), c.ensure(A)]);
  ok(u1 === u2 && u1.startsWith('file://') && d.state.downloads === 1, 'one shared download');
  await c.ensure(A);
  ok(d.state.downloads === 1, 'second open: no download');

  ok(d.files.has(frameFileName(A)) && intactImage(d.files.get(frameFileName(A))), 'the file is really on disk after ensure');

  // the system empties the cache folder while the app runs
  d.files.delete(frameFileName(A));
  await c.ensure(A);
  ok(d.state.downloads === 2 && d.files.has(frameFileName(A)), 'purged file downloaded again');

  // offline
  d.state.online = false;
  ok((await c.ensure(A)) === u1, 'cached frame works offline');
  ok(await throws(c.ensure(B)), 'uncached frame offline rejects');
  ok(![...d.files.keys()].some((n) => n.endsWith('.part')), 'no leftovers after a failure');
  d.state.online = true;
  await c.ensure(B);

  // eviction: cap 1000, three of 400; A used last so B goes
  await c.ensure(A);
  await c.ensure(C);
  ok(d.files.has(frameFileName(A)) && d.files.has(frameFileName(C)) && !d.files.has(frameFileName(B)), 'least recently used removed');
  ok((await c.stats()).bytes <= 1000, 'under the cap');

  // corrupted file on disk (same size) is downloaded again after a restart
  c.flush();
  d.files.set(frameFileName(A), new Uint8Array(400));
  c = createFrameCache(d.io, 1000, 50);
  let n = d.state.downloads;
  await c.ensure(A);
  ok(d.state.downloads === n + 1 && intactImage(d.files.get(frameFileName(A))), 'corrupted file replaced');

  // cut file (size differs from the index) and an interrupted .part are removed at start
  c.flush();
  d.files.set(frameFileName(C), webp(400).slice(0, 100));
  d.files.set('zz.part', new Uint8Array(5));
  c = createFrameCache(d.io, 1000, 50);
  await c.stats();
  ok(!d.files.has(frameFileName(C)) && !d.files.has('zz.part'), 'cut and partial files removed');

  // a damaged download is retried once, then rejected, never stored
  const D = 'https://cdn/x/d.webp?v=1';
  d.net.set(D, webp(400).slice(0, 300));
  n = d.state.downloads;
  ok(await throws(c.ensure(D)), 'damaged download rejects');
  ok(d.state.downloads === n + 2 && !d.files.has(frameFileName(D)) && !d.files.has(`${frameFileName(D)}.part`), 'retried once, nothing kept');
  d.net.set(D, webp(400));
  ok(!(await throws(c.ensure(D))), 'works once the server is right');

  // a hanging download times out and leaves nothing
  d.state.hang = true;
  ok(await throws(c.ensure('https://cdn/x/h.webp?v=1')), 'timeout');
  ok(![...d.files.keys()].some((k) => k.endsWith('.part')), 'timeout: part removed');
  d.state.hang = false;

  // re-upload (new ?v=) replaces the old version
  const A2 = 'https://cdn/x/a.webp?v=2'; d.net.set(A2, webp(420));
  await c.ensure(A); await c.ensure(A2);
  ok(!d.files.has(frameFileName(A)) && d.files.has(frameFileName(A2)), 'old version dropped');

  // invalidate (image would not draw) and clear
  n = d.state.downloads;
  await c.invalidate(A2); await c.ensure(A2);
  ok(d.state.downloads === n + 1, 'invalidate re-downloads');
  await c.clear();
  ok(d.files.size === 0 && (await c.stats()).files === 0, 'clear empties the cache');

  // corrupted index file: rebuilt from the folder
  d.files.set(frameFileName(B), webp(400)); d.state.index = '{broken';
  c = createFrameCache(d.io, 1000, 50);
  n = d.state.downloads;
  await c.ensure(B);
  ok(d.state.downloads === n, 'survives a broken index');

  c.flush();
  if (fail) process.exit(1);
  console.log('tryon frame cache ok');
  process.exit(0);
})();
