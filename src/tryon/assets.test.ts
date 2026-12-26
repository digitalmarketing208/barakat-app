import { manifestUrl, parseEntry, templeBox, tryOnAsset } from './assets';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } };
const spec = { w: 1000, h: 330, widthMm: 140, heightMm: 46.2, cxFrac: 0.5, cyFrac: 0.5, bridgeUnderMm: 6, hingeUpMm: 10, hingeXMm: 68, centreOffMm: 0, temple: { w: 700, h: 40, lengthMm: 100, heightMm: 6, attachFrac: 0.5 } };

const a = parseEntry('https://cdn.example.com/tryon/', { front: 'a-f.webp', temple: 'a-t.webp', spec, lens: { kind: 'tint' } })!;
ok(a.front === 'https://cdn.example.com/tryon/a-f.webp' && a.temple === 'https://cdn.example.com/tryon/a-t.webp' && a.tinted, 'urls joined');
ok(parseEntry('https://x.y', { front: 'a.webp', spec: { ...spec, widthMm: 900 } }) === null, 'absurd width rejected');
ok(parseEntry('https://x.y', { front: 'a.webp', spec: { ...spec, cxFrac: 'no' } }) === null, 'non-numeric rejected');
ok(parseEntry('https://x.y', undefined) === null, 'missing entry');
const noT = parseEntry('https://x.y', { front: 'a.webp', spec })!;
ok(noT.temple === null && noT.spec.temple === undefined, 'no arm file: no arm layer');
const shop = 'https://cdn.shopify.com/s/files/1/0620/6888/3755/files/tryon-app-manifest.json?v=1797938269';
ok(manifestUrl(shop) === shop && manifestUrl('https://x.y/tryon/') === 'https://x.y/tryon/manifest.json', 'manifest file URL used as is');
const sAbs = parseEntry(shop, { front: 'https://cdn.shopify.com/s/files/1/a-f.webp?v=1', temple: 'a-t.webp', spec, mm: [49, 18, 135] })!;
ok(sAbs.front === 'https://cdn.shopify.com/s/files/1/a-f.webp?v=1' && sAbs.temple === 'https://cdn.shopify.com/s/files/1/0620/6888/3755/files/a-t.webp' && sAbs.mm!.join() === '49,18,135', 'absolute URLs kept, relative next to the manifest, mm kept');
const b = templeBox(spec, 1, 280)!;
ok(Math.abs(b.left - (70 + 68) * 2) < 1e-6 && Math.abs(b.height - 12) < 1e-6 && Math.abs(b.top - ((23.1 - 10) * 2 - 6)) < 1e-6, 'arm box in frame pixels');
(async () => {
  ok((await tryOnAsset('x', undefined)) === null && (await tryOnAsset('x', 'http://insecure.example')) === null, 'no base / http: no asset');
  if (fail) process.exit(1);
  console.log('tryon assets ok');
})();
