// Deep-link resolution tests: npx tsx src/linking.test.ts
// Resolves every configured app path plus the push payload URLs with React Navigation's getStateFromPath.
// getStateFromPath lives in @react-navigation/core (re-exported unchanged by @react-navigation/native, which
// cannot load under Node because it imports react-native).
import assert from 'node:assert/strict';
import { getStateFromPath } from '@react-navigation/core';
import { linking, rewritePath } from './linking';

type State = { routes: { name: string; params?: Record<string, unknown>; state?: State }[] };

const config = linking.config as Parameters<typeof getStateFromPath>[1];

function strip(url: string): string {
  const prefix = linking.prefixes.find((p) => url.startsWith(p));
  assert.ok(prefix, 'no linking prefix for ' + url);
  return url.slice(prefix.length).replace(/^\/+/, '');
}

/** Leaf route name + params for a URL. */
function resolve(url: string): { name: string; params?: Record<string, unknown>; path: string[] } {
  const st = getStateFromPath(strip(url), config) as State | undefined;
  assert.ok(st, 'unresolved: ' + url);
  const path: string[] = [];
  let r = st.routes[st.routes.length - 1];
  path.push(r.name);
  while (r.state) { r = r.state.routes[r.state.routes.length - 1]; path.push(r.name); }
  return { name: r.name, params: r.params, path };
}

let passed = 0;
function test(name: string, fn: () => void) {
  try { fn(); passed++; } catch (e) { console.error('FAIL', name); throw e; }
}

// Push URLs from the Rewards / Spin / Central services.
const push: [string, string, Record<string, unknown>?][] = [
  ['barakat://pages/rewards', 'Rewards'],
  ['barakat://rewards', 'Rewards'],
  ['barakat://spin', 'Spin'],
  ['barakat://products/x', 'Product', { handle: 'x' }],
  ['barakat://collections/y', 'Shop', { collection: 'y' }],
  ['barakat://account/orders/123', 'OrderTrack', { order: '123' }],
  ['barakat://legal/privacy', 'Legal', { doc: 'privacy' }],
  ['barakat://book/B101', 'Booking', { branch: 'B101' }],
  ['barakat://lens-try-on/colored-contact-lenses-lensme-honey', 'LensTryOn', { handle: 'colored-contact-lenses-lensme-honey' }],
  ['barakat://try-in-branch', 'TryInBranch'],
  ['barakat://assistant', 'Assistant'],
  ['barakat://me/settings', 'Me', { page: 'settings' }],
  ['barakat://me/orders', 'Me', { page: 'orders' }],
  ['barakat://photo-search', 'PhotoSearch'],
  // 2.6.0: try-on and branches are full-screen routes (they were tabs until 2.5).
  ['barakat://try-on', 'TryOn'],
  ['barakat://try-on/selfie-sl2927-59', 'TryOn', { handle: 'selfie-sl2927-59' }],
  ['barakat://pages/branches', 'Branches'],
];
for (const [url, name, params] of push) {
  test('push ' + url, () => {
    const r = resolve(url);
    assert.equal(r.name, name, url);
    if (params) for (const [k, v] of Object.entries(params)) assert.equal(r.params?.[k], v, url + ' ' + k);
  });
}

// Every configured screen path resolves to its own screen (optional params filled, required params given a value).
function walk(screens: Record<string, unknown>, out: [string, string][]) {
  for (const [name, v] of Object.entries(screens)) {
    if (typeof v === 'string') out.push([name, v]);
    else if (v && typeof v === 'object') {
      const o = v as { path?: string; alias?: (string | { path: string })[]; screens?: Record<string, unknown> };
      if (o.path) out.push([name, o.path]);
      for (const a of o.alias ?? []) out.push([name, typeof a === 'string' ? a : a.path]);
      if (o.screens) walk(o.screens, out);
    }
  }
}
const all: [string, string][] = [];
walk((linking.config as { screens: Record<string, unknown> }).screens, all);
assert.ok(all.length >= 25, 'expected all screens in linking config, got ' + all.length);
for (const [name, pattern] of all) {
  const filled = pattern.split('/').map((seg) => (seg.startsWith(':') ? (seg.endsWith('?') ? '' : 'v1') : seg)).filter(Boolean).join('/');
  for (const prefix of ['barakat://', 'https://barakatoptical.com.sa/', 'https://www.barakatoptical.com.sa/']) {
    test(`${name} via ${prefix}${filled}`, () => assert.equal(resolve(prefix + filled).name, name, prefix + filled));
  }
}

// Website links shared from the store open the same page.
test('website collection with encoded handle', () => {
  const r = resolve('https://barakatoptical.com.sa/collections/sunglasses%20all');
  assert.equal(r.name, 'Shop');
  assert.equal(r.params?.collection, 'sunglasses all');
});
test('Tabs nesting for Shop', () => assert.deepEqual(resolve('barakat://collections/y').path, ['Tabs', 'Shop']));

// Antique AlBarakat: the website page /pages/classics opens the Antique landing (Shop on the classic collection).
test('pages/classics rewrite', () => {
  assert.equal(rewritePath('pages/classics'), 'collections/classic');
  assert.equal(rewritePath('/pages/classics/?utm_source=x'), 'collections/classic?utm_source=x');
  assert.equal(rewritePath('pages/branches'), 'pages/branches');
});
test('website /pages/classics opens the Antique landing', () => {
  for (const url of ['https://barakatoptical.com.sa/pages/classics', 'barakat://pages/classics']) {
    const st = linking.getStateFromPath!(strip(url), config as never) as State | undefined;
    assert.ok(st, 'unresolved: ' + url);
    let r = st.routes[st.routes.length - 1];
    const path = [r.name];
    while (r.state) { r = r.state.routes[r.state.routes.length - 1]; path.push(r.name); }
    assert.deepEqual(path, ['Tabs', 'Shop']);
    assert.deepEqual(r.params, { collection: 'classic' });
  }
});

console.log(`linking: ${passed} tests passed`);
