// 2.6.0: the try-on is ON by default and reads the Shopify Files manifest.
import assert from 'node:assert/strict';
import { LENS_TRYON, TRYON_ASSETS_URL, TRYON_MANIFEST_DEFAULT, TRYON_V2 } from '../config';
import { handlesOf } from './index';
import { manifestUrl } from './assets';
import { mmOf } from '../shopify';
import { swatchOf } from '../kit/swatch';

assert.equal(TRYON_V2, true, 'frame try-on is on by default');
assert.equal(LENS_TRYON, true, 'coloured-lens try-on is on by default');
assert.equal(TRYON_ASSETS_URL, TRYON_MANIFEST_DEFAULT);
assert.match(manifestUrl(TRYON_ASSETS_URL), /^https:\/\/cdn\.shopify\.com\/.+\/tryon-manifest\.json\?v=\d+$/);

const spec = { w: 1000, h: 400, widthMm: 140 };
assert.deepEqual(handlesOf({ a: { front: 'https://x/a.webp', spec }, b: { spec }, c: null, d: { front: 1, spec }, 'selfie-إصدار-أسود': { front: 'https://x/s.webp', spec } }), ['a', 'selfie-إصدار-أسود']);
assert.deepEqual(handlesOf(null), []);
assert.deepEqual(handlesOf('nope'), []);

assert.deepEqual(mmOf({ value: '47' }, { value: '21 mm' }, { value: '148.0' }), [47, 21, 148]);
assert.equal(mmOf({ value: '47' }, null, { value: '148' }), undefined);
assert.equal(mmOf({ value: '0' }, { value: '21' }, { value: '148' }), undefined);

assert.equal(swatchOf('Black (BK-C1)'), '#111111');
assert.equal(swatchOf('أسود'), '#111111');
assert.equal(swatchOf('C7'), null);
console.log('tryon index: ok');
