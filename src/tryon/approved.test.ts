import assert from 'node:assert/strict';
import Module from 'node:module';
import { approvedMap, usableApproved, variantNo } from './approved';
import { __test, hasTryOn, hasTryOnColour, listed, loadTryOnIndex, tryOnColours, tryOnHandles, tryOnKnown } from './index';
import { parseEntry } from './assets';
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

// no saved copies in this test: an empty disk instead of the endless stub of scripts/test-setup.cjs (store.ts loads it when used)
const Mod = Module as unknown as { _load: (r: string, ...a: unknown[]) => unknown }, load = Mod._load;
Mod._load = function (this: unknown, r: string, ...a: unknown[]) { return r === 'expo-file-system' ? { Paths: {}, File: class { exists = false; create() {} write() {} } } : load.call(this, r, ...a); };
void (async () => {
  const real = globalThis.fetch; let index: { status: number; body?: unknown } | 'offline' = { status: 404 }, asked = 0;
  globalThis.fetch = (async (u: string) => {
    if (String(u).includes('tryon-index.json')) { asked++; if (index === 'offline') throw new Error('offline'); return { ok: index.status === 200, status: index.status, headers: { get: () => null }, json: async () => (index as { body: unknown }).body }; }
    return { ok: true, status: 200, headers: { get: () => null }, json: async () => man };
  }) as unknown as typeof fetch;
  const base = 'https://x.test/tryon-manifest.json';
  // no list (not published yet): known, and nothing can be tried on
  __test.reset(); assert.equal(tryOnKnown(), false); await loadTryOnIndex(base); assert.equal(tryOnKnown(), true); assert.deepEqual(tryOnHandles(), []); assert.equal(hasTryOn('a'), false);
  await loadTryOnIndex(base); await loadTryOnIndex(base); assert.equal(asked, 1, 'a missing list is not asked for by every card');
  __test.reset(); index = 'offline'; await loadTryOnIndex(base); assert.equal(hasTryOn('a'), false);
  __test.reset(); index = { status: 200, body: '<html>' }; await loadTryOnIndex(base); assert.equal(hasTryOn('a'), false, 'broken list');
  // published
  __test.reset(); index = { status: 200, body: list }; await loadTryOnIndex(base);
  assert.deepEqual(tryOnHandles(), ['a']); assert.equal(hasTryOn('b'), false);
  assert.equal(hasTryOnColour('a', 'gid://shopify/ProductVariant/12'), true); assert.equal(hasTryOnColour('a', 'gid://shopify/ProductVariant/14'), false, 'colour not listed'); assert.equal(hasTryOnColour('a', undefined), false, 'colour unknown');
  assert.deepEqual(tryOnColours('a'), ['11', '12']);
  globalThis.fetch = real;

  // taken down later: the saved copy goes too. Offline later: the saved copy stays.
  let now = 1e12, saved: string | null = null, mode = 200;
  const store = createManifestStore('https://x/i.json', { bundled: () => null, read: async () => saved, write: (t) => { saved = t; }, now: () => now, usable: usableApproved, dropWhenGone: true,
    fetch: async () => { if (!mode) throw new Error('offline'); return { ok: mode === 200, status: mode, json: async () => list }; } });
  assert.equal(approvedMap(await store.get()).size, 3);
  now += 7 * 3600e3; mode = 0; await store.refresh(); assert.equal(approvedMap(store.peek()).size, 3, 'offline keeps it');
  now += 7 * 3600e3; mode = 404; await store.refresh(); assert.equal(store.peek(), null); assert.equal(saved, '');
  console.log('tryon approved list ok');
})().catch((e) => { console.error(e); process.exit(1); });
