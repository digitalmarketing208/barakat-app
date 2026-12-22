// Shopify Customer Account API (new customer accounts) settings. Public values only: no secrets live in the app.
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { activeStore, storeKey } from '../config';

export const AUTH = {
  /** Public client id from the Headless channel > Customer Account API settings. */
  // Customer Account API is per store: client id, shop id and domain follow the active country (src/config.ts STORES).
  get clientId() { return activeStore().customerClientId; },
  /** Numeric shop id. Only used to build the callback scheme when app.json has no `shop.<id>.*` scheme yet. */
  get shopId() { return activeStore().shopId; },
  /**
   * Show "Continue with Google" only when the store's hosted login page really offers it.
   * Never on iOS: a third-party login there needs Sign in with Apple as an equal option (App Review 4.8).
   */
  googleLogin: Platform.OS !== 'ios' && process.env.EXPO_PUBLIC_GOOGLE_LOGIN === '1',
  /** "Continue with Shop" is offered by the hosted page when Shop sign-in is on; set to 0 to hide. Hidden on iOS (4.8). */
  shopLogin: Platform.OS !== 'ios' && process.env.EXPO_PUBLIC_SHOP_LOGIN !== '0',
  /** Optional address for privacy / delete-account requests. WhatsApp is always offered. */
  privacyEmail: process.env.EXPO_PUBLIC_PRIVACY_EMAIL || 'digitalmarketing@albarakatgroup.com',
  scopes: ['openid', 'email', 'customer-account-api:full'],
  get domain() { return activeStore().domain; },
  callbackPath: 'callback',
};

/**
 * SecureStore names of the customer tokens. Saudi keeps the historical names; another country gets its own set,
 * so each store has its own sign-in and signing out of one never touches the other. Getters: read at call time.
 */
export const AUTH_KEYS = {
  get access() { return storeKey('bo.auth.access').replace(':', '.'); },
  get refresh() { return storeKey('bo.auth.refresh').replace(':', '.'); },
  get id() { return storeKey('bo.auth.id').replace(':', '.'); },
};

export const isAuthConfigured = () => !!AUTH.clientId && !!AUTH.domain;

const appSchemes = (): string[] => {
  const raw: unknown = Constants.expoConfig?.scheme;
  if (Array.isArray(raw)) return raw.filter((x): x is string => typeof x === 'string' && !!x);
  return typeof raw === 'string' && raw ? [raw] : [];
};

/**
 * Shopify only accepts mobile callbacks whose scheme is `shop.<shop_id>.<anything>`.
 * The scheme must also be registered natively, so it has to be listed in app.json `scheme`.
 */
export function redirectInfo(): { uri: string; scheme: string; registered: boolean; shopifyValid: boolean } {
  const schemes = appSchemes();
  // Two stores = two shop ids: prefer the scheme of the active store's shop.
  const shopScheme = AUTH.shopId ? schemes.find((x) => x.startsWith(`shop.${AUTH.shopId}.`)) : schemes.find((x) => /^shop\.\d+\./.test(x));
  const scheme = shopScheme ?? (AUTH.shopId ? `shop.${AUTH.shopId}.app` : schemes[0] ?? '');
  return {
    scheme,
    uri: scheme ? `${scheme}://${AUTH.callbackPath}` : '',
    registered: !!scheme && schemes.includes(scheme),
    shopifyValid: /^shop\.\d+\./.test(scheme),
  };
}
