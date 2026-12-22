import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { storeKey } from '../../config';
import type { Config } from './logic';

// Last configuration per contact-lens product, per store (the UAE store never shows Saudi data). Device only.
export type SavedLenses = { handle: string; title: string; image?: string; productType?: string; supplyDays?: number; cfg: Config; savedAt: number };
let cache: { key: string; list: SavedLenses[] } | null = null;
const subs = new Set<(l: SavedLenses[]) => void>();

const valid = (x: unknown): x is SavedLenses => !!x && typeof x === 'object' && typeof (x as SavedLenses).handle === 'string' && !!(x as SavedLenses).cfg && typeof (x as SavedLenses).cfg === 'object';

async function read(): Promise<SavedLenses[]> {
  const key = storeKey('myLenses');
  if (cache?.key === key) return cache.list;
  let list: SavedLenses[] = [];
  try { const j = JSON.parse((await AsyncStorage.getItem(key)) || '[]'); if (Array.isArray(j)) list = j.filter(valid); } catch { /* none */ }
  cache = { key, list };
  return list;
}

export async function saveLenses(s: SavedLenses): Promise<void> {
  const list = [s, ...(await read()).filter((x) => x.handle !== s.handle)].slice(0, 5);
  cache = { key: storeKey('myLenses'), list };
  subs.forEach((f) => f(list));
  try { await AsyncStorage.setItem(cache.key, JSON.stringify(list)); } catch { /* kept in memory */ }
}

/** Newest first; empty for a shopper who never configured lenses. */
export function useSavedLenses(): SavedLenses[] {
  const [l, setL] = useState<SavedLenses[]>(cache?.key === storeKey('myLenses') ? cache.list : []);
  useEffect(() => {
    let alive = true;
    read().then((x) => { if (alive) setL(x); });
    subs.add(setL);
    return () => { alive = false; subs.delete(setL); };
  }, []);
  return l;
}
