// Deep links: barakat://... (push taps, WhatsApp bot, QR posters) and https://barakatoptical.com.sa/... (shared links).
// Website paths are mapped so a shared product or collection link opens the same page in the app.
import type { LinkingOptions } from '@react-navigation/native';
// From core (re-exported unchanged by native) so the Node deep-link tests can load this file.
import { getStateFromPath as navStateFromPath } from '@react-navigation/core';
import type { RootParams } from './types';
import { COUNTRIES, STORES, StoreConfig, CountryCode } from './config';

/** https prefixes (bare + www) of every configured store's domain and website, Saudi first. Pure, exported for tests. */
export function storePrefixes(stores: Record<CountryCode, Pick<StoreConfig, 'enabled' | 'domain' | 'siteUrl'>> = STORES): string[] {
  const out: string[] = [];
  for (const c of COUNTRIES) {
    const st = stores[c];
    if (!st.enabled) continue;
    const hosts = [st.domain, st.siteUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '')];
    for (const h of hosts) {
      const bare = h.trim().toLowerCase().replace(/^www\./, '');
      if (!bare || bare.endsWith('.myshopify.com')) continue;
      for (const p of [`https://${bare}`, `https://www.${bare}`]) if (!out.includes(p)) out.push(p);
    }
  }
  return out;
}

/** Website pages that open an app screen with fixed params: the Antique AlBarakat page (/pages/classics, formerly the
 *  Barakat Archive) opens the Antique landing, i.e. the Shop tab on the `classic` collection. Pure, exported for tests. */
export const PAGE_REWRITES: Record<string, string> = {
  'pages/classics': 'collections/classic',
  'pages/classic': 'collections/classic',
  'pages/antique': 'collections/classic',
};
export function rewritePath(path: string): string {
  const m = /^\/*([^?#]*?)\/*([?#].*)?$/.exec(path);
  const bare = (m?.[1] ?? path).toLowerCase();
  const to = PAGE_REWRITES[bare];
  return to ? to + (m?.[2] ?? '') : path;
}

export const linking: LinkingOptions<RootParams> = {
  // Both stores' website domains (the UAE one only once that store is configured). Universal / app links for a new
  // domain also need it in app.json associatedDomains + intentFilters (native rebuild).
  prefixes: ['barakat://', ...storePrefixes()],
  config: {
    screens: {
      Tabs: {
        screens: {
          Home: 'home',
          Shop: { path: 'collections/:collection', parse: { collection: (v: string) => decodeURIComponent(v) } },
          More: 'more',
        },
      },
      Product: 'products/:handle',
      TryOn: 'try-on/:handle?',
      Branches: 'pages/branches',
      Cart: 'cart',
      Wishlist: 'wishlist',
      Game: 'games/merge',
      LensGame: 'games/lens',
      Finder: 'finder',
      Prescription: 'prescription',
      Booking: 'book/:branch?',
      LensGuide: 'lenses',
      // Website page path plus the short form used in push payloads (barakat://rewards).
      Rewards: { path: 'pages/rewards', alias: ['rewards'] },
      Plans: 'plans',
      ReceiptScan: 'receipt',
      Account: 'account',
      Me: 'me/:page',
      SignIn: 'sign-in',
      Spin: 'spin',
      Support: 'support',
      OrderTrack: 'account/orders/:order?',
      Insurance: 'pages/insurance-check',
      RateUs: 'pages/rate-us',
      Legal: 'legal/:doc',
      LensTryOn: 'lens-try-on/:handle',
      TryInBranch: 'try-in-branch',
      Assistant: 'assistant',
      PhotoSearch: 'photo-search',
    },
  },
  getStateFromPath: (path, options) => navStateFromPath(rewritePath(path), options),
};

/** Navigation route for a barakat:// or store URL, used for notification taps. */
export const isAppUrl = (url: string) => linking.prefixes.some((p) => url.startsWith(p));
