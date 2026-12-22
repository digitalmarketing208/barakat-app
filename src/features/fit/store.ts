import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { MyFit, parseMyFit } from './verdict';

// The shopper's size lives on this device only.
const KEY = 'barakat.myFit.v1';
let cache: MyFit | null | undefined; // undefined = not read yet
const subs = new Set<(v: MyFit | null) => void>();

async function read(): Promise<MyFit | null> {
  if (cache !== undefined) return cache;
  try { cache = parseMyFit(JSON.parse((await AsyncStorage.getItem(KEY)) || 'null')); } catch { cache = null; }
  return cache;
}

export async function saveMyFit(v: MyFit | null): Promise<void> {
  cache = v;
  subs.forEach((f) => f(v));
  try { if (v) await AsyncStorage.setItem(KEY, JSON.stringify(v)); else await AsyncStorage.removeItem(KEY); } catch { /* kept in memory */ }
}

/** undefined while loading, null when the shopper has not set a size. */
export function useMyFit(): MyFit | null | undefined {
  const [v, setV] = useState<MyFit | null | undefined>(cache);
  useEffect(() => {
    let alive = true;
    read().then((x) => { if (alive) setV(x); });
    subs.add(setV);
    return () => { alive = false; subs.delete(setV); };
  }, []);
  return v;
}
