// Run: npx tsx src/country/country.test.ts
// Country config (SA + AE stores), per-store keys / cache separation, money formatting, country wording, mobiles.
let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };

async function main() {
  // The UAE store is configured through env vars read when config.ts loads, so set them before the dynamic import.
  delete process.env.EXPO_PUBLIC_SHOPIFY_DOMAIN;
  process.env.EXPO_PUBLIC_SHOPIFY_AE_DOMAIN = 'barakat-ae.myshopify.com';
  process.env.EXPO_PUBLIC_SHOPIFY_AE_STOREFRONT_TOKEN = 'ae-public-token';
  process.env.EXPO_PUBLIC_AE_WHATSAPP = '+971 50 000 0000';
  const cfg = await import('../config');
  const { STORES, SHOPIFY, CONTACT, SITE, activeCountry, setActiveCountry, enabledCountries, storeKey, cacheScope, suggestCountry, collectionAllowed, feature } = cfg;
  const { queryCacheKey, productCacheKey } = await import('./keys');
  const { currencyLabel, formatMoney, amountText, zero } = await import('./money');
  const { countryText, swapCurrency } = await import('./text');
  const { normalizeMobileFor } = await import('./phone');

  // --- config ---
  ok(STORES.SA.currency === 'SAR' && STORES.AE.currency === 'AED', 'currencies SAR / AED');
  ok(STORES.SA.phonePrefix === '+966' && STORES.AE.phonePrefix === '+971', 'phone prefixes');
  ok(STORES.SA.domain === 'barakatoptical.com.sa', 'SA default domain');
  ok(STORES.SA.freeDeliveryOver === 150 && STORES.AE.freeDeliveryOver === 150 && STORES.AE.tbc.includes('freeDeliveryOver'), 'AE threshold is a TBC placeholder');
  ok(STORES.AE.enabled && enabledCountries().join() === 'SA,AE', 'AE enabled with domain + token');
  const off = { SA: STORES.SA, AE: { ...STORES.AE, enabled: false } };
  ok(enabledCountries(off).join() === 'SA', 'AE off without config');
  ok(!STORES.AE.features.rewards && !STORES.AE.features.qitaf && !STORES.AE.features.receiptScan && !STORES.AE.features.nationalAddress && !STORES.AE.features.offlineCatalog, 'Saudi-only features off in AE');
  ok(Object.values(STORES.SA.features).every(Boolean), 'all features on in SA');
  ok(STORES.AE.contact.whatsapp === '971500000000' && STORES.AE.contact.hotline === '', 'AE WhatsApp from env, hotline placeholder empty');
  ok(STORES.AE.branchesUrl === '' && !STORES.AE.bundledBranches, 'AE has no branches until a URL is set');

  // --- active country + live getters ---
  ok(activeCountry() === 'SA' && SHOPIFY.domain === 'barakatoptical.com.sa' && CONTACT.currency === 'SAR', 'default SA');
  ok(CONTACT.hotline === '8001248882' && CONTACT.hotlineDisplay === '800 124 8882', 'SA hotline');
  setActiveCountry('AE');
  ok(activeCountry() === 'AE' && SHOPIFY.domain === 'barakat-ae.myshopify.com' && SHOPIFY.token === 'ae-public-token', 'AE store endpoint');
  ok(CONTACT.currency === 'AED' && SITE.base === 'https://barakat-ae.myshopify.com' && !feature('rewards'), 'AE getters');
  setActiveCountry('XX');
  ok(activeCountry() === 'SA', 'unknown country falls back to SA');
  STORES.AE.enabled = false; setActiveCountry('AE');
  ok(activeCountry() === 'SA', 'disabled AE falls back to SA');
  STORES.AE.enabled = true;
  ok(suggestCountry('ae') === 'AE' && suggestCountry('SA') === 'SA' && suggestCountry('EG') === 'SA' && suggestCountry(null) === 'SA', 'suggest from region');
  ok(suggestCountry('AE', ['SA']) === 'SA', 'no AE suggestion while AE is off');

  // --- per-store keys / cache separation ---
  ok(storeKey('cartId', 'SA') === 'cartId' && storeKey('cartId', 'AE') === 'AE:cartId', 'cart id keyed by country (SA keeps legacy key)');
  ok(storeKey('wishlist', 'SA') !== storeKey('wishlist', 'AE'), 'wishlists apart');
  ok(cacheScope('SA') === '', 'SA default store keeps legacy cache keys');
  ok(cacheScope('AE') === 'AE@barakat-ae.myshopify.com|', 'AE cache scope includes store domain');
  ok(cacheScope('SA', { SA: { ...STORES.SA, domain: 'other.myshopify.com' }, AE: STORES.AE }) === 'SA@other.myshopify.com|', 'SA on another domain is scoped too');
  const q = 'query Products($first: Int!) { products(first: $first) { nodes { id } } }';
  const kSA = queryCacheKey(cacheScope('SA'), q, { first: 20 }, 'EN');
  const kAE = queryCacheKey(cacheScope('AE'), q, { first: 20 }, 'EN');
  ok(kSA !== kAE && kSA === `${q}|{"first":20}|EN`, 'same query, different cache entries per store; SA key unchanged');
  ok(productCacheKey(cacheScope('SA'), 'rb-1', 'AR') === 'product|rb-1|AR' && productCacheKey(cacheScope('AE'), 'rb-1', 'AR') !== 'product|rb-1|AR', 'product cache per store');

  // --- offline collection allowlist ---
  for (const h of ['globofilter-best-selling', 'avada-reviews', 'appplaza-upsell', 'seguno-abandoned', 'all-products', 'all-product', 'empty', 'home', 'frontpage']) ok(!collectionAllowed(h), `denied ${h}`);
  for (const h of ['eyeglasses', 'sunglasses', 'ray-ban', 'kids', 'gamer-glasses', 'contact-lenses']) ok(collectionAllowed(h), `allowed ${h}`);
  ok(collectionAllowed('home', { deny: [], allow: [] }), 'denylist is configurable');
  ok(collectionAllowed('kids', { deny: [], allow: ['kids'] }) && !collectionAllowed('sunglasses', { deny: [], allow: ['kids'] }), 'explicit allowlist');

  // --- money ---
  ok(currencyLabel('SAR', 'ar') === 'ر.س' && currencyLabel('SAR', 'en') === 'SAR', 'SAR labels');
  ok(currencyLabel('AED', 'ar') === 'د.إ' && currencyLabel('aed', 'en') === 'AED', 'AED labels');
  ok(currencyLabel('USD', 'ar') === 'USD', 'unknown code shown as ISO');
  ok(formatMoney({ amount: '199.0', currencyCode: 'SAR' }, 'ar') === '199 ر.س', 'SAR ar');
  ok(formatMoney({ amount: '45.5', currencyCode: 'AED' }, 'en') === '45.50 AED', 'AED en, two decimals');
  ok(formatMoney({ amount: '10' }, 'en', 'AED') === '10 AED', 'fallback currency');
  ok(amountText({ amount: 'x' }) === '0', 'bad amount');
  ok(zero('AED').currencyCode === 'AED' && zero('AED').amount === '0', 'zero placeholder in store currency');

  // --- wording ---
  ok(countryText(STORES.SA, 'ar', 'freeDelivery') === undefined && countryText(STORES.SA, 'en', 'sar') === undefined, 'SA keeps dictionary text');
  ok(countryText(STORES.AE, 'en', 'sar') === 'AED' && countryText(STORES.AE, 'ar', 'sar') === 'د.إ', 'AE currency label');
  ok(countryText(STORES.AE, 'en', 'freeDelivery') === 'Free delivery over AED 150', 'AE free delivery en');
  ok(countryText(STORES.AE, 'ar', 'freeDeliveryLeft') === 'أضف {n} درهم للحصول على توصيل مجاني', 'AE free delivery left ar');
  ok(countryText({ ...STORES.SA, freeDeliveryOver: 200 }, 'en', 'freeShipNote') === 'Free shipping on orders of SAR 200 or more', 'SA threshold change rewrites text');
  ok(countryText(STORES.AE, 'en', 'p2s') === 'Across the UAE', 'AE shipping area');
  ok(swapCurrency('Add SAR {n} to go · باقي {n} ر.س', 'AED') === 'Add AED {n} to go · باقي {n} د.إ', 'swap currency tokens');
  ok(swapCurrency('SAR 5', 'SAR') === 'SAR 5', 'no swap for SAR');

  // --- mobiles ---
  ok(normalizeMobileFor('SA', '0551234567') === '966551234567' && normalizeMobileFor('SA', '+966 55 123 4567') === '966551234567', 'SA mobile');
  ok(normalizeMobileFor('AE', '0501234567') === '971501234567' && normalizeMobileFor('AE', '00971501234567') === '971501234567', 'AE mobile');
  ok(normalizeMobileFor('AE', '٠٥٠١٢٣٤٥٦٧') === '971501234567', 'AE mobile in Arabic digits');
  ok(normalizeMobileFor('AE', '+966551234567') === null && normalizeMobileFor('SA', '0412345678') === null, 'wrong country / landline rejected');
}

main().then(() => {
  if (fail) { console.error(`${fail} failed`); process.exit(1); }
  console.log('all country tests passed');
}).catch((e) => { console.error(e); process.exit(1); });
