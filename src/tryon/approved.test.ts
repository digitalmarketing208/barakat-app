import assert from 'node:assert/strict';
import Module from 'node:module';
import { approvedMap, usableApproved, variantNo } from './approved';
import { __test, hasTryOn, hasTryOnColour, listed, loadTryOnIndex, tryOnColours, tryOnHandles, tryOnKnown } from './index';
import { approvedAsset, parseEntry } from './assets';
import { createManifestStore } from './manifestStore';

const spec = { w: 1000, h: 400, widthMm: 140, heightMm: 50, cxFrac: 0.5, cyFrac: 0.5, bridgeUnderMm: 9, hingeUpMm: 9, hingeXMm: 68, temple: { w: 700, h: 60, lengthMm: 100, heightMm: 9, attachFrac: 0.5 } };
const man = { a: { front: 'https://x/a.webp', temple: 'https://x/at.webp', spec, colors: { 12: { front: 'https://x/a12.webp' }, 13: { front: 'https://x/a13.webp', arm: { rgb: [10, 20, 30] } } } }, b: { front: 'https://x/b.webp', spec }, c: { front: 'https://x/c.webp', spec } };
const list = { v: 1, f: { a: [11, 12], c: [], z: [99], 'selfie-إصدار': ['55'] } };

assert.equal(variantNo('gid://shopify/ProductVariant/123?x=1'), '123'); assert.equal(variantNo(123), '123'); assert.equal(variantNo(null), '');
assert.equal(usableApproved({}), false); assert.equal(usableApproved(null), false); assert.equal(usableApproved({ f: [] }), false); assert.equal(usableApproved({ v: 1, f: {} }), true);
assert.deepEqual([...approvedMap(list).keys()], ['a', 'z', 'selfie-إصدار']); assert.equal(approvedMap('nope').size, 0);
assert.deepEqual(listed(man, list).order, ['a'], 'in the list AND with an asset');
assert.deepEqual(listed(man, null).order, []); assert.deepEqual(listed(man, {}).order, []);

// colours with a picture of their own
assert.equal(parseEntry('https://x/m.json', man.a, '11')!.front, 'https://x/a.webp');
assert.equal(parseEntry('https://x/m.json', man.a, '12')!.front, 'https://x/a12.webp'); assert.equal(parseEntry('https://x/m.json', man.a, '12')!.temple, null, 'never the arm of another colour');
assert.deepEqual(parseEntry('https://x/m.json', man.a, '13')!.armRgb, [10, 20, 30]);

// A small phone disk and network. The website's own files are there too, with frame `old` and `a`, and must never be touched.
const disk = new Map<string, string>();
class FakeFile { constructor(_d: unknown, public n: string) {} get exists() { return disk.has(this.n); } create() { disk.set(this.n, ''); } write(t: string) { disk.set(this.n, t); } delete() { disk.delete(this.n); } async text() { return disk.get(this.n)!; } }
const Mod = Module as unknown as { _load: (r: string, ...a: unknown[]) => unknown }, load = Mod._load;
Mod._load = function (this: unknown, r: string, ...a: unknown[]) { return r === 'expo-file-system' ? { Paths: {}, File: FakeFile } : load.call(this, r, ...a); };
const SITE_MAN = { ...man, old: { front: 'https://x/OLD.webp', spec } }, SITE_LIST = { v: 1, f: { a: [11], b: [21], old: [31] } };
type Net = { status: number; body?: unknown } | 'offline';

void (async () => {
  const real = globalThis.fetch; const net: { index: Net; man: Net } = { index: { status: 404 }, man: { status: 404 } }; let urls: string[] = [];
  globalThis.fetch = (async (u: string) => {
    urls.push(String(u));
    const x: Net = /tryon-app-index/.test(u) ? net.index : /tryon-app-manifest/.test(u) ? net.man : { status: 200, body: /index/.test(u) ? SITE_LIST : SITE_MAN };
    if (x === 'offline') throw new Error('offline');
    return { ok: x.status === 200, status: x.status, headers: { get: () => null }, json: async () => (x.body === '<html>' ? JSON.parse('<html>') : x.body) };
  }) as unknown as typeof fetch;
  const start = async (index: Net, m: Net) => { __test.reset(); urls = []; net.index = index; net.man = m; await loadTryOnIndex(); };
  const nothing = async (why: string) => { assert.equal(tryOnKnown(), true, why); assert.deepEqual(tryOnHandles(), [], why); assert.equal(hasTryOn('a'), false, why); assert.equal(hasTryOnColour('a', '11'), false, why); assert.equal(await approvedAsset('a', '11'), null, why); assert.equal(await approvedAsset('old', '31'), null, why); };
  const good = { status: 200, body: man }, okList = { status: 200, body: list }, gone = { status: 404 };

  // either file missing, broken or not reachable: nothing, although the website's files are published
  assert.equal(tryOnKnown(), false);
  for (const [i, m, why] of [[gone, gone, 'neither file'], [gone, good, 'no list'], [okList, gone, 'no manifest'], ['offline', 'offline', 'offline, nothing saved'], [{ status: 200, body: '<html>' }, good, 'list is not JSON'], [{ status: 200, body: [] }, good, 'list has a wrong shape'], [okList, { status: 200, body: '<html>' }, 'manifest is not JSON'], [okList, { status: 200, body: {} }, 'manifest empty']] as [Net, Net, string][]) {
    disk.clear(); await start(i, m); await nothing(why);
    assert.ok(urls.every((u) => /\/tryon-app-(index|manifest)\.json\?bo=\d+$/.test(u)), `only the app's files are asked for: ${urls}`);
  }
  const n = urls.length; await loadTryOnIndex(); await loadTryOnIndex(); assert.equal(urls.length, n, 'a missing file is not asked for by every card');

  // the list names a frame that only the old manifest knows: not shown
  disk.clear(); await start({ status: 200, body: { v: 1, f: { old: [31], a: [11] } } }, good);
  assert.deepEqual(tryOnHandles(), ['a']); assert.equal(hasTryOn('old'), false); assert.equal(await approvedAsset('old', '31'), null);

  // an app that was updated: files of older versions on the phone are not used, and are removed
  const copy = (source: string, data: unknown) => JSON.stringify({ source, fetchedAt: Date.now(), data });
  const SITE = 'https://cdn.shopify.com/s/files/1/0620/6888/3755/files/';
  for (const mode of ['offline', gone] as Net[]) {
    disk.clear(); disk.set('tryon-manifest.json', copy(`${SITE}tryon-manifest.json?v=1797951022`, SITE_MAN)); disk.set('tryon-index.json', copy(`${SITE}tryon-index.json`, SITE_LIST));
    await start(mode, mode); await nothing('old saved copies'); assert.ok(!disk.has('tryon-manifest.json') && !disk.has('tryon-index.json'), 'removed');
  }
  // ... not even under the new name, when it came from the old address
  disk.clear(); disk.set('tryon-app-manifest.json', copy(`${SITE}tryon-manifest.json?v=1797951022`, SITE_MAN)); await start(okList, 'offline'); await nothing('copy from another address');

  // published
  disk.clear(); await start(okList, good);
  assert.deepEqual(tryOnHandles(), ['a']); assert.equal(hasTryOn('b'), false, 'in the manifest only');
  assert.equal(hasTryOnColour('a', 'gid://shopify/ProductVariant/12'), true); assert.equal(hasTryOnColour('a', 'gid://shopify/ProductVariant/14'), false, 'colour not listed'); assert.equal(hasTryOnColour('a', undefined), false, 'colour unknown');
  assert.deepEqual(tryOnColours('a'), ['11', '12']); assert.equal((await approvedAsset('a', '12'))!.front, 'https://x/a12.webp');
  // next start without a connection: the app's own saved copies are good
  await start('offline', 'offline'); assert.deepEqual(tryOnHandles(), ['a']);
  globalThis.fetch = real;

  // taken down later: the saved copy goes too. Offline later: the saved copy stays.
  let now = 1e12, saved: string | null = null, mode = 200, bad = false;
  const store = createManifestStore('https://x/i.json', { read: async () => saved, write: (t) => { saved = t; }, now: () => now, usable: usableApproved, strict: true,
    fetch: async () => { if (!mode) throw new Error('offline'); return { ok: mode === 200, status: mode, json: async () => (bad ? { oops: 1 } : list) }; } });
  assert.equal(approvedMap(await store.get()).size, 3);
  now += 7 * 3600e3; mode = 0; await store.refresh(); assert.equal(approvedMap(store.peek()).size, 3, 'offline keeps it');
  now += 7 * 3600e3; mode = 404; await store.refresh(); assert.equal(store.peek(), null); assert.equal(saved, '');
  mode = 200; now += 7 * 3600e3; await store.refresh(); assert.equal(approvedMap(store.peek()).size, 3);
  mode = 500; now += 7 * 3600e3; await store.refresh(); assert.equal(approvedMap(store.peek()).size, 3, 'server trouble keeps it');
  bad = true; mode = 200; now += 7 * 3600e3; await store.refresh(); assert.equal(store.peek(), null, 'a broken file switches the buttons off');
  console.log('tryon approved list ok');
})().catch((e) => { console.error(e); process.exit(1); });
