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

/** «البركات أضمن» screen: off until the launch date is set (EXPO_PUBLIC_ADMAN=1). */
export const showAdman = admanEnabled(process.env.EXPO_PUBLIC_ADMAN);

/** Merge game («ادمج البركات»): off until the owner turns it on (EXPO_PUBLIC_GAME=1). Saudi region only. */
export const showGame = process.env.EXPO_PUBLIC_GAME === '1';

export type RegionCode = 'SA' | 'AE';
export const REGIONS: Record<RegionCode, { domain: string; token: string; cur: { ar: string; en: string; code: string }; freeOver: number }> = {
  SA: { domain: process.env.EXPO_PUBLIC_SHOPIFY_DOMAIN ?? 'barakatoptical.com.sa', token: process.env.EXPO_PUBLIC_SHOPIFY_STOREFRONT_TOKEN ?? '', cur: { ar: 'ر.س', en: 'SAR', code: 'SAR' }, freeOver: 150 },
  AE: { domain: process.env.EXPO_PUBLIC_UAE_SHOPIFY_DOMAIN ?? '', token: process.env.EXPO_PUBLIC_UAE_SHOPIFY_STOREFRONT_TOKEN ?? '', cur: { ar: 'د.إ', en: 'AED', code: 'AED' }, freeOver: Number(process.env.EXPO_PUBLIC_UAE_FREE_DELIVERY_OVER ?? 150) },
};
/** The UAE choice is offered only once the UAE store domain and token are configured in EAS env. */
export const uaeEnabled = !!(REGIONS.AE.domain && REGIONS.AE.token);

export const SHOPIFY = {
  domain: REGIONS.SA.domain,
  token: REGIONS.SA.token,
  apiVersion: '2025-10',
};

export const CONTACT = {
  // Unified customer number (wa.me/9668001248882). The +966 55 907 1446 agent line is not shown in the app.
  whatsapp: '9668001248882',
  tollFree: '8001248882',
  freeDeliveryOver: REGIONS.SA.freeOver,
  currency: 'SAR',
};

export const REGION = { code: 'SA' as RegionCode };

/** Called once at start-up, before any request: points every API client at the chosen region's store. */
export function applyRegion(code: RegionCode) {
  const r = code === 'AE' && uaeEnabled ? REGIONS.AE : REGIONS.SA;
  REGION.code = r === REGIONS.AE ? 'AE' : 'SA';
  SHOPIFY.domain = r.domain; SHOPIFY.token = r.token;
  CONTACT.freeDeliveryOver = r.freeOver; CONTACT.currency = r.cur.code;
}
