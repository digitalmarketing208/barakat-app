// Local wipe after an account deletion: everything personal this phone holds. Settings (language, country, consent,
// onboarding) and the product catalog caches stay. Never throws.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory, File, Paths } from 'expo-file-system';
import { STORES, storeKey, type CountryCode } from '../config';
import { vaultWipe } from '../auth/vault';
import { writeCachedMe, writeToken } from '../rewards/session';
import { clearAllRx, clearRxViews } from './rxStore';
import { forgetPd } from '../tryon/pd';
import { personalKeys } from './deleteApi';

const rxVaultName = (customerId: string) => 'rx.' + customerId.replace(/[^A-Za-z0-9]/g, '_').slice(-40); // = auth/prescriptions keyFor

export async function wipeLocalData(opts: { customerId?: string | null } = {}): Promise<void> {
  await writeToken(null).catch(() => {});
  await writeCachedMe(null).catch(() => {});
  clearRxViews();
  await clearAllRx();
  await forgetPd();
  const names = ['rewards.me', ...(Object.keys(STORES) as CountryCode[]).map((c) => storeKey('profile', c))];
  if (opts.customerId) names.push(rxVaultName(opts.customerId));
  await vaultWipe(names).catch(() => {});
  try {
    const keys = personalKeys(await AsyncStorage.getAllKeys());
    if (keys.length) await AsyncStorage.multiRemove(keys);
  } catch { /* best effort */ }
  // The cache folder only holds copies (picked photos, decrypted views, image cache): empty it.
  try {
    for (const f of Paths.cache.list()) { try { (f as File | Directory).delete(); } catch { /* in use */ } }
  } catch { /* nothing to clear */ }
}
