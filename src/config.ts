// Shopify Storefront API settings, per region. Saudi Arabia (default) and UAE use two separate Shopify stores.
// Token: Shopify admin > Settings > Apps and sales channels > Develop apps (or the Headless channel)
// > create Storefront API token with unauthenticated_read_product_listings, _read_product_inventory,
// _read_product_tags, _read_collection_listings, _write_checkouts, _read_checkouts.
import { Platform } from 'react-native';
import { plansVisible } from './planFlag';
import { admanEnabled } from './adman/content';

/** Paid Plus / Max plans: hidden on iOS (default) until legal decides on Apple in-app purchase rules. Android unaffected.
 *  Turn on for iOS with EXPO_PUBLIC_IOS_PLANS=1 in the EAS environment. */
export const showPaidPlans = plansVisible(Platform.OS, process.env.EXPO_PUBLIC_IOS_PLANS);

/** Insurance guide screen + home banner: on by default, EXPO_PUBLIC_INSURANCE_GUIDE=0 hides it (Saudi only: feature('insurance')). */
export const showInsuranceGuide = process.env.EXPO_PUBLIC_INSURANCE_GUIDE !== '0';

/** Native insurance coverage check (posts to the website's Apps Script, branch emails unchanged): ON unless EXPO_PUBLIC_INSURANCE_CHECK=0. */
export const showInsuranceCheck = process.env.EXPO_PUBLIC_INSURANCE_CHECK !== '0';

/** Spin wheel: OFF (owner rule) until EXPO_PUBLIC_SPIN=1 is set in the EAS environment. */
export const showSpin = process.env.EXPO_PUBLIC_SPIN === '1';
/** Mini-games («ادمج البركات», «وش عدسته؟»): ON unless EXPO_PUBLIC_GAME=0. Saudi store only (feature 'rewards'). Prizes stay hidden until the game server says so. */
export const showGame = process.env.EXPO_PUBLIC_GAME !== '0';

/** Staff-only WhatsApp mobile (internal routing, never shown to customers; customers use the 800 hotline). */
export const STAFF_WA_MOBILE = (process.env.EXPO_PUBLIC_STAFF_WA_MOBILE ?? '').replace(/\D/g, '') || '966559071446';

/** «البركات أضمن» screen: off until the launch date is set (EXPO_PUBLIC_ADMAN=1). */
export const showAdman = admanEnabled(process.env.EXPO_PUBLIC_ADMAN);

// Two countries, two SEPARATE Shopify stores (owner decision): Saudi Arabia (barakatoptical.com.sa, SAR) and the UAE (AED).
// The UAE store stays OFF until its domain AND Storefront token are set (EXPO_PUBLIC_SHOPIFY_AE_*), see docs/RELEASE.md.
// The active country is chosen once per app run (src/country/index.ts reads it at launch; switching reloads the app),
// so every reader below (SHOPIFY, CONTACT, CENTRAL, SITE, AUTH) is a live getter over the active store.

export type CountryCode = 'SA' | 'AE';
export type PriceBucket = { id: string; min?: number; max?: number };
export type CountryFeatures = {
  /** Barakat Rewards points, member card, Plus / Max plans, spin wheel */
  rewards: boolean;
  /** ZATCA e-invoice QR receipt scan (Saudi tax authority) */
  receiptScan: boolean;
  /** Saudi Post National Address lookup */
  nationalAddress: boolean;
  /** Saudi insurance (CCHI) eyewear cover check */
  insurance: boolean;
  /** Offline catalog snapshot download */
  offlineCatalog: boolean;
};
export type StoreConfig = {
  country: CountryCode;
  /** true when the store can be used (domain + Storefront token set) */
  enabled: boolean;
  domain: string;
  token: string;
  /** Customer Account API public client id (sign-in hidden when empty) */
  customerClientId: string;
  /** numeric Shopify shop id; the sign-in callback scheme is shop.<id>.app (must be listed in app.json `scheme`) */
  shopId: string;
  /** website base URL (pages: insurance, FAQs, rate us...) */
  siteUrl: string;
  currency: 'SAR' | 'AED';
  /** default mobile prefix for forms */
  phonePrefix: '+966' | '+971';
  /** minutes east of UTC for branch opening hours (no DST in either country) */
  utcOffsetMin: number;
  freeDeliveryOver: number;
  /** filter price bands in the store currency */
  priceBuckets: PriceBucket[];
  contact: { whatsapp: string; hotline: string; hotlineDisplay: string; email: string };
  /** remote branches JSON; for SA the bundled src/data/branches.json is the base list */
  branchesUrl: string;
  /** SA only: ship the bundled Saudi branch list */
  bundledBranches: boolean;
  features: CountryFeatures;
  /** values still to be confirmed by the owner (shown in docs, never to customers) */
  tbc: string[];
};

const env = (v: string | undefined) => (v ?? '').trim();
const SA_DEFAULT_DOMAIN = 'barakatoptical.com.sa';

const SA: StoreConfig = {
  country: 'SA',
  // Shopify Storefront API. Token: Shopify admin > Settings > Apps and sales channels > Develop apps (or the Headless channel)
  // > Storefront API token with unauthenticated_read_product_listings, _read_product_inventory,
  // _read_product_tags, _read_collection_listings, _write_checkouts, _read_checkouts.
  domain: env(process.env.EXPO_PUBLIC_SHOPIFY_DOMAIN) || SA_DEFAULT_DOMAIN,
  token: env(process.env.EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN),
  customerClientId: env(process.env.EXPO_PUBLIC_SHOPIFY_CUSTOMER_CLIENT_ID),
  shopId: env(process.env.EXPO_PUBLIC_SHOPIFY_SHOP_ID).replace(/\D/g, ''),
  siteUrl: 'https://barakatoptical.com.sa',
  enabled: true, // Saudi Arabia is always available (a missing token shows the "token not set" screen as before)
  currency: 'SAR',
  phonePrefix: '+966',
  utcOffsetMin: 180,
  freeDeliveryOver: 150,
  // Price bands in SAR that fit an optical catalogue (accessories up to designer frames).
  priceBuckets: [{ id: 'u200', max: 200 }, { id: '200-500', min: 200, max: 500 }, { id: '500-1000', min: 500, max: 1000 }, { id: 'o1000', min: 1000 }],
  // Unified contact: hotline "الخط الساخن" 800 124 8882 (calls) and the same number on WhatsApp (AI assistant).
  contact: { whatsapp: '9668001248882', hotline: '8001248882', hotlineDisplay: '800 124 8882', email: 'ask@barakatoptical.com.sa' },
  branchesUrl: env(process.env.EXPO_PUBLIC_BRANCHES_URL),
  bundledBranches: true,
  features: { rewards: true, receiptScan: true, nationalAddress: true, insurance: true, offlineCatalog: true },
  tbc: [],
};

// Both env spellings are accepted (EXPO_PUBLIC_SHOPIFY_AE_* from v2.2, EXPO_PUBLIC_UAE_SHOPIFY_* from the Dec sprint).
const AE_DOMAIN = env(process.env.EXPO_PUBLIC_SHOPIFY_AE_DOMAIN) || env(process.env.EXPO_PUBLIC_UAE_SHOPIFY_DOMAIN);
const AE_TOKEN = env(process.env.EXPO_PUBLIC_SHOPIFY_AE_STOREFRONT_TOKEN) || env(process.env.EXPO_PUBLIC_UAE_SHOPIFY_STOREFRONT_TOKEN);
const num = (v: string | undefined, d: number) => { const n = Number(env(v)); return Number.isFinite(n) && n > 0 ? n : d; };
const AE: StoreConfig = {
  country: 'AE',
  domain: AE_DOMAIN,
  token: AE_TOKEN,
  customerClientId: env(process.env.EXPO_PUBLIC_SHOPIFY_AE_CUSTOMER_CLIENT_ID),
  shopId: env(process.env.EXPO_PUBLIC_SHOPIFY_AE_SHOP_ID).replace(/\D/g, ''),
  siteUrl: env(process.env.EXPO_PUBLIC_AE_SITE_URL) || (AE_DOMAIN ? `https://${AE_DOMAIN}` : ''),
  enabled: !!AE_DOMAIN && !!AE_TOKEN,
  currency: 'AED',
  phonePrefix: '+971',
  utcOffsetMin: 240,
  // PLACEHOLDER: AED 150 free-delivery threshold is "TBC by owner" (override with EXPO_PUBLIC_AE_FREE_DELIVERY_OVER).
  freeDeliveryOver: num(process.env.EXPO_PUBLIC_AE_FREE_DELIVERY_OVER || process.env.EXPO_PUBLIC_UAE_FREE_DELIVERY_OVER, 150),
  // PLACEHOLDER: AED price bands TBC by owner (AED is ~0.98 SAR, so the Saudi bands are kept for now).
  priceBuckets: [{ id: 'u200', max: 200 }, { id: '200-500', min: 200, max: 500 }, { id: '500-1000', min: 500, max: 1000 }, { id: 'o1000', min: 1000 }],
  // PLACEHOLDER: UAE hotline / WhatsApp TBC by owner. Until set, the Saudi WhatsApp AI assistant answers (it serves both).
  contact: {
    whatsapp: env(process.env.EXPO_PUBLIC_AE_WHATSAPP).replace(/\D/g, '') || '9668001248882',
    hotline: env(process.env.EXPO_PUBLIC_AE_HOTLINE).replace(/[^\d+]/g, ''),
    hotlineDisplay: env(process.env.EXPO_PUBLIC_AE_HOTLINE),
    email: env(process.env.EXPO_PUBLIC_AE_EMAIL) || 'ask@barakatoptical.com.sa',
  },
  // UAE branches are shown only when a UAE branches JSON URL is configured; otherwise the Branches tab and booking hide.
  branchesUrl: env(process.env.EXPO_PUBLIC_AE_BRANCHES_URL),
  bundledBranches: false,
  // Saudi-only programmes stay off in the UAE.
  features: { rewards: false, receiptScan: false, nationalAddress: false, insurance: false, offlineCatalog: false },
  tbc: ['freeDeliveryOver', 'priceBuckets', 'contact.hotline', 'contact.whatsapp'],
};

export const STORES: Record<CountryCode, StoreConfig> = { SA, AE };
export const COUNTRIES: CountryCode[] = ['SA', 'AE'];
export const isCountryCode = (v: unknown): v is CountryCode => v === 'SA' || v === 'AE';
export const enabledCountries = (stores: Record<CountryCode, StoreConfig> = STORES): CountryCode[] => COUNTRIES.filter((c) => stores[c].enabled);
/** More than one country can be chosen (the picker shows only then). */
export const multiCountry = () => enabledCountries().length > 1;

/**
 * Suggested country on first launch: the phone's region when it is one of the configured stores, else Saudi Arabia.
 * (`region` from expo-localization; the enabled list is injectable for tests.)
 */
export function suggestCountry(region: string | null | undefined, enabled: CountryCode[] = enabledCountries()): CountryCode {
  const r = (region ?? '').toUpperCase();
  return isCountryCode(r) && enabled.includes(r) ? r : 'SA';
}

let active: CountryCode = 'SA';
export const activeCountry = (): CountryCode => active;
export const activeStore = (): StoreConfig => STORES[active];
/** Set by src/country at launch. A country whose store is not configured falls back to Saudi Arabia. */
export function setActiveCountry(c: CountryCode | string | null | undefined): CountryCode {
  active = isCountryCode(c) && STORES[c].enabled ? c : 'SA';
  return active;
}
export const feature = (k: keyof CountryFeatures) => activeStore().features[k];
/** IANA time zone of the store's country (dates shown to shoppers: delivery ETA...). */
export const storeTimeZone = (c: CountryCode = active) => (c === 'AE' ? 'Asia/Dubai' : 'Asia/Riyadh');

/**
 * AsyncStorage key for per-store data (cart id, cart snapshot, wishlist...). Saudi keeps its historical key names,
 * so existing carts survive this update; other countries get a prefix.
 */
export const storeKey = (name: string, c: CountryCode = active) => (c === 'SA' ? name : `${c}:${name}`);
/** Prefix for disk-cache keys: empty for the default Saudi store (old cache stays valid), store-specific otherwise. */
export function cacheScope(c: CountryCode = active, stores: Record<CountryCode, StoreConfig> = STORES): string {
  const s = stores[c];
  return c === 'SA' && s.domain === SA_DEFAULT_DOMAIN ? '' : `${c}@${s.domain}|`;
}

export const SHOPIFY = {
  get domain() { return activeStore().domain; },
  // Shopify's permanent domain also works; custom domain is fine for Storefront API.
  get token() { return activeStore().token; },
  apiVersion: '2026-10',
};

// Hotline / WhatsApp / delivery threshold of the active country. Label the hotline t('hotline') = "الخط الساخن" / "Hotline".
export const CONTACT = {
  /** wa.me number (WhatsApp AI assistant on the hotline) */
  get whatsapp() { return activeStore().contact.whatsapp; },
  /** dialable hotline ('' when the country has none yet) */
  get hotline() { return activeStore().contact.hotline; },
  /** shown to customers */
  get hotlineDisplay() { return activeStore().contact.hotlineDisplay; },
  /** @deprecated alias of hotline, kept for older imports */
  get tollFree() { return activeStore().contact.hotline; },
  get email() { return activeStore().contact.email; },
  get freeDeliveryOver() { return activeStore().freeDeliveryOver; },
  get currency() { return activeStore().currency; },
};

/** Website pages; Arabic is the store's default locale (root), English lives under /en. */
export const SITE = {
  get base() { return activeStore().siteUrl; },
  pages: {
    insurance: '/pages/insurance-check',
    rateUs: '/pages/rate-us',
    faqs: '/pages/faqs',
    branches: '/pages/our-branches',
    trackOrder: '/pages/track-order',
    eyeTest: '/pages/eye-test',
  },
};
export const sitePage = (path: string, lang: 'ar' | 'en', query?: Record<string, string | undefined>) => {
  const q = Object.entries(query ?? {}).filter(([, v]) => !!v).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v!)}`).join('&');
  return `${SITE.base}${lang === 'en' ? '/en' : ''}${path}${q ? `?${q}` : ''}`;
};

/**
 * Barakat central systems. Every endpoint is optional: when unset the feature falls back to WhatsApp or hides.
 * None of these may hold secrets (they ship inside the app bundle).
 */
export const CENTRAL = {
  /** eye-test booking Apps Script web app (POST JSON) */
  bookingUrl: process.env.EXPO_PUBLIC_BOOKING_URL ?? '',
  /** Customer Support Board Apps Script web app /exec URL (POST rpc publicTrackOrder) */
  supportBoardUrl: process.env.EXPO_PUBLIC_SUPPORT_BOARD_URL ?? '',
  /** remote branches JSON of the active country (same shape as src/data/branches.json) */
  get branchesUrl() { return activeStore().branchesUrl; },
};

/**
 * Offline catalog: which collections get their product membership downloaded. App-generated near-total collections
 * (filter / review / upsell / email apps, "all products", the home page) are skipped: they cost thousands of requests
 * and add nothing. Override with EXPO_PUBLIC_OFFLINE_COLLECTION_DENYLIST (comma list of handle prefixes) or restrict
 * to EXPO_PUBLIC_OFFLINE_COLLECTIONS (comma list of exact handles).
 */
const list = (v: string | undefined) => env(v).split(',').map((x) => x.trim().toLowerCase()).filter(Boolean);
export const OFFLINE_COLLECTIONS = {
  deny: list(process.env.EXPO_PUBLIC_OFFLINE_COLLECTION_DENYLIST).length
    ? list(process.env.EXPO_PUBLIC_OFFLINE_COLLECTION_DENYLIST)
    : ['globofilter', 'avada', 'appplaza', 'seguno', 'all-product', 'empty', 'home', 'frontpage'],
  allow: list(process.env.EXPO_PUBLIC_OFFLINE_COLLECTIONS),
  /** a collection holding more than this share of all products is treated as "near-total" and dropped */
  maxShare: 0.9,
};
/** Pure: is this collection worth its membership download? A deny token matches at the start of a handle segment. */
export function collectionAllowed(handle: string, cfg: { deny: string[]; allow: string[] } = OFFLINE_COLLECTIONS): boolean {
  const h = handle.toLowerCase();
  if (cfg.allow.length) return cfg.allow.includes(h);
  const padded = `-${h}`;
  return !cfg.deny.some((t) => padded.includes(`-${t}`));
}

// ---- Compatibility with the Dec-sprint region API (master 05dcfe1). The country module above is the source of truth. ----
export type RegionCode = CountryCode;
export const REGIONS: Record<RegionCode, { readonly domain: string; readonly token: string; cur: { ar: string; en: string; code: string }; readonly freeOver: number }> = {
  SA: { get domain() { return SA.domain; }, get token() { return SA.token; }, cur: { ar: 'ر.س', en: 'SAR', code: 'SAR' }, get freeOver() { return SA.freeDeliveryOver; } },
  AE: { get domain() { return AE.domain; }, get token() { return AE.token; }, cur: { ar: 'د.إ', en: 'AED', code: 'AED' }, get freeOver() { return AE.freeDeliveryOver; } },
};
/** The UAE choice is offered only once the UAE store domain and token are configured in EAS env (owner rule: UAE off by default). */
export const uaeEnabled = AE.enabled;
export const REGION = { get code(): RegionCode { return active; } };
/** Points every API client at the chosen country's store (falls back to Saudi Arabia when the UAE is not configured). */
export function applyRegion(code: RegionCode) { setActiveCountry(code); }

/** Frame try-on assets: the manifest on Shopify Files (174 frames, updated in place; `v` only busts the CDN cache).
 *  ON by default from 2.6.0. EXPO_PUBLIC_TRYON_ASSETS_URL overrides it; EXPO_PUBLIC_TRYON=0 switches the new try-on off. */
export const TRYON_MANIFEST_DEFAULT = 'https://cdn.shopify.com/s/files/1/0620/6888/3755/files/tryon-manifest.json?v=1797951022';
export const TRYON_ASSETS_URL = process.env.EXPO_PUBLIC_TRYON_ASSETS_URL || TRYON_MANIFEST_DEFAULT;
/** The approved list (tryon/approved.ts): only frames and colours in this file get a try-on button. Not reachable = no button. */
export const TRYON_INDEX_URL = process.env.EXPO_PUBLIC_TRYON_INDEX_URL || 'https://cdn.shopify.com/s/files/1/0620/6888/3755/files/tryon-index.json';
/** True-scale frame try-on (prepared assets, real millimetres, iris scale). */
export const TRYON_V2 = process.env.EXPO_PUBLIC_TRYON !== '0' && /^https:\/\//.test(TRYON_ASSETS_URL);
/** Debug overlay + still-photo test screen (test builds only). */
export const TRYON_TEST = process.env.EXPO_PUBLIC_TRYON_TEST === '1';
/** Coloured-lens colour try-on textures on Shopify Files (uploaded 23 Dec 2026: 26 Lensme textures bo-lt-<key>.png + bo-lt-manifest.json).
 *  EXPO_PUBLIC_LENS_TRYON_URL overrides the folder. */
export const LENS_TRYON_URL = (process.env.EXPO_PUBLIC_LENS_TRYON_URL || 'https://cdn.shopify.com/s/files/1/0620/6888/3755/files').replace(/\/+$/, '');
export const lensManifestUrl = () => `${LENS_TRYON_URL}/bo-lt-manifest.json`;
export const lensTextureUrl = (key: string) => `${LENS_TRYON_URL}/bo-lt-${key}.png`;
/** Coloured-lens try-on: ON by default from 2.6.0 (Beta label in the UI). EXPO_PUBLIC_LENS_TRYON=0 switches it off. */
export const LENS_TRYON = process.env.EXPO_PUBLIC_LENS_TRYON !== '0' && /^https:\/\//.test(LENS_TRYON_URL);

// ---- 2.5.0 feature flags (EAS env; defaults in brackets) ----
const flag = (v: string | undefined, on: boolean) => (v === '1' ? true : v === '0' ? false : on);
/** Pickup from branch at cart / checkout [ON]. Shopify checkout must have the free rate «استلام من الفرع | Pick up from branch». */
export const PICKUP = flag(process.env.EXPO_PUBLIC_PICKUP, true);
/** In-app Barakat assistant chat [ON]. No bot HTTP endpoint is deployed, so it answers locally and hands over to WhatsApp. */
export const ASSISTANT = flag(process.env.EXPO_PUBLIC_ASSISTANT, true);
/** Search by photo [OFF]: UI only, no engine yet; never shows invented results. */
export const PHOTO_SEARCH = flag(process.env.EXPO_PUBLIC_PHOTO_SEARCH, false);
/** On-device image embedding for photo search [OFF] (needs a catalogue embedding file at EXPO_PUBLIC_PHOTO_SEARCH_INDEX_URL). */
export const PHOTO_SEARCH_ENGINE = PHOTO_SEARCH && flag(process.env.EXPO_PUBLIC_PHOTO_SEARCH_ENGINE, false) && /^https:\/\//.test(process.env.EXPO_PUBLIC_PHOTO_SEARCH_INDEX_URL ?? '');
/** Up-sell / cross-sell (lens nudge, add-on ticks, pairs well with, post-add sheet) [ON]. */
/** Hearing care (booking a hearing test, hearing centres in Branches, the More row): OFF in the optical app unless EXPO_PUBLIC_HEARING=1. */
export const HEARING = flag(process.env.EXPO_PUBLIC_HEARING, false);
export const UPSELL = flag(process.env.EXPO_PUBLIC_UPSELL, true);
/** Branch stock data older than this is not shown (same as the website). */
export const BRANCH_STOCK_STALE_DAYS = 10;
/** Customer support hours (Sat–Thu 9am–6pm, Riyadh). */
export const SUPPORT_HOURS = { days: [6, 0, 1, 2, 3, 4], open: 9, close: 18 };

/** UI language for Shopify content outside React (cart titles follow the app language). Kept in sync by I18nProvider (applyLang). */
let uiLang: 'ar' | 'en' = 'ar';
export const setContentLang = (l: 'ar' | 'en') => { uiLang = l; };
export const contentLang = (): 'AR' | 'EN' => (uiLang === 'ar' ? 'AR' : 'EN');
