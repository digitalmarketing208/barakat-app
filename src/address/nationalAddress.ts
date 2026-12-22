// Saudi Post (SPL) National Address lookups, made through the Rewards Worker (POST /address/lookup) so the SPL key
// never ships in the app. Needs a Rewards member token; with the feature off or no token every function returns null.
import { feature } from '../config';
import { asciiDigits, isAdditionalNo, isBuildingNo, isPostalCode, isShortAddress, normalizeShortAddress } from './types';
import { REWARDS_API, readToken } from '../rewards/session';

export const FIND_SHORT_ADDRESS_URL = 'https://splonline.com.sa/en/national-address-1/';
const ENABLED = process.env.EXPO_PUBLIC_NATIONAL_ADDRESS === '1';
/** Saudi Post lookups: on only with EXPO_PUBLIC_NATIONAL_ADDRESS=1 and in Saudi Arabia. */
export const isNationalAddressEnabled = () => ENABLED && feature('nationalAddress');

export type NationalAddressResult = {
  city: string; district: string; street: string; buildingNo: string; additionalNo: string; postalCode: string;
  shortAddress: string; lat: number | null; lng: number | null;
};
export type NationalAddressError = 'bad_request' | 'unauthorized' | 'limit' | 'not_found' | 'server' | 'network';
export class NationalAddressException extends Error {
  constructor(public code: NationalAddressError, msg?: string) { super(msg ?? code); }
}

async function lookup(body: Record<string, unknown>): Promise<NationalAddressResult | null> {
  if (!isNationalAddressEnabled()) return null;
  const token = await readToken().catch(() => null);
  if (!token) return null; // lookups are for signed-in Rewards members (rate-limited per member on the Worker)
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 10000);
  let res: Response;
  try {
    res = await fetch(`${REWARDS_API}/address/lookup`, {
      method: 'POST', signal: ctl.signal,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    });
  } catch { throw new NationalAddressException('network'); } finally { clearTimeout(timer); }
  if (res.status === 400) throw new NationalAddressException('bad_request');
  if (res.status === 401) throw new NationalAddressException('unauthorized');
  if (res.status === 429 || res.status === 503) throw new NationalAddressException('limit');
  if (!res.ok) throw new NationalAddressException('server');
  const j = await res.json().catch(() => null);
  if (!j || j.ok !== true) throw new NationalAddressException('server');
  return (j.address ?? null) as NationalAddressResult | null;
}

/** Short address (e.g. RRRD2929). */
export async function lookupByShortAddress(short: string, lang: 'ar' | 'en' = 'ar'): Promise<NationalAddressResult | null> {
  const sa = normalizeShortAddress(asciiDigits(short));
  if (!isShortAddress(sa)) throw new NationalAddressException('bad_request');
  return lookup({ query: sa, lang });
}

/** Building number + postal code (+ optional additional number). */
export async function lookupByBuilding(
  buildingNo: string, postalCode: string, additionalNo = '', lang: 'ar' | 'en' = 'ar',
): Promise<NationalAddressResult | null> {
  const b = asciiDigits(buildingNo), z = asciiDigits(postalCode), a = asciiDigits(additionalNo);
  if (!isBuildingNo(b) || !isPostalCode(z) || (a && !isAdditionalNo(a))) throw new NationalAddressException('bad_request');
  return lookup({ building_no: b, postal_code: z, ...(a ? { additional_no: a } : {}), lang });
}

/** Picks the right lookup from whatever the user has typed; null when not enough data or feature disabled. */
export function lookupBest(f: { shortAddress: string; buildingNo: string; postalCode: string; additionalNo: string }, lang: 'ar' | 'en') {
  if (!ENABLED) return Promise.resolve(null);
  if (isShortAddress(f.shortAddress)) return lookupByShortAddress(f.shortAddress, lang);
  if (isBuildingNo(f.buildingNo) && isPostalCode(f.postalCode)) return lookupByBuilding(f.buildingNo, f.postalCode, f.additionalNo, lang);
  return Promise.resolve(null);
}
