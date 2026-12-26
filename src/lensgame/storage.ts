// «وش عدسته؟» – best score, lens album, daily streak and last misses (local only). Nothing here throws.
import AsyncStorage from '@react-native-async-storage/async-storage';

/** right answers needed to unlock a lens card */
export const UNLOCK_AT = 3;

export interface LensMiss { customer: string; answer: string; /** lens id, or null on timeout */ picked: string | null }
export interface LensData {
  best: number;
  /** lens id -> right answers, ever */
  mastery: Record<string, number>;
  /** last Riyadh day the daily challenge was finished, '' if never */
  dailyDay: string;
  dailyScore: number;
  streak: number;
  /** misses of the last round that was played */
  misses: LensMiss[];
}

const KEY = 'lensgame.v1';
const DAY = 86400_000;

/** Saudi Arabia has no daylight saving, so Riyadh is always UTC+3. */
export const riyadhDay = (now: number): string => new Date(now + 3 * 3600_000).toISOString().slice(0, 10);

const int = (v: unknown) => Math.max(0, Math.floor(Number(v)) || 0);

/** Parsed (or missing / damaged) stored value -> valid data. */
export function normalise(raw: unknown): LensData {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<LensData>;
  const mastery: Record<string, number> = {};
  for (const [id, n] of Object.entries(o.mastery ?? {})) if (int(n) > 0) mastery[id] = int(n);
  return {
    best: int(o.best),
    mastery,
    dailyDay: typeof o.dailyDay === 'string' ? o.dailyDay : '',
    dailyScore: int(o.dailyScore),
    streak: int(o.streak),
    misses: Array.isArray(o.misses) ? o.misses.filter((m) => !!m && typeof m.answer === 'string').slice(0, 10) : [],
  };
}

/** `right` has one lens id per right answer. Returns the data and the cards unlocked by this round. */
export function applyRound(d: LensData, round: { score: number; right: string[]; misses: LensMiss[] }) {
  const mastery = { ...d.mastery };
  const unlocked: string[] = [];
  for (const id of round.right) {
    mastery[id] = (mastery[id] ?? 0) + 1;
    if (mastery[id] === UNLOCK_AT) unlocked.push(id);
  }
  const newBest = round.score > d.best;
  const data: LensData = { ...d, mastery, best: newBest ? int(round.score) : d.best, misses: round.misses.slice(-10) };
  return { data, unlocked, newBest };
}

/** Only the first finish of a day counts. */
export function applyDaily(d: LensData, score: number, now: number): LensData {
  const today = riyadhDay(now);
  if (d.dailyDay === today) return d;
  const streak = d.dailyDay === riyadhDay(now - DAY) ? d.streak + 1 : 1;
  return { ...d, dailyDay: today, dailyScore: int(score), streak };
}

export function dailyView(d: LensData, now: number): { done: boolean; streak: number; score: number } {
  const done = d.dailyDay === riyadhDay(now);
  const alive = done || d.dailyDay === riyadhDay(now - DAY);
  return { done, streak: alive ? d.streak : 0, score: done ? d.dailyScore : 0 };
}

async function load(): Promise<LensData> {
  let raw: unknown = null;
  try { raw = JSON.parse((await AsyncStorage.getItem(KEY)) || 'null'); } catch { /* start fresh */ }
  return normalise(raw);
}

// read-modify-write runs one at a time
let queue: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  const next = queue.then(fn).catch(() => fallback);
  queue = next;
  return next;
}

export function getLensData(): Promise<LensData> {
  return locked(load, normalise(null));
}
export async function getDaily(): Promise<{ done: boolean; streak: number; score: number }> {
  return dailyView(await getLensData(), Date.now());
}
export function recordRound(round: { score: number; right: string[]; misses: LensMiss[] }): Promise<{ unlocked: string[]; newBest: boolean }> {
  return locked(async () => {
    const r = applyRound(await load(), round);
    await AsyncStorage.setItem(KEY, JSON.stringify(r.data));
    return { unlocked: r.unlocked, newBest: r.newBest };
  }, { unlocked: [], newBest: false });
}
/** Call when the daily challenge ends (also call recordRound). */
export function completeDaily(score: number): Promise<void> {
  return locked(async () => {
    await AsyncStorage.setItem(KEY, JSON.stringify(applyDaily(await load(), score, Date.now())));
  }, undefined);
}
