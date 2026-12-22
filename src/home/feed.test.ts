// Run: npx tsx src/home/feed.test.ts
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cacheRead, cacheWrite } from '../offline';
import {
  __resetHomeForTests, applyHomePage, bundledHome, getHome, homeCacheKey, homeMeta, initHome, isAllowedMedia,
  nextHomeBoundary, refreshHome, validateHome, visibleSections,
} from './feed';
import type { HomeManifest } from './types';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };
const T = (s: string) => Date.parse(s);
const D = 'barakatoptical.com.sa';
const CDN = 'https://cdn.shopify.com/s/files/1/0620/6888/3755/files/';
const img = (n: string) => ({ ar: `${CDN}${n}-ar.jpg`, en: `${CDN}${n}-en.jpg` });

const raw = {
  version: 1, updatedAt: '2026-11-29T12:00:00+03:00',
  sections: [
    { type: 'hero', id: 'hero', slides: [
      { id: 'sale', image: img('sale'), link: { collection: 'end-of-year-sale' }, label: { ar: 'تخفيضات', en: 'Sale' }, endsAt: '2027-01-10T23:59:59+03:00' },
      { id: 'new', image: img('new'), link: { collection: 'new-arrivals-all-collections' }, label: 'New' },
      { id: 'evil', image: { ar: 'https://evil.example.com/a.jpg', en: `${CDN}x.jpg` }, link: {}, label: 'x' },
    ] },
    { type: 'video', id: 'v', video: { ar: 'https://cdn.shopify.com/videos/c/vp/a/a.mp4', en: 'https://cdn.shopify.com/videos/c/vp/a/a.mp4' },
      poster: img('poster'), ratio: 1, heading: { ar: 'ح', en: 'H' }, tabs: [{ label: 'All', collection: 'eoy-sale-featured' }, { label: 'Bad', collection: '../x' }],
      count: 20, startsAt: '2026-11-20T00:00:00+03:00', endsAt: '2027-01-10T23:59:59+03:00' },
    { type: 'carousel3d', id: 'future' },
    { type: 'builtin', id: 'nope', key: 'spinWheel' },
    { type: 'rail', id: 'r1', collection: 'sunglasses-all-brands', title: { ar: 'شمسية', en: 'Sunglasses' }, sort: 'new' },
    { type: 'rail', id: 'r1', collection: 'eyeglasses-all-brands', title: { ar: 'طبية', en: 'Eyeglasses' } },
    { type: 'banner', id: 'b-http', image: { ar: 'http://cdn.shopify.com/a.png', en: 'http://cdn.shopify.com/a.png' }, ratio: 8 },
    { type: 'banner', id: 'b-own', image: { ar: `https://${D}/cdn/shop/files/a.png`, en: `https://www.${D}/cdn/shop/files/a.png` }, ratio: 8 },
    { type: 'banner', id: 'b-trick', image: { ar: `https://${D}.evil.com/a.png`, en: `https://${D}.evil.com/a.png` }, ratio: 8 },
    { type: 'builtin', id: 'ins', key: 'insurance' },
    { type: 'video', id: 'bad-date', video: img('v'), poster: img('p'), ratio: 1, heading: 'h', endsAt: '2027-01-10' },
  ],
};

// ---- valid manifest / skipping ---------------------------------------------------------------------------------
const m = validateHome(raw, D)!;
ok(!!m && m.version === 1 && m.updatedAt === raw.updatedAt, 'valid manifest accepted');
ok(m.sections.map((s) => s.type).join(',') === 'hero,video,rail,rail,banner,builtin', 'order kept; unknown type, unknown builtin key, bad media and bad date skipped');
ok(!m.sections.some((s) => s.id === 'future' || s.id === 'nope'), 'unknown section type and builtin key skipped');
ok(m.sections[3].id === 'r1-2', 'duplicate ids made unique');
const hero = m.sections[0];
ok(hero.type === 'hero' && hero.slides.length === 2 && hero.slides[0].ratio === 1.25, 'non-Shopify slide dropped, default ratio applied');
ok(hero.type === 'hero' && hero.slides[1].label.ar === 'New' && hero.slides[1].label.en === 'New', 'plain string -> both languages');
const vid = m.sections[1];
ok(vid.type === 'video' && vid.tabs?.length === 1 && vid.count === 20, 'invalid tab handle dropped');
ok(m.sections.some((s) => s.id === 'b-own') && !m.sections.some((s) => s.id === 'b-http' || s.id === 'b-trick'), 'store domain allowed; http and look-alike hosts dropped');
ok(validateHome({ version: 2, sections: [] }, D) === null && validateHome('x', D) === null && validateHome({ version: 1 }, D) === null, 'not a v1 manifest -> null');
ok(!isAllowedMedia('https://evil.com/cdn.shopify.com/a.png', D) && !isAllowedMedia('https://cdn.shopify.com@evil.com/a.png', D) && isAllowedMedia('https://cdn.shopify.com/x', D), 'media host check');

// ---- dates -----------------------------------------------------------------------------------------------------
const types = (now: number) => visibleSections(m, now).map((s) => (s.type === 'hero' ? `hero${s.slides.length}` : s.type)).join(',');
ok(types(T('2026-11-29T12:00:00+03:00')) === 'hero2,video,rail,rail,banner,builtin', 'inside window: shown');
ok(types(T('2026-11-10T12:00:00+03:00')) === 'hero2,rail,rail,banner,builtin', 'before startsAt: video hidden');
ok(types(T('2027-01-10T23:59:59+03:00')) === 'hero1,rail,rail,banner,builtin', 'at endsAt (exclusive): sale slide and video hidden');
ok(nextHomeBoundary(m, T('2026-11-10T00:00:00+03:00')) === T('2026-11-20T00:00:00+03:00'), 'next boundary = next start');

// ---- bundled default (live homepage snapshot) --------------------------------------------------------------------
const b = bundledHome();
const bt = b.sections;
const bHero = bt.find((s) => s.type === 'hero');
const bVid = bt.find((s) => s.type === 'video');
ok(bt[0].type === 'hero' && bt[1].type === 'video' && bt[2].type === 'tiles', 'default order: hero, sale video, tiles');
ok(bHero?.type === 'hero' && bHero.slides.length === 4 && bHero.slides[0].id === 'sale', 'default hero: 4 slides, sale first');
ok(bHero?.type === 'hero' && bHero.slides.every((s) => !/barakat-en-.*-mobile\.jpg/.test(s.image.en)), 'English hero uses -v2 files');
ok(bVid?.type === 'video' && bVid.tabs?.length === 6 && !!bVid.videoLow && /720p/.test(bVid.video.ar) && /480p/.test(bVid.videoLow.ar), 'default video: 720p + 480p, 6 tabs');
ok(bt.filter((s) => s.type === 'rail').map((s) => (s.type === 'rail' ? s.collection : '')).join(',') ===
  'sunglasses-all-brands,eyeglasses-all-brands,new-arrivals-all-collections,kids-collections-all-eyeglasses-and-sunglasses,gamer-vision-blue-light-gaming-glasses,accessories-1', 'default rails in live order');
ok(bt.some((s) => s.type === 'builtin' && s.key === 'insurance'), 'default has insurance call-to-action');
ok(bt.length === (validateHome(JSON.parse(JSON.stringify(b)), D)?.sections.length ?? -1), 'default survives re-validation');

// ---- strict collections (WP-B): the manifest never gains collections it did not name ------------------------------
ok(bVid?.type === 'video' && bVid.posterFit === 'cover' && bVid.ratio === 1.25, 'default sale video: box follows the 5:4 poster (cover, no bars)');
ok(bt.some((s) => s.type === 'rail' && /^new-arrivals/.test(s.collection) && s.title.ar === 'وصل حديثًا') && !JSON.stringify(b).includes('من بركات'), 'default has no "من بركات" brand wording');
const wanted = ['no-such-collection', 'empty-collection', 'unpublished-sale'];
const strictM = validateHome({ version: 1, updatedAt: '2026-11-29T12:00:00+03:00', sections: [
  { type: 'rail', id: 'rm', collection: wanted[0], title: 'Missing' },
  { type: 'rail', id: 're', collection: wanted[1], title: 'Empty' },
  { type: 'video', id: 'vs', video: img('v'), poster: img('p'), ratio: 1, heading: 'h', posterFit: 'weird',
    tabs: [{ label: 'All', collection: wanted[2] }] },
  { type: 'video', id: 'vn', video: img('v'), poster: img('p'), ratio: 1, heading: 'h', posterFit: 'contain' },
] }, D)!;
const handlesOf = (mm: HomeManifest) => mm.sections.flatMap((s) => (s.type === 'rail' ? [s.collection] : s.type === 'video' ? (s.tabs ?? []).map((t) => t.collection) : []));
ok(handlesOf(strictM).join(',') === wanted.join(','), 'missing, empty and unpublished collections are kept exactly as named (no fallback handles injected)');
const sv = strictM.sections.filter((s) => s.type === 'video');
ok(sv[0].type === 'video' && sv[0].posterFit === undefined && sv[1].type === 'video' && sv[1].posterFit === 'contain', 'posterFit: only cover/contain accepted');
ok(sv[1].type === 'video' && sv[1].tabs === undefined, 'video without tabs gets no injected tabs');
ok(validateHome({ version: 1, updatedAt: 'x', sections: [{ type: 'rail', id: 'x', title: 'No collection' }] }, D)?.sections.length === 0, 'rail without a collection is dropped, not defaulted');

// ---- loader ----------------------------------------------------------------------------------------------------
const run = async () => {
  ok(homeCacheKey('SA') !== homeCacheKey('AE'), 'cache key differs per store');

  // First launch, nothing cached, no network: bundled default, synchronously.
  __resetHomeForTests();
  initHome();
  ok(homeMeta().source === 'default' && getHome().sections.length === bt.length, 'first launch offline: bundled default synchronously');
  ok(await refreshHome({ fetchPage: async () => null }) === false && homeMeta().source === 'default', 'network failure keeps default');

  // Valid page.
  const body = `<p>${JSON.stringify(raw).replace(/"/g, '&quot;')}</p>`;
  ok(await refreshHome({ fetchPage: async () => ({ body }) }) && homeMeta().source === 'network' && getHome().sections.length === m.sections.length, 'page body (HTML-wrapped) applied');
  const saved = cacheRead<{ manifest: HomeManifest }>(homeCacheKey());
  ok(saved?.manifest.updatedAt === raw.updatedAt, 'good manifest cached under the store key');

  // Malformed JSON keeps the previous manifest.
  ok(await refreshHome({ fetchPage: async () => ({ body: '{"version":1,"sections":[' }) }) === false && getHome().updatedAt === raw.updatedAt, 'malformed JSON keeps previous manifest');
  ok(applyHomePage({ body: '{"version":9}' }) === false && getHome().updatedAt === raw.updatedAt, 'wrong version keeps previous manifest');

  // Restart: restored from cache.
  __resetHomeForTests();
  initHome();
  ok(homeMeta().source === 'cache' && getHome().updatedAt === raw.updatedAt, 'restart restores last good manifest from cache');

  // Page removed: bundled default, cache cleared.
  ok(await refreshHome({ fetchPage: async () => ({ body: null }) }) && homeMeta().source === 'default' && getHome().sections.length === bt.length, 'missing page -> bundled default');
  ok(cacheRead(homeCacheKey()) === null, 'missing page clears the cached manifest');

  // Corrupt cache entry falls back to default.
  cacheWrite(homeCacheKey(), { manifest: { version: 3 }, fetchedAt: 1 });
  __resetHomeForTests();
  initHome();
  ok(homeMeta().source === 'default', 'corrupt cache -> bundled default');

  // Build script on a minimal template (the live one is checked in the WP2 hand-off).
  const dir = mkdtempSync(join(tmpdir(), 'home-'));
  const tpl = join(dir, 'index.json');
  writeFileSync(tpl, `/* generated */${JSON.stringify({
    order: ['s', 'off', 'e', 'p', 'r', 'r2', 'ins'],
    sections: {
      s: { type: 'slider', settings: {}, block_order: ['a', 'b'], blocks: {
        a: { type: 'slider_item', settings: { mb_background: 'shopify://shop_images/eoy-ar.png', background_en_mobile_url: `${CDN}eoy-en-v2.png?v=1`, image_link: '/collections/end-of-year-sale', title_en: 'Sale' } },
        b: { type: 'slider_item', disabled: true, settings: { mb_background: 'shopify://shop_images/old.png' } } } },
      off: { type: 'featured-collection', disabled: true, settings: { collection: 'contact-lenses' } },
      e: { type: 'bo-eoy-sale', settings: { video_mobile_ar: 'https://cdn.shopify.com/videos/c/vp/x/x.HD-720p-1.6Mbps-1.mp4', video_mobile_en: 'https://cdn.shopify.com/videos/c/vp/x/x.HD-720p-1.6Mbps-1.mp4', heading_ar: 'ح', heading_en: 'H', btn_link: 'shopify://collections/end-of-year-sale', count: 20 },
        block_order: ['t'], blocks: { t: { type: 'tab', settings: { label_ar: 'الكل', label_en: 'All', collection: 'eoy-sale-featured' } } } },
      p: { type: 'barakat-home-path', settings: {} },
      r: { type: 'featured-collection', settings: { collection: 'sunglasses-all-brands', heading: 'نظارات شمسية حضورك تحت الشمس', subheading: '' } },
      r2: { type: 'featured-collection', settings: { collection: 'new-arrivals-all-collections', heading: 'وصل حديثًا' } },
      ins: { type: 'bo-insurance-cta', settings: {} },
    },
  })}`);
  const script = join(process.cwd(), 'scripts/build-home-manifest.mjs');
  if (existsSync(script)) {
    const out = JSON.parse(execFileSync('node', [script, tpl, '--sale-ends', '2027-01-10T23:59:59+03:00'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
    const v = validateHome(out, D)!;
    ok(v.sections.map((s) => s.type).join(',') === 'hero,video,tiles,builtin,builtin,rail,rail,builtin,builtin', 'script: mapping and order (disabled skipped, app builtins added)');
    const h = v.sections[0], vs = v.sections[1];
    ok(h.type === 'hero' && h.slides.length === 1 && h.slides[0].image.ar.startsWith(CDN) && h.slides[0].endsAt === '2027-01-10T23:59:59+03:00', 'script: hero slide from shop_images, sale end date');
    ok(vs.type === 'video' && /SD-480p/.test(vs.videoLow?.ar ?? '') && vs.tabs?.length === 1 && vs.cta === undefined, 'script: video low rendition and tabs');
    const r = v.sections.find((s) => s.type === 'rail' && s.collection === 'new-arrivals-all-collections');
    ok(r?.type === 'rail' && r.sort === 'new' && r.title.en === 'New arrivals', 'script: rail English title and sort');
  } else ok(false, 'script exists');

  console.log(fail ? `${fail} failed` : 'all passed');
  process.exit(fail ? 1 : 0);
};
void run();
