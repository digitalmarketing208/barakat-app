// "Earn N points" on product and cart: the member's own rate when signed in (tier / plan floor), else the
// public Member rate from /public/config. Pure maths in pointsFor (receipts/zatca.ts, same floor rule as the API).
import { feature } from '../config';
import { useEffect, useState } from 'react';
import { DEFAULT_CONFIG, createRewardsClient } from './rewardsApi';
import { REWARDS_API, readCachedMe } from './session';

import { earnRate } from './earnMath';

export { earnFor, earnRate, pointsFor } from './earnMath';

type Earn = { rate: number; pendingDays: number };
let shared: Promise<Earn | null> | null = null;
const load = (): Promise<Earn | null> => {
  if (!REWARDS_API || !feature('rewards')) return Promise.resolve(null); // Rewards is Saudi-only
  shared ??= (async () => {
    const api = createRewardsClient({ apiBase: REWARDS_API, getToken: () => null, timeoutMs: 6000 });
    // Config from the server when it answers; the cached member (no network, no sign-in prompt) gives the tier rate.
    const [cfg, me] = await Promise.all([api.getConfig().then((c) => ({ ...DEFAULT_CONFIG, ...c })).catch(() => null), readCachedMe()]);
    if (!cfg) { shared = null; return null; } // rewards unreachable: hide the line, retry on the next screen
    return { rate: earnRate(me?.member, cfg), pendingDays: cfg.pending_days };
  })();
  return shared;
};

/** null while loading, when EXPO_PUBLIC_REWARDS_API is unset or the server cannot be reached (the line then hides). */
export function useEarnRate(): Earn | null {
  const [v, setV] = useState<Earn | null>(null);
  useEffect(() => { let alive = true; void load().then((x) => { if (alive) setV(x); }); return () => { alive = false; }; }, []);
  return v;
}
