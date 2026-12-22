// Run: npx tsx src/country/uae.test.ts
// UAE-readiness fixes: per-country mobiles / addresses, callback schemes, deep-link domains, time zone,
// wishlist merge on load, and the lens add-on variant page size in the product-page query.
let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };

async function main() {
  delete process.env.EXPO_PUBLIC_SHOPIFY_DOMAIN;
  process.env.EXPO_PUBLIC_SHOPIFY_AE_DOMAIN = 'barakatoptical.ae';
  process.env.EXPO_PUBLIC_SHOPIFY_AE_STOREFRONT_TOKEN = 'ae-public-token';
  const cfg = await import('../config');
  const { normalizeMobileFor } = await import('./phone');
  const { displayMobile, normalizeSaMobile } = await import('../central/phone');
  const addr = await import('../address/types');
  const { buildSchemes } = await import('../../app.config');
  const { storePrefixes } = await import('../linking');
  const { applyToggles, mergeRecent } = await import('../listMerge');

  // --- mobiles ---
  ok(normalizeMobileFor('SA', null) === null && normalizeMobileFor('AE', '') === null, 'empty mobile -> null');
  ok(normalizeMobileFor('AE', '‎+971 (50) 123-4567') === '971501234567', 'AE mobile with bidi mark / brackets');
  ok(normalizeMobileFor('SA', '9660551234567') === '966551234567', 'SA 966 + leading 0');
  for (const m of ['0551234567', '+966551234567', '00966551234567', '٠٥٥١٢٣٤٥٦٧', '055.123.4567', '551234567', '0412345678', 'abc']) {
    ok(normalizeMobileFor('SA', m) === normalizeSaMobile(m), `SA parity with normalizeSaMobile: ${m}`);
  }
  ok(displayMobile('971501234567', 'AE') === '050 123 4567', 'AE display');
  ok(displayMobile('966551234567') === '055 123 4567', 'SA display unchanged');

  // --- addresses ---
  const base = { ...addr.emptyAddress(), fullName: 'Sara Ali', mobile: '0501234567', city: 'Dubai', district: 'Marina', street: 'King St' };
  ok(Object.keys(addr.validateAddress(base, 'AE')).length === 0, 'AE address valid without building / postal code');
  ok(!!addr.validateAddress(base).buildingNo && !!addr.validateAddress(base).postalCode, 'SA still requires building + postal code');
  ok(addr.validateAddress({ ...base, mobile: '+966551234567' }, 'AE').mobile === 'invalid', 'Saudi mobile rejected for AE');
  const ae = addr.toShopifyAddress(base, 'AE');
  ok(ae.country === 'AE' && ae.countryCode === 'AE' && ae.phone === '+971501234567' && ae.address1 === 'King St', 'AE Shopify address');
  const sa = addr.toShopifyAddress({ ...base, mobile: '0551234567', buildingNo: '1234', postalCode: '12345' });
  ok(sa.country === 'SA' && sa.phone === '+966551234567' && sa.address1 === 'King St, building 1234', 'SA Shopify address unchanged');
  ok(addr.fromShopifyAddress({ phone: '+971501234567' }, 'AE').mobile === '0501234567', 'AE address round trip mobile');

  // --- callback schemes (app.config.ts) ---
  const saOnly = ['barakat', 'shop.62068883755.app'];
  ok(buildSchemes(saOnly, '').join() === saOnly.join(), 'no AE id: schemes unchanged');
  ok(buildSchemes(saOnly, ' 7788 ').join() === [...saOnly, 'shop.7788.app'].join(), 'AE id adds shop.<id>.app');
  ok(buildSchemes([...saOnly, 'shop.7788.app'], '7788').length === 3, 'no duplicate scheme');

  // --- deep-link prefixes ---
  const pre = storePrefixes();
  ok(pre[0] === 'https://barakatoptical.com.sa' && pre.includes('https://www.barakatoptical.com.sa'), 'Saudi domain first');
  ok(pre.includes('https://barakatoptical.ae') && pre.includes('https://www.barakatoptical.ae'), 'UAE domain accepted');
  ok(!storePrefixes({ ...cfg.STORES, AE: { ...cfg.STORES.AE, enabled: false } }).some((p) => p.includes('.ae')), 'disabled UAE store adds no prefix');

  // --- time zone / per-store keys ---
  ok(cfg.storeTimeZone('SA') === 'Asia/Riyadh' && cfg.storeTimeZone('AE') === 'Asia/Dubai', 'time zone per country');
  ok(cfg.storeKey('cartNote', 'SA') === 'cartNote' && cfg.storeKey('cartNote', 'AE') === 'AE:cartNote', 'cart note key per store');

  // --- wishlist / recent merge ---
  ok(applyToggles(['a', 'b'], ['c']).join() === 'c,a,b', 'early heart added on top of saved list');
  ok(applyToggles(['a', 'b'], ['a']).join() === 'b', 'early un-heart removes saved item');
  ok(applyToggles(['a'], ['c', 'c']).join() === 'a', 'double tap cancels out');
  ok(mergeRecent(['x', 'a'], ['a', 'b']).join() === 'x,a,b', 'recent merge keeps early views first');

  // --- product-page query: lens add-ons ask for few variants, the main product keeps 250 ---
  const { productPageQuery, ADDON_VARIANTS } = await import('../product/api');
  const q = productPageQuery(2, 1);
  const a0 = q.slice(q.indexOf('a0: product'), q.indexOf('a1: product'));
  ok(a0.includes(`variants(first: ${ADDON_VARIANTS})`) && !a0.includes('variants(first: 250)'), 'add-on variants lowered');
  ok(q.slice(0, q.indexOf('a0: product')).includes('variants(first: 250)') && a0.includes('hasNextPage'), 'main keeps 250, add-on keeps paging fallback');

  if (fail) { console.error(`${fail} failed`); process.exit(1); }
}
main().catch((e) => { console.error(e); process.exit(1); });
