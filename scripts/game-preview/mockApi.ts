// Mock game services for the standalone preview (see entry.tsx). Nothing here talks to a server.
// Every name, score, prize and code below is SAMPLE DATA and is labelled as such in the preview.
import type { GameServices } from '../../src/game/GameScreen';
import { POOL } from '../../src/game/lineup';
import type { BoardRow, Coupon, GameConfig } from '../../src/game/types';

export type MockOptions = {
  member: boolean; prizes: boolean; weeklyPrize: boolean; offline: boolean; disabled: boolean;
  /** finish() fails with a network error the first time, so the retry card can be seen */
  failSubmit: boolean; emptyBoard: boolean; best: number; licence: boolean; noPrices?: boolean;
};

const wait = <T,>(v: T, ms = 350) => new Promise<T>((r) => setTimeout(() => r(v), ms));
const fail = (code: string) => Promise.reject(Object.assign(new Error(code), { code }));
const inDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString();

const NAMES = ['نورة ع.', 'Faisal M.', 'ريم الحربي', 'عبدالله', 'Sara K.', 'محمد ق.', 'لمى', 'Omar', 'هيفاء س.', 'تركي'];
const SCORES = [3460, 3120, 2985, 2740, 2510, 2285, 2060, 1840, 1610, 1290];
const LEVELS = [9, 9, 8, 8, 8, 7, 7, 7, 6, 6];

export function createMock(o: MockOptions): GameServices {
  let best = o.best;
  let showName = true;
  let failed = false;
  const inv = { wipe: 1, shake: 1 };
  const coupons: Coupon[] = [];
  const config: GameConfig = {
    enabled: !o.disabled, prizes_on: o.prizes, licence_no: o.prizes && o.licence ? 'SAMPLE-0000' : null,
    tiers: [
      { id: 't1', score: 1600, percent: 5, min_order_sar: 0 },
      { id: 't2', score: 2100, percent: 10, min_order_sar: 200 },
      { id: 't3', score: 2900, percent: 15, min_order_sar: 400 },
    ],
    weekly_prize: o.weeklyPrize ? { ar: 'نظارة شمسية من اختيارك (عيّنة)', en: 'Sunglasses of your choice (sample)', winners: 1 } : null,
    week_ends_at: inDays(3.4),
  };
  const rows = (): BoardRow[] => {
    if (o.emptyBoard) return [];
    const list = NAMES.map((name, i) => ({ name, score: SCORES[i], best: LEVELS[i], me: false }));
    if (o.member && best > 0) list.push({ name: showName ? 'يوسف' : '•••', score: best, best: 7, me: true });
    return list.sort((a, b) => b.score - a.score).map((r, i) => ({ rank: i + 1, name: r.name, score: r.score, best: r.best, ...(r.me ? { me: true } : {}) }));
  };
  const net = <T,>(v: () => T) => (o.offline ? fail('network') : wait(v()));
  return {
    isMember: async () => o.member,
    prices: async () => (o.noPrices ? null : new Map(POOL.map((p) => [p.h, p.p]))),
    api: {
      config: () => net(() => config),
      start: () => (o.member ? net(() => ({ game_id: 'sample-game', seed: (Math.random() * 0x7fffffff) | 0 })) : fail('unauthorized')),
      finish: (_id, _log) => {
        if (o.failSubmit && !failed) { failed = true; return fail('network'); }
        return net(() => {
          // the real server replays the log; the preview trusts the score the screen just showed
          const score = pending;
          const newBest = score > best;
          best = Math.max(best, score);
          const won = o.prizes ? config.tiers.filter((t) => score >= t.score).slice(-1).filter((t) => !coupons.some((c) => c.percent >= t.percent)) : [];
          const fresh = won.map((t) => ({ tier: t.id, percent: t.percent, code: `SAMPLE-${t.percent}-BRK`, min_order_sar: t.min_order_sar, expires_at: inDays(14) }));
          coupons.push(...fresh);
          const me = rows().find((r) => r.me);
          return { score, week_best: best, rank: me?.rank ?? null, new_best: newBest, coupons: fresh };
        });
      },
      board: () => net(() => { const r = rows(); const me = r.find((x) => x.me); return { rows: r, me: me ? { rank: me.rank, score: me.score } : null, week_ends_at: config.week_ends_at }; }),
      me: () => (o.member ? net(() => ({ coupons: [...coupons], show_name: showName, week_best: best })) : fail('unauthorized')),
      setShowName: (v) => net(() => { showName = v; return { ok: true }; }),
    },
    store: {
      getBest: async () => best,
      saveBest: async (s) => { pending = s; if (s > best && !o.member) best = s; return true; },
      getBoosters: async () => ({ ...inv }),
      spendBooster: async (k) => { inv[k] = Math.max(0, inv[k] - 1); return true; },
      missionState: async () => ({ tryon: true, wishlist: false, size: false }),
    },
  };
}

/** Score of the round that just ended (set by setPending or by saveBest), used by the mock finish(). */
let pending = 0;
export const setPending = (s: number) => { pending = s; };
