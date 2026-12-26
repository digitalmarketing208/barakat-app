// Barakat Merge – local best score, missions and boosters. Nothing here throws.
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Booster = 'wipe' | 'shake';
export type Mission = 'tryon' | 'wishlist' | 'size';
export interface MissionData {
  /** Riyadh day of `done`, YYYY-MM-DD */
  day: string;
  done: Record<Mission, boolean>;
  inv: Record<Booster, number>;
}

export const BOOSTER_CAP = 3;
export const MISSION_REWARD: Record<Mission, Booster> = { tryon: 'wipe', wishlist: 'shake', size: 'wipe' };

const BEST_KEY = 'game.best.v1';
const DATA_KEY = 'game.missions.v1';

/** Saudi Arabia has no daylight saving, so Riyadh is always UTC+3. */
export const riyadhDay = (now: number): string => new Date(now + 3 * 3600_000).toISOString().slice(0, 10);

const count = (v: unknown) => Math.max(0, Math.min(BOOSTER_CAP, Math.floor(Number(v)) || 0));

/** Parsed (or missing / damaged) stored value -> valid data for `now`; a new day clears `done`, not the inventory. */
export function normalise(raw: unknown, now: number): MissionData {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Partial<MissionData>;
  const day = riyadhDay(now);
  const same = o.day === day;
  return {
    day,
    done: {
      tryon: same && !!o.done?.tryon,
      wishlist: same && !!o.done?.wishlist,
      size: same && !!o.done?.size,
    },
    inv: { wipe: count(o.inv?.wipe), shake: count(o.inv?.shake) },
  };
}

/** Marks a mission done and grants its booster, once per day. */
export function applyMission(d: MissionData, m: Mission): MissionData {
  const b = MISSION_REWARD[m];
  if (!b || d.done[m]) return d;
  return { day: d.day, done: { ...d.done, [m]: true }, inv: { ...d.inv, [b]: count(d.inv[b] + 1) } };
}

export function applySpend(d: MissionData, k: Booster): { data: MissionData; ok: boolean } {
  if (!(d.inv[k] > 0)) return { data: d, ok: false };
  return { data: { ...d, inv: { ...d.inv, [k]: d.inv[k] - 1 } }, ok: true };
}

async function load(): Promise<MissionData> {
  let raw: unknown = null;
  try { raw = JSON.parse((await AsyncStorage.getItem(DATA_KEY)) || 'null'); } catch { /* start fresh */ }
  return normalise(raw, Date.now());
}
async function save(d: MissionData): Promise<boolean> {
  try { await AsyncStorage.setItem(DATA_KEY, JSON.stringify(d)); return true; } catch { return false; }
}

// read-modify-write runs one at a time, so two screens cannot overwrite each other
let queue: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  const next = queue.then(fn).catch(() => fallback);
  queue = next;
  return next;
}

export async function getBest(): Promise<number> {
  try { return Math.max(0, Number(await AsyncStorage.getItem(BEST_KEY)) || 0); } catch { return 0; }
}
/** Keeps the higher score; true if `score` is a new best. */
export function saveBest(score: number): Promise<boolean> {
  return locked(async () => {
    if (!(score > (await getBest()))) return false;
    await AsyncStorage.setItem(BEST_KEY, String(Math.floor(score)));
    return true;
  }, false);
}

export async function getBoosters(): Promise<Record<Booster, number>> {
  return (await locked(load, normalise(null, Date.now()))).inv;
}
/** true if a booster was available and has been taken from the inventory */
export function spendBooster(k: Booster): Promise<boolean> {
  return locked(async () => {
    const r = applySpend(await load(), k);
    return r.ok && (await save(r.data));
  }, false);
}
export async function missionState(): Promise<Record<Mission, boolean>> {
  return (await locked(load, normalise(null, Date.now()))).done;
}
/** Called by the try-on, wishlist and size screens. Safe to call repeatedly. */
export function completeMission(m: Mission): Promise<void> {
  return locked(async () => {
    const d = await load();
    const n = applyMission(d, m);
    if (n !== d) await save(n);
  }, undefined);
}
