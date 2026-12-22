// Current country (Saudi Arabia / UAE), persisted. Each country is a separate Shopify store (src/config.ts STORES).
// The country is fixed for one app run: App.tsx awaits initCountry() before mounting the providers, and switching
// country saves the choice and reloads the app, so carts, caches, sign-in and offers all start clean for the new store.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CountryCode, activeCountry, enabledCountries, isCountryCode, multiCountry, setActiveCountry, suggestCountry } from '../config';

export { activeCountry, activeStore, feature, multiCountry, storeKey } from '../config';
export type { CountryCode } from '../config';

const KEY = 'country.v1';
let chosen = false;

/** Region of the phone (expo-localization), e.g. 'AE'. Null when unknown. */
function deviceRegion(): string | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy: keeps start-up light and tests Node-safe
    const loc = require('expo-localization') as typeof import('expo-localization');
    return loc.getLocales()[0]?.regionCode?.toUpperCase() ?? null;
  } catch { return null; }
}

/** Reads the saved country (once, at launch). Never throws; any problem means Saudi Arabia. */
export async function initCountry(): Promise<CountryCode> {
  let saved: string | null = null;
  try { saved = await AsyncStorage.getItem(KEY); } catch { /* storage unavailable */ }
  if (isCountryCode(saved)) { chosen = true; return setActiveCountry(saved); }
  // First launch: only suggest when there is something to choose from (the UAE store is off until configured).
  return setActiveCountry(multiCountry() ? suggestCountry(deviceRegion()) : 'SA');
}

/** True on first launch while more than one country is available: onboarding shows the picker. */
export const countryNeedsChoice = () => multiCountry() && !chosen;

/** Saves the choice without reloading (used when it equals the running country). */
export async function confirmCountry(c: CountryCode): Promise<void> {
  chosen = true;
  try { await AsyncStorage.setItem(KEY, c); } catch { /* next launch asks again */ }
}

/** Reloads the JS bundle. Returns false when no reload is possible (the choice then applies on the next start). */
async function reloadApp(): Promise<boolean> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- native module, lazy
    const Updates = require('expo-updates') as typeof import('expo-updates');
    await Updates.reloadAsync();
    return true;
  } catch { /* dev client without updates: try the dev reload */ }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy
    const { DevSettings } = require('react-native') as typeof import('react-native');
    if (__DEV__ && DevSettings?.reload) { DevSettings.reload(); return true; }
  } catch { /* ignore */ }
  return false;
}

/**
 * Switches the store: saves the choice and restarts the app on the new country. Cart, cache, offline data and sign-in
 * of the other country are kept untouched (separate keys), so switching back finds them again.
 * Resolves false when the app could not restart itself (tell the user to reopen the app).
 */
export async function switchCountry(c: CountryCode): Promise<boolean> {
  if (!enabledCountries().includes(c)) return false;
  await confirmCountry(c);
  if (c === activeCountry()) return true;
  return reloadApp();
}

export const countryName = (c: CountryCode, lang: 'ar' | 'en') =>
  c === 'AE' ? (lang === 'ar' ? 'الإمارات' : 'United Arab Emirates') : (lang === 'ar' ? 'السعودية' : 'Saudi Arabia');
export const countryFlag = (c: CountryCode) => (c === 'AE' ? '🇦🇪' : '🇸🇦');
