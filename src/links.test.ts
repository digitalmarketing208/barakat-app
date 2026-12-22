// Run: npx tsx src/links.test.ts   (react-native is mocked; checks the map-link allowlist)
import assert from 'node:assert/strict';
import Module from 'node:module';

const opened: string[] = [];
const mocks: Record<string, unknown> = {
  'react-native': { Platform: { OS: 'android' }, Linking: { openURL: async (u: string) => { opened.push(u); } } },
  './config': { CONTACT: { whatsapp: '966', hotline: '800', email: 'a@b.c' } },
};
type Loader = (req: string, parent: unknown, isMain: boolean) => unknown;
const M = Module as unknown as { _load: Loader };
const orig = M._load;
M._load = function (req, parent, isMain) { return req in mocks ? mocks[req] : orig.call(this, req, parent, isMain); };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { isSafeMapUrl, openPlace } = require('./links') as typeof import('./links');

for (const u of [
  'https://www.google.com/maps/place/Barakat/@24.7,46.6,17z', 'https://google.com/maps?cid=123', 'https://maps.google.com/?q=1,2',
  'https://goo.gl/maps/abc', 'https://maps.app.goo.gl/xyz', 'https://maps.apple.com/?q=x', 'https://waze.com/ul?ll=1,2', 'https://www.waze.com/ul?ll=1,2',
]) assert.equal(isSafeMapUrl(u), true, u);
for (const u of [
  'http://maps.google.com/?q=1', 'javascript:alert(1)', 'https://evil.com/maps', 'https://google.com.evil.com/maps', 'https://www.google.com/search?q=x',
  'https://goo.gl/abc', 'https://maps.google.com@evil.com/', 'intent://maps.google.com', 'https://evil.com/?https://maps.google.com', '', 'tel:123',
]) assert.equal(isSafeMapUrl(u), false, u);

void openPlace({ lat: 1, lng: 2, maps: 'https://evil.com/x' });
void openPlace({ lat: 1, lng: 2, maps: 'https://maps.app.goo.gl/ok' });
void openPlace({ lat: NaN, lng: 2, maps: '' });
assert.deepEqual(opened, ['https://www.google.com/maps/dir/?api=1&destination=1,2', 'https://maps.app.goo.gl/ok']);
console.log('links tests passed');
