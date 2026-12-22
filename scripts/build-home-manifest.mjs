#!/usr/bin/env node
// Converts the live theme's templates/index.json into the app home manifest (src/home/types.ts, contract v1).
// Usage:
//   node scripts/build-home-manifest.mjs <path/to/templates/index.json> [--sale-ends ISO] [--poster URL] [--updated ISO]
// Prints the manifest JSON on stdout. Paste it as the body of the Shopify page "app-home" (docs/app-home.json).
// Mapping (docs/REDESIGN-PLAN.md 4.3): slider -> hero (first slider with active slides) / banner (later sliders),
// bo-eoy-sale -> video, barakat-home-path -> tiles, featured-collection -> rail, brands-list / barakat-google-reviews /
// branch-locator / bo-eyetest-cta / bo-insurance-cta -> builtin. Disabled sections and blocks are skipped.
// App-only builtins are added: quickActions + personal after the tiles, promises before the brands.
import { readFileSync } from 'node:fs';

const FILES = 'https://cdn.shopify.com/s/files/1/0620/6888/3755/files/';
const HERO_RATIO = 1.25;
const BANNER_RATIO = 7.97; // the live slim banner is 2048x257; slider settings do not carry the size
const VIDEO_RATIO = 1; // the live sale video is 720x720

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const file = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!file) { console.error('usage: node scripts/build-home-manifest.mjs <templates/index.json> [--sale-ends ISO] [--poster URL] [--updated ISO]'); process.exit(2); }
const saleEnds = opt('--sale-ends');
const posterOpt = opt('--poster');
const updatedAt = opt('--updated') ?? new Date().toISOString();

const raw = readFileSync(file, 'utf8').replace(/^﻿?\s*\/\*[\s\S]*?\*\//, '');
const tpl = JSON.parse(raw);

// ---- helpers --------------------------------------------------------------------------------------------------
const both = (s) => ({ ar: s, en: s });
const l10n = (ar, en) => ({ ar: ar || en || '', en: en || ar || '' });
const sized = (url, w) => (url ? `${url}${url.includes('?') ? '&' : '?'}width=${w}` : url);
/** shopify://shop_images/x.png -> CDN URL; https URLs pass through. */
const img = (ref) => {
  if (!ref || typeof ref !== 'string') return '';
  if (ref.startsWith('shopify://shop_images/')) return FILES + encodeURI(ref.slice('shopify://shop_images/'.length));
  return ref.startsWith('https://') ? ref : '';
};
/** Theme link -> app Link. Unknown pages become "no link" (the app never opens arbitrary web pages from here). */
function link(href, title) {
  if (!href) return {};
  const h = String(href).replace(/^shopify:\/\//, '/').replace(/^https:\/\/[^/]+/, '').split('#')[0];
  const [path] = h.split('?');
  const seg = path.split('/').filter(Boolean);
  const t = title ? { title } : {};
  if (seg[0] === 'collections' && seg[1]) return { collection: seg[1], ...t };
  if (seg[0] === 'products' && seg[1]) return { product: seg[1], ...t };
  if (seg[0] === 'pages') {
    if (seg[1] === 'eye-test') return { screen: 'Booking' };
    if (seg[1] === 'insurance-check') return { screen: 'Insurance' };
    if (seg[1] === 'branches' || seg[1] === 'store-locator') return { screen: 'Branches' };
    if (seg[1] === 'rewards') return { screen: 'Rewards' };
  }
  return {};
}
const active = (o) => o && !o.disabled;
const blocks = (s) => (s.block_order ?? Object.keys(s.blocks ?? {})).map((k) => [k, s.blocks?.[k]]).filter(([, b]) => active(b));
const window = (extra) => (saleEnds && extra ? { endsAt: saleEnds } : {});
const strip = (html) => String(html ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Arabic labels for hero slides (the theme only carries English titles for most slides).
const HERO_AR = {
  'end-of-year-sale': 'تخفيضات نهاية العام حتى 70%',
  'new-arrivals-all-collections': 'وصل حديثًا',
  'gamer-vision-blue-light-gaming-glasses': 'نظارات اللاعبين',
  Booking: 'فحص نظر مجاني',
};
// English for rails: the theme has Arabic headings only. Used when the Arabic still matches; otherwise the Arabic
// text is reused for English and a warning is printed (translate it in the page before pasting).
const RAIL_EN = {
  'sunglasses-all-brands': [['نظارات شمسية حضورك تحت الشمس', 'Sunglasses for your presence in the sun'], ['تصفّح إطارات شمسية مختارة من أشهر العلامات', 'Browse selected sunglasses from top brands']],
  'eyeglasses-all-brands': [['نظارات طبية بإطلالة تناسبك', 'Eyeglasses that suit your look'], ['إطارات مختارة تجمع الراحة والأناقة لكل يوم', 'Selected frames that combine comfort and style for every day']],
  'new-arrivals-all-collections': [['وصل حديثًا', 'New arrivals'], ['اكتشف اختيارات الموسم الجديدة من بركات', 'Discover the new season picks from Barakat']],
  'kids-collections-all-eyeglasses-and-sunglasses': [['إطارات مميزة للصغار', 'Standout frames for little ones'], ['راحة وثبات وتصاميم مرحة لأيام مليئة بالحركة', 'Comfort, stability and playful designs for active days']],
  'gamer-vision-blue-light-gaming-glasses': [['جهّز نظرتك للجولة القادمة', 'Get ready for the next round'], ['عدسات برتقالية مصممة لتعكس الضوء الأزرق', 'Orange lenses designed to reflect blue light']],
  'accessories-1': [['إكسسوارات تكمل أناقتك', 'Accessories that complete your style'], ['تفاصيل عملية تضيف لمسة من الأناقة إلى إطاراتك', 'Practical details that add a touch of style to your frames']],
  'contact-lenses': [['', 'Contact lenses'], ['', '']],
};
const enFor = (handle, i, ar) => {
  const k = RAIL_EN[handle]?.[i];
  if (k && k[0] === ar) return k[1];
  if (ar) console.error(`warn: no English for "${ar}" (${handle}); Arabic reused`);
  return ar;
};
// barakat-home-path has no settings: its five tiles are fixed in the theme code (same as the app's TILES).
const TILES = [
  ['eyeglasses', 'نظارات طبية', 'Eyeglasses', 'barakat-home-optical-model.jpg?v=1791277860', 'eyeglasses-all-brands'],
  ['sunglasses', 'نظارات شمسية', 'Sunglasses', 'barakat-home-sunglasses-model.jpg?v=1791277866', 'sunglasses-all-brands'],
  ['gamer', 'نظارات اللاعبين', 'Gamer glasses', 'barakat-gamer-homepage-mobile.png?v=1791284532', 'gamer-vision-blue-light-gaming-glasses'],
  ['kids', 'أطفال', 'Kids', 'barakat-home-kids-model.jpg?v=1791277872', 'kids-collections-all-eyeglasses-and-sunglasses'],
  ['contactLenses', 'عدسات لاصقة', 'Contact lenses', 'barakat-home-contacts-model.jpg?v=1791277877', 'contact-lenses'],
];
// Stable slide ids for known links (same keys as siteData HERO), so renderers can keep per-slide state.
const SLIDE_ID = { 'end-of-year-sale': 'sale', 'new-arrivals-all-collections': 'new', Booking: 'eye', 'gamer-vision-blue-light-gaming-glasses': 'gamer' };
const BUILTIN = {
  'brands-list': 'brands',
  'barakat-google-reviews': 'reviews',
  'branch-locator': 'branches',
  'bo-eyetest-cta': 'eyeTest',
  'bo-insurance-cta': 'insurance',
};

// ---- conversion -----------------------------------------------------------------------------------------------
const out = [];
const ids = new Set();
const push = (s) => { let id = s.id, n = 2; while (ids.has(id)) id = `${s.id}-${n++}`; ids.add(id); out.push({ ...s, id }); };
let heroDone = false;
let heroFirst = null;
let promisesAdded = false;
const skipped = [];

for (const key of tpl.order ?? Object.keys(tpl.sections ?? {})) {
  const s = tpl.sections?.[key];
  if (!active(s)) continue;
  const st = s.settings ?? {};
  switch (s.type) {
    case 'slider': {
      const live = blocks(s).filter(([, b]) => b.type === 'slider_item');
      if (!live.length) break;
      if (!heroDone) {
        heroDone = true;
        const slides = live.map(([bk, b]) => {
          const x = b.settings ?? {};
          const ar = img(x.mb_background || x.background);
          const en = img(x.background_en_mobile_url) || ar;
          const ln = link(x.image_link || x.button_link);
          const hk = ln.collection ?? ln.screen ?? '';
          const isSale = /end-of-year|sale/.test(hk);
          return {
            id: SLIDE_ID[hk] ?? (isSale ? 'sale' : (hk ? slug(hk) : bk.replace(/^slider_item_/, ''))),
            image: { ar: sized(ar, 1080), en: sized(en, 1080) },
            ratio: HERO_RATIO,
            link: ln,
            label: l10n(x.title || HERO_AR[hk] || '', x.title_en || ''),
            ...window(isSale),
          };
        }).filter((x) => x.image.ar);
        heroFirst = slides[0]?.image ?? null;
        push({ type: 'hero', id: 'hero', slides });
      } else {
        for (const [bk, b] of live) {
          const x = b.settings ?? {};
          const ar = img(x.mb_background || x.background);
          if (!ar) continue;
          const en = img(x.background_en_mobile_url) || ar;
          const ln = link(x.image_link || x.button_link);
          push({ type: 'banner', id: `banner-${bk.replace(/^slider_item_/, '')}`, image: { ar: sized(ar, 1080), en: sized(en, 1080) }, ratio: BANNER_RATIO, ...(Object.keys(ln).length ? { link: ln } : {}) });
        }
      }
      break;
    }
    case 'bo-eoy-sale': {
      const v = l10n(st.video_mobile_ar, st.video_mobile_en);
      if (!v.ar) { skipped.push(`${key} (no video)`); break; }
      const low = (u) => (/\.HD-720p-1\.6Mbps-(\d+)\.mp4$/.test(u) ? u.replace(/\.HD-720p-1\.6Mbps-(\d+)\.mp4$/, '.SD-480p-0.9Mbps-$1.mp4') : '');
      const vl = { ar: low(v.ar), en: low(v.en) };
      const poster = posterOpt ? both(posterOpt) : heroFirst;
      if (!poster) { skipped.push(`${key} (no poster: pass --poster)`); break; }
      const tabs = blocks(s).filter(([, b]) => b.type === 'tab' && b.settings?.collection)
        .map(([, b]) => ({ label: l10n(b.settings.label_ar, b.settings.label_en), collection: b.settings.collection }));
      const cl = link(st.btn_link);
      push({
        type: 'video', id: 'sale-video',
        video: v, ...(vl.ar && vl.en ? { videoLow: vl } : {}),
        poster, ratio: VIDEO_RATIO,
        heading: l10n(st.heading_ar, st.heading_en),
        ...(st.sub_ar || st.sub_en ? { sub: l10n(st.sub_ar, st.sub_en) } : {}),
        ...(st.btn_ar || st.btn_en ? { cta: { label: l10n(st.btn_ar, st.btn_en), link: cl } } : {}),
        ...(tabs.length ? { tabs } : {}),
        ...(Number(st.count) > 0 ? { count: Number(st.count) } : {}),
        ...window(true),
      });
      break;
    }
    case 'barakat-home-path':
      push({
        type: 'tiles', id: 'tiles',
        items: TILES.map(([k, ar, en, f, col]) => ({ key: k, label: { ar, en }, image: sized(FILES + f, 600), link: { collection: col } })),
      });
      push({ type: 'builtin', id: 'quick-actions', key: 'quickActions' });
      push({ type: 'builtin', id: 'personal', key: 'personal' });
      break;
    case 'featured-collection': {
      const col = st.collection;
      if (!col) break;
      const tAr = strip(st.heading), sAr = strip(st.subheading);
      push({
        type: 'rail', id: `rail-${col}`, collection: col,
        title: { ar: tAr || enFor(col, 0, ''), en: enFor(col, 0, tAr) },
        ...(sAr ? { sub: { ar: sAr, en: enFor(col, 1, sAr) } } : {}),
        ...(/new-arrivals/.test(col) ? { sort: 'new' } : {}),
      });
      break;
    }
    default: {
      const k = BUILTIN[s.type];
      if (!k) { skipped.push(`${key} (${s.type})`); break; }
      if (!promisesAdded && (k === 'brands' || k === 'reviews')) { promisesAdded = true; push({ type: 'builtin', id: 'promises', key: 'promises' }); }
      push({ type: 'builtin', id: k === 'eyeTest' ? 'eye-test' : k, key: k });
    }
  }
}
if (!promisesAdded) push({ type: 'builtin', id: 'promises', key: 'promises' });

if (skipped.length) console.error(`skipped: ${skipped.join(', ')}`);
process.stdout.write(`${JSON.stringify({ version: 1, updatedAt, sections: out }, null, 2)}\n`);
