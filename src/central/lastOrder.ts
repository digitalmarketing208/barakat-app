// Remembers the last tracked order number and phone on this device (per store), so tracking is one tap next time.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { storeKey } from '../config';

export type LastOrder = { order: string; mobile: string };
const KEY = () => storeKey('lastOrder.v1');

export async function loadLastOrder(): Promise<LastOrder | null> {
  try {
    const v = await AsyncStorage.getItem(KEY());
    if (!v) return null;
    const j = JSON.parse(v) as Partial<LastOrder>;
    return typeof j.order === 'string' && j.order ? { order: j.order, mobile: typeof j.mobile === 'string' ? j.mobile : '' } : null;
  } catch { return null; }
}

export const saveLastOrder = (x: LastOrder) => { AsyncStorage.setItem(KEY(), JSON.stringify(x)).catch(() => {}); };
