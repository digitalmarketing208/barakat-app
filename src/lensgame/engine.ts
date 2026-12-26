// «وش عدسته؟» / Lens Rush – pure deterministic engine; runs in the app and in the Cloudflare Worker.
// Integer arithmetic only, so every JS engine computes the same numbers. See docs/LENS-GAME.md.
import { CUSTOMERS, LENSES } from './content';
import {
  MAX_ROUND_TICKS, ROUND_TICKS, type LensAction, type LensEvent, type LensReplay, type LensState,
} from './types';

/** A pick this soon after the customer appears is ignored and not logged (250 ms). */
export const MIN_REACTION_TICKS = 15;
/** Reveal pause after a right answer; the round clock is stopped. */
export const REVEAL_TICKS = 40;
/** Longer pause after a wrong answer or timeout, so the reason can be read. */
export const WRONG_REVEAL_TICKS = 100;
export const HEARTS = 3;
export const MAX_MULTIPLIER = 5;
export const LIMIT_START = 9 * 60;
export const LIMIT_END = 4 * 60;
const LIMIT_STEP = 15; // 0.25 s faster per customer: 4 s from the 21st
/** From this customer on (0-based) the tray has 4 lenses instead of 3. */
export const FOUR_FROM = 6;
/** Customers of level 2 and 3 appear from these turns. */
const LEVEL_FROM = [0, 0, 5, 12] as const;
export const MAX_PICKS = 400;
/** No round can reach this tick: the time budget plus every possible pause. */
export const MAX_LENS_TICKS = MAX_ROUND_TICKS + MAX_PICKS * WRONG_REVEAL_TICKS;

export const multiplier = (combo: number): number => Math.max(1, Math.min(MAX_MULTIPLIER, combo));

interface Round extends LensState {
  rng: number;
  /** time granted so far (start + bonuses); endsAt = budget + ticks spent in pauses */
  budget: number;
  resumeAt: number;
  used: number[]; // customers already served in this cycle
  last: number;
}

function random(r: Round, n: number): number {
  r.rng = (r.rng + 0x6d2b79f5) | 0;
  let t = r.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) % n;
}

function shuffle<T>(r: Round, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = random(r, i + 1);
    const x = list[i];
    list[i] = list[j];
    list[j] = x;
  }
  return list;
}

function deal(r: Round): void {
  const no = r.turnNo;
  const eligible = CUSTOMERS.map((_, i) => i).filter((i) => no >= LEVEL_FROM[CUSTOMERS[i].level]);
  let pool = eligible.filter((i) => r.used.indexOf(i) < 0);
  if (!pool.length) {
    r.used = [];
    pool = eligible.length > 1 ? eligible.filter((i) => i !== r.last) : eligible;
  }
  const customer = pool[random(r, pool.length)];
  r.used.push(customer);
  r.last = customer;

  const c = CUSTOMERS[customer];
  const answer = LENSES.findIndex((l) => l.id === c.answer);
  const wrong = shuffle(r, LENSES.map((_, i) => i).filter((i) => i !== answer && c.close.indexOf(LENSES[i].id) < 0));
  if (c.level > 1) {
    // harder customers: look-alike lenses (same group) first; the sort is stable on the shuffled order
    const far = (i: number) => (LENSES[i].group === LENSES[answer].group ? 0 : 1);
    wrong.sort((a, b) => far(a) - far(b));
  }
  const size = no >= FOUR_FROM ? 4 : 3;
  const tray = shuffle(r, [answer, ...wrong.slice(0, size - 1)]);
  r.turn = { customer, tray, shownAt: r.tick, limit: Math.max(LIMIT_END, LIMIT_START - no * LIMIT_STEP) };
  r.turnNo++;
}

export function createLensGame(seed: number): LensState {
  const r: Round = {
    seed, tick: 0, endsAt: ROUND_TICKS, turn: null, turnNo: 0, score: 0, combo: 0, bestCombo: 0, right: 0, wrong: 0,
    hearts: HEARTS, over: false, log: [], rng: seed | 0, budget: ROUND_TICKS, resumeAt: 0, used: [], last: -1,
  };
  deal(r);
  return r;
}

function miss(r: Round, events: LensEvent[]): void {
  r.wrong++;
  r.hearts--;
  r.combo = 0;
  r.turn = null;
  r.resumeAt = r.tick + WRONG_REVEAL_TICKS;
  if (r.hearts <= 0) {
    r.over = true;
    events.push({ k: 'over' });
  }
}

/** The player drops tray lens `trayIndex` now. [] if it does not count (too fast, between customers, over). */
export function pick(state: LensState, trayIndex: number): LensEvent[] {
  const r = state as Round;
  const turn = r.turn;
  if (r.over || !turn || r.log.length >= MAX_PICKS) return [];
  if (Math.floor(trayIndex) !== trayIndex || trayIndex < 0 || trayIndex >= turn.tray.length) return [];
  const took = r.tick - turn.shownAt;
  if (took < MIN_REACTION_TICKS) return [];
  r.log.push({ t: r.tick, pick: trayIndex });

  const lens = turn.tray[trayIndex];
  const answer = LENSES.findIndex((l) => l.id === CUSTOMERS[turn.customer].answer);
  const events: LensEvent[] = [];
  if (lens !== answer) {
    events.push({ k: 'wrong', lens, answer });
    miss(r, events);
    return events;
  }
  const left = Math.max(0, turn.limit - took);
  r.right++;
  r.combo++;
  r.bestCombo = Math.max(r.bestCombo, r.combo);
  const points = (100 + Math.floor((100 * left) / turn.limit)) * multiplier(r.combo);
  r.score += points;
  const bonusTicks = Math.min(MAX_ROUND_TICKS - r.budget, 60 + Math.floor((60 * left) / turn.limit));
  r.budget += bonusTicks;
  r.endsAt += bonusTicks;
  r.turn = null;
  r.resumeAt = r.tick + REVEAL_TICKS;
  events.push({ k: 'right', points, combo: r.combo, bonusTicks, lens });
  return events;
}

/** Advances one tick (1/60 s). Does nothing once the round is over. */
export function stepLens(state: LensState): LensEvent[] {
  const r = state as Round;
  if (r.over) return [];
  const events: LensEvent[] = [];
  r.tick++;
  if (!r.turn) {
    r.endsAt++; // the reveal does not eat round time
    if (r.tick >= r.resumeAt) {
      deal(r);
      events.push({ k: 'next' });
    }
    return events;
  }
  if (r.tick >= r.endsAt) {
    r.over = true;
    events.push({ k: 'over' });
  } else if (r.tick - r.turn.shownAt >= r.turn.limit) {
    const answer = CUSTOMERS[r.turn.customer].answer;
    events.push({ k: 'timeout', answer: LENSES.findIndex((l) => l.id === answer) });
    miss(r, events);
  }
  return events;
}

export interface LensReplayDetail extends LensReplay {
  wrong: number;
  /** ticks taken by each pick, for the server's bot checks */
  reactions: number[];
}

const bad = (): LensReplayDetail => ({ score: 0, right: 0, ticks: 0, over: false, valid: false, wrong: 0, reactions: [] });

function wellFormed(log: unknown): log is LensAction[] {
  if (!Array.isArray(log) || log.length > MAX_PICKS) return false;
  let last = 0;
  for (const a of log as unknown[]) {
    if (typeof a !== 'object' || a === null) return false;
    const { t, pick: p } = a as { t?: unknown; pick?: unknown };
    if (typeof t !== 'number' || Math.floor(t) !== t || t < last || t >= MAX_LENS_TICKS) return false;
    if (typeof p !== 'number' || Math.floor(p) !== p || p < 0 || p > 3) return false;
    last = t;
  }
  return true;
}

/** Recomputes a round from its picks and runs it to the end. valid=false for a malformed or impossible log. */
export function replayLens(seed: number, log: LensAction[]): LensReplayDetail {
  if (!wellFormed(log)) return bad();
  const r = createLensGame(seed) as Round;
  const reactions: number[] = [];
  for (const a of log) {
    while (!r.over && r.tick < a.t) stepLens(r);
    const shownAt = r.turn?.shownAt ?? 0;
    const accepted = r.log.length;
    pick(r, a.pick);
    if (r.log.length === accepted) return bad();
    reactions.push(a.t - shownAt);
  }
  while (!r.over) stepLens(r); // unanswered customers can only cost hearts or time, never add points
  return { score: r.score, right: r.right, ticks: r.tick, over: true, valid: true, wrong: r.wrong, reactions };
}

/** Seed of the daily challenge, the same for everyone. `dateString` is the Riyadh day, YYYY-MM-DD. */
export function todaySeed(dateString: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < dateString.length; i++) h = Math.imul(h ^ dateString.charCodeAt(i), 0x01000193);
  return h >>> 0;
}
