// Dynamic layer over app.json. Adds the UAE store's Shopify sign-in callback scheme (shop.<id>.app) when
// EXPO_PUBLIC_SHOPIFY_AE_SHOP_ID is set at build time, so UAE sign-in works once that store is switched on.
// The Saudi scheme stays as listed in app.json. Native change: rebuild after setting the id (not OTA).
import type { ConfigContext, ExpoConfig } from 'expo/config';

/** Pure: app.json schemes plus `shop.<aeShopId>.app` when the id is set (digits only, no duplicates). */
export function buildSchemes(base: string | string[] | undefined, aeShopId: string | undefined): string[] {
  const list = (Array.isArray(base) ? base : base ? [base] : []).filter(Boolean);
  const id = (aeShopId ?? '').replace(/\D/g, '');
  const ae = id ? `shop.${id}.app` : '';
  return ae && !list.includes(ae) ? [...list, ae] : list;
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? 'Barakat Optical',
  slug: config.slug ?? 'barakat-optical',
  scheme: buildSchemes(config.scheme, process.env.EXPO_PUBLIC_SHOPIFY_AE_SHOP_ID),
  // Try-on test build (EAS profile "tryon-test"): its own version so it is never mistaken for a store build.
  ...(process.env.EXPO_PUBLIC_TRYON_TEST === '1' ? { version: '2.4.1-test', android: { ...config.android, versionCode: 241 } } : {}),
});
