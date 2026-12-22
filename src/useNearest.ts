import { useEffect, useMemo, useState } from 'react';
import * as Location from 'expo-location';
import { Branch, BranchType, distanceKm, useBranches } from './branches';

export type Located = Branch & { km: number | null };
type Pos = { lat: number; lng: number };

/**
 * Branches sorted by distance when location is allowed, else in the original order.
 * `type` defaults to 'optical' (the shop branches); pass 'hearing' or 'all' for hearing care centers too.
 */
export function useNearest(type: BranchType | 'all' = 'optical') {
  const branches = useBranches(type);
  const [pos, setPos] = useState<Pos | null>(null);
  const [status, setStatus] = useState<'loading' | 'ok' | 'denied'>('loading');
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') { if (alive) setStatus('denied'); return; }
        const p = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
        if (alive) { setPos({ lat: p.coords.latitude, lng: p.coords.longitude }); setStatus('ok'); }
      } catch {
        if (alive) setStatus('denied');
      }
    })();
    return () => { alive = false; };
  }, []);
  const list = useMemo<Located[]>(() => {
    if (!pos) return branches.map((b) => ({ ...b, km: null }));
    return branches.map((b) => ({ ...b, km: distanceKm(pos.lat, pos.lng, b.lat, b.lng) })).sort((a, b) => a.km - b.km);
  }, [branches, pos]);
  return { list, status };
}
