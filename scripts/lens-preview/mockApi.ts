// Mock services for the standalone «وش عدسته؟» preview (see entry.tsx). Nothing here talks to a server or to storage.
// Every name, score, prize and code below is SAMPLE DATA and is labelled as such in the preview.
import type { LensServices } from '../../src/lensgame/LensGameScreen';
import type { BoardRow, Coupon, GameConfig } from '../../src/game/types';
import { LENSES } from '../../src/lensgame/content';
import { applyDaily, applyRound, dailyView, normalise, type LensData } from '../../src/lensgame/storage';

export type MockOptions = {
  member: boolean; prizes: boolean; weeklyPrize: boolean; offline: boolean; disabled: boolean;
  /** finish() fails with a network error the first time, so the retry card can be seen */
  failSubmit: boolean; emptyBoard: boolean; best: number; licence: boolean;
  /** how many lens cards start unlocked, and whether today's challenge is already done */
  unlocked: number; dailyDone: boolean;
};

const wait = <T,>(v: T, ms = 300) => new Promise<T>((r) => setTimeout(() => r(v), ms));
const fail = (code: string) => Promise.reject(Object.assign(new Error(code), { code }));
const inDays = (d: number) => new Date(Date.now() + d * 86400000).toISOString();

const NAMES = ['نورة ع.', 'Faisal M.', 'ريم الحربي', 'عبدالله', 'Sara K.', 'محمد ق.', 'لمى', 'Omar', 'هيفاء س.', 'تركي'];
const SCORES = [41200, 33650, 27900, 21450, 16800, 12350, 9120, 6740, 4390, 2980];

export function createLensMock(o: MockOptions): LensServices {
  let showName = true;
  let failed = false;
  let pending = 0;
  const coupons: Coupon[] = [];
  const mastery: Record<string, number> = {};
  LENSES.forEach((l, i) => { if (i < o.unlocked) mastery[l.id] = 3 + (i % 3); else if (i < o.unlocked + 4) mastery[l.id] = 1 + (i % 2); });
  let data: LensData = normalise({ best: o.best, mastery, streak: o.dailyDone ? 4 : 3, dailyDay: '', dailyScore: 0 });
  if (o.dailyDone) data = { ...applyDaily({ ...data, streak: 3, dailyDay: new Date(Date.now() + 3 * 3600_000 - 86400_000).toISOString().slice(0, 10) }, 2150, Date.now()) };
  else data = { ...data, dailyDay: new Date(Date.now() + 3 * 3600_000 - 86400_000).toISOString().slice(0, 10) };
  const config: GameConfig = {
    enabled: !o.disabled, prizes_on: o.prizes, licence_no: o.prizes && o.licence ? 'SAMPLE-0000' : null,
    tiers: [],
    lens_tiers: [
      { id: 't1', score: 10000, percent: 5, min_order_sar: 0 },
      { id: 't2', score: 30000, percent: 10, min_order_sar: 200 },
      { id: 't3', score: 50000, percent: 15, min_order_sar: 400 },
    ],
    weekly_prize: o.weeklyPrize ? { ar: 'عدسات تريانو لنظارتك (عيّنة)', en: 'Triano lenses for your glasses (sample)', winners: 1, game: 'lens' } : null,
    week_ends_at: inDays(3.4),
  };
  const rows = (): BoardRow[] => {
    if (o.emptyBoard) return [];
    const list = NAMES.map((name, i) => ({ name, score: SCORES[i], me: false }));
    if (o.member && data.best > 0) list.push({ name: showName ? 'يوسف' : '•••', score: data.best, me: true });
    return list.sort((a, b) => b.score - a.score).map((r, i) => ({ rank: i + 1, name: r.name, score: r.score, best: 0, ...(r.me ? { me: true } : {}) }));
  };
  const net = <T,>(v: () => T) => (o.offline ? fail('network') : wait(v()));
  return {
    isMember: async () => o.member,
    api: {
      config: () => net(() => config),
      start: () => (o.member ? net(() => ({ game_id: 'sample-game', seed: (Math.random() * 0x7fffffff) | 0 })) : fail('unauthorized')),
      finish: () => {
        if (o.failSubmit && !failed) { failed = true; return fail('network'); }
        return net(() => {
          // the real server replays the log; the preview trusts the score the screen just showed
          const score = pending;
          const tiers = config.lens_tiers ?? [];
          const won = o.prizes ? tiers.filter((t) => score >= t.score).slice(-1).filter((t) => !coupons.some((c) => c.percent >= t.percent)) : [];
          const fresh = won.map((t) => ({ tier: t.id, percent: t.percent, code: `SAMPLE-${t.percent}-LENS`, min_order_sar: t.min_order_sar, expires_at: inDays(14) }));
          coupons.push(...fresh);
          const me = rows().find((r) => r.me);
          return { score, week_best: data.best, rank: me?.rank ?? null, new_best: false, coupons: fresh };
        });
      },
      board: () => net(() => { const r = rows(); const me = r.find((x) => x.me); return { rows: r, me: me ? { rank: me.rank, score: me.score } : null, week_ends_at: config.week_ends_at }; }),
      me: () => (o.member ? net(() => ({ coupons: [...coupons], show_name: showName, week_best: data.best })) : fail('unauthorized')),
      setShowName: (v) => net(() => { showName = v; return { ok: true }; }),
    },
    store: {
      getData: async () => data,
      getDaily: async () => dailyView(data, Date.now()),
      recordRound: async (round) => { pending = round.score; const r = applyRound(data, round); data = r.data; return { unlocked: r.unlocked, newBest: r.newBest }; },
      completeDaily: async (score) => { data = applyDaily(data, score, Date.now()); },
    },
  };
}
