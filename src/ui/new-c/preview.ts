// Web design check only: with EXPO_PUBLIC_DESIGN_PREVIEW=1 in a web export and localStorage "bo.preview" = "1",
// the account screens show a sample signed-in customer so they can be compared with the design screens.
// Native builds never read it (Platform check), and production web exports leave the flag unset.
import { Platform } from 'react-native';
import { useAuth } from '../../auth';
import { useI18n } from '../../i18n';
import type { Profile } from '../../auth/customerApi';

export const PREVIEW = Platform.OS === 'web' && process.env.EXPO_PUBLIC_DESIGN_PREVIEW === '1'
  && (() => { try { return globalThis.localStorage?.getItem('bo.preview') === '1'; } catch { return false; } })();

const day = (d: number) => new Date(Date.UTC(2026, 11, d, 6, 41)).toISOString();
const line = (id: string, title: string, image: string | null) => ({ id, title, variantTitle: null, quantity: 1, variantId: null, image, attributes: [] });
const money = (amount: string) => ({ amount, currencyCode: 'SAR' });

export const SAMPLE: Profile = {
  id: 'gid://shopify/Customer/preview', firstName: 'محمد', lastName: '', displayName: 'محمد',
  email: 'mohammed@example.com', emailMarketing: 'SUBSCRIBED', phone: '+966551234567', smsMarketing: null,
  defaultAddressId: 'a1',
  addresses: [{ id: 'a1', firstName: 'المنزل', lastName: '', company: '', address1: 'حي الملقا', address2: '', city: 'الرياض', province: '', zoneCode: '', zip: '13521', country: 'Saudi Arabia', countryCode: 'SA', phoneNumber: '+966551234567', formatted: [] }],
  orders: [
    { id: 'o1', name: '#BO-10482', processedAt: day(22), cancelledAt: null, financialStatus: 'PAID', fulfillmentStatus: 'IN_PROGRESS', total: money('1442.50'), statusPageUrl: 'https://barakatoptical.com.sa', lines: [line('l1', 'Selfie Trendsetter', null), line('l2', 'Triano Pro', null)] },
    { id: 'o2', name: '#BO-10391', processedAt: day(2), cancelledAt: null, financialStatus: 'PENDING', fulfillmentStatus: 'UNFULFILLED', total: money('519.20'), statusPageUrl: 'https://barakatoptical.com.sa', lines: [line('l3', 'Badaro Classic Executive', null), line('l4', 'Lens', null)] },
    { id: 'o3', name: '#BO-10177', processedAt: new Date(Date.UTC(2026, 10, 25)).toISOString(), cancelledAt: null, financialStatus: 'PAID', fulfillmentStatus: 'FULFILLED', total: money('300'), statusPageUrl: 'https://barakatoptical.com.sa', lines: [line('l5', 'Lensme Honey', null)] },
  ],
  fresh: { addresses: true, orders: true }, fetchedAt: Date.now(),
};

/** useAuth(), with the sample customer in the web design check. */
export function useAccount() {
  const a = useAuth();
  const { lang } = useI18n();
  if (!PREVIEW) return a;
  const sample = lang === 'ar' ? SAMPLE : { ...SAMPLE, firstName: 'Mohammed', displayName: 'Mohammed', addresses: SAMPLE.addresses.map((x) => ({ ...x, firstName: 'Home', city: 'Riyadh', address1: 'Al Malqa' })) };
  return { ...a, status: 'signedIn' as const, profile: a.profile ?? sample, locked: false, offline: false, configured: true };
}
