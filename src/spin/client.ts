// App wiring for the spin client: Rewards token (SecureStore), device id and idem keys (expo-crypto),
// accepted-terms version (AsyncStorage) and copy-to-clipboard. Kept apart from api.ts so the API stays testable.
import { useMemo } from 'react';
import { Share } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import * as Clipboard from 'expo-clipboard';
import { REWARDS_API, readToken } from '../rewards/session';
import { getDeviceId } from '../rewards/redeemApi';
import { createSpinApi } from './api';

/** Rewards API base for the spin endpoints ('' hides the feature). */
export const SPIN_API: string = REWARDS_API || '';

export function makeSpinApi(apiBase: string = SPIN_API) {
  return createSpinApi({ apiBase, getToken: readToken, getDeviceId, newIdemKey: () => randomUUID() });
}

export function useSpinApi(apiBase: string = SPIN_API) {
  return useMemo(() => makeSpinApi(apiBase), [apiBase]);
}

const TERMS_KEY = 'spin.terms.accepted.v1';

/** The terms version the user accepted on this device ('' if none). */
export async function readAcceptedTerms(): Promise<string> {
  try { return (await AsyncStorage.getItem(TERMS_KEY)) || ''; } catch { return ''; }
}
export async function writeAcceptedTerms(version: string): Promise<void> {
  try { await AsyncStorage.setItem(TERMS_KEY, version); } catch { /* re-asked next time */ }
}


/** Copies text. Returns 'copied', or 'shared' when it fell back to the share sheet, or 'failed'. */
export async function copyText(text: string): Promise<'copied' | 'shared' | 'failed'> {
  // expo-clipboard is a regular dependency; if the native module is missing (old dev build) we fall back to Share.
  try { await Clipboard.setStringAsync(text); return 'copied'; } catch { /* fall through to share */ }
  try { await Share.share({ message: text }); return 'shared'; } catch { return 'failed'; }
}
