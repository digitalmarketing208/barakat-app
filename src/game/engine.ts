// Barakat Merge – pure deterministic engine; runs in the app and in the Cloudflare Worker.
// Only + - * / Math.sqrt/floor/min/max/abs and Math.imul, so every JS engine computes the same numbers.
// Velocities are world units per tick.
import { WORLD, DROP_COOLDOWN, RADII, MAX_LEVEL, type Action, type Body, type GameEvent, type GameState, type ReplayResult } from './types';

/**
 * Physics runs for at most this many ticks after the last accepted action; then the pile is frozen
 * (only the danger timer keeps running), so the score can never change later than that.
 * replay() ticks until `over` or lastAction.t + SETTLE_TICKS. A player who quits mid-game calls
 * settle(state) before showing the score and sends state.log: both sides then compute the same score.
 * The score returned by the server's replay is the authoritative one.
 */
export const SETTLE_TICKS = 600;
export const MAX_ACTIONS = 6000;
export const MAX_TICKS = 216000;
export const GOLDEN_BONUS = 200;
export const COMBO_TICKS = 60;
export const MAX_COMBO = 5;
export const DANGER_TICKS = 120;

const SUBSTEPS = 3, ITERATIONS = 3, H = 1 / SUBSTEPS;
const GRAVITY = 0.35, DAMPING = 0.996;
const MAX_FALL = 9, MAX_RISE = 3.5, MAX_SIDE = 5;
const MAX_CORRECTION = 1.2, FRICTION = 0.12, FLOOR_FRICTION = 0.25;
const MARGIN = 12, TOUCH = 0.6;
const FRESH_TICKS = 60; // a dropped piece cannot count as danger before this age
const QUIET_MOVE = 0.03, QUIET_TICKS = 30;
/**
 * Chance (out of 100) of being handed level 0..4. The mix gets bulkier as the game goes on,
 * which is what keeps a game short: stage 1 up to piece 20, stage 2 up to piece 45, then stage 3.
 */
const SPAWN_WEIGHTS = [[24, 26, 24, 16, 10], [8, 12, 20, 30, 30], [4, 6, 15, 30, 45]] as const;
const STAGE_ENDS = [20, 45] as const;

/** Points for creating a piece of `level` (triangular numbers), before the combo multiplier. */
export const points = (level: number): number => (level * (level + 1)) / 2;

interface Piece extends Body {
  r: number; im: number; px: number; py: number; sx: number; sy: number;
  born: number; landed: boolean; dead: boolean;
}
interface World extends GameState {
  bodies: Piece[];
  order: Piece[]; // same pieces, sorted bottom-most first
  pairs: Piece[]; // flat [a0, b0, a1, b1, ...], reused every tick
  pairLen: number;
  rng: number; nextId: number; dealt: number;
  lastAct: number; lastMerge: number;
  calm: number; asleep: boolean; above: boolean; dangerTicks: number;
  pending: GameEvent[];
}

function hash(n: number): number {
  let t = n | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
}

function roll(w: World): number {
  w.rng = (w.rng + 0x6d2b79f5) | 0;
  let n = hash(w.rng) % 100;
  const made = w.dealt++;
  const weights = SPAWN_WEIGHTS[made < STAGE_ENDS[0] ? 0 : made < STAGE_ENDS[1] ? 1 : 2];
  let level = 0;
  while (n >= weights[level]) n -= weights[level++];
  return level;
}

export function createGame(seed: number): GameState {
  const w: World = {
    seed, tick: 0, bodies: [], cur: 0, next: 0, score: 0, combo: 0, best: 0,
    cooldown: 0, over: false, danger: 0, used: { wipe: false, shake: false }, log: [],
    order: [], pairs: [], pairLen: 0, rng: hash(seed), nextId: 1, dealt: 0, lastAct: 0, lastMerge: -COMBO_TICKS - 1,
    calm: 0, asleep: true, above: false, dangerTicks: 0, pending: [],
  };
  w.cur = roll(w);
  w.next = roll(w);
  w.best = w.cur;
  return w;
}

function addPiece(w: World, level: number, x: number, y: number, vx: number, vy: number, landed: boolean): Piece {
  const r = RADII[level];
  const p: Piece = {
    id: w.nextId++, level, x, y, vx, vy, angle: 0,
    r, im: 1 / r, px: x, py: y, sx: x, sy: y, born: w.tick, landed, dead: false,
  };
  w.bodies.push(p);
  w.order.push(p);
  return p;
}

function compact(list: Piece[]): void {
  let n = 0;
  for (let i = 0; i < list.length; i++) if (!list[i].dead) list[n++] = list[i];
  list.length = n;
}

function wake(w: World): void {
  w.asleep = false;
  w.calm = 0;
}

/** Applies a player input at the current tick (action.t is ignored). False if not allowed now. */
export function act(state: GameState, action: Action): boolean {
  const w = state as World;
  if (w.over || w.log.length >= MAX_ACTIONS || w.tick >= MAX_TICKS) return false;
  if (action.k === 'drop') {
    if (w.cooldown > 0 || typeof action.x !== 'number' || !(action.x > -1e9 && action.x < 1e9)) return false;
    const r = RADII[w.cur];
    const x = Math.max(r, Math.min(WORLD.w - r, Math.floor(action.x + 0.5)));
    addPiece(w, w.cur, x, WORLD.spawnY, 0, 2, false);
    w.cur = w.next;
    w.next = roll(w);
    w.cooldown = DROP_COOLDOWN;
    w.log.push({ t: w.tick, k: 'drop', x });
  } else if (action.k === 'wipe') {
    if (w.used.wipe) return false;
    let count = 0;
    for (const p of w.bodies) if (p.level <= 1) { p.dead = true; count++; }
    if (count === 0) return false;
    compact(w.bodies);
    compact(w.order);
    w.used.wipe = true;
    w.pending.push({ k: 'wipe', count });
    w.log.push({ t: w.tick, k: 'wipe' });
  } else if (action.k === 'shake') {
    if (w.used.shake || w.bodies.length === 0) return false;
    for (const p of w.bodies) {
      const h = hash((w.seed ^ Math.imul(p.id, 0x9e3779b1)) + w.tick);
      p.vx += (h % 801) / 100 - 4;
      p.vy -= 1.5 + ((h >>> 12) % 201) / 100;
    }
    w.used.shake = true;
    w.pending.push({ k: 'shake' });
    w.log.push({ t: w.tick, k: 'shake' });
  } else {
    return false;
  }
  w.lastAct = w.tick;
  wake(w);
  return true;
}

function land(p: Piece, events: GameEvent[]): void {
  p.landed = true;
  events.push({ k: 'land', id: p.id });
}

function findPairs(w: World): void {
  const o = w.order;
  // insertion sort: bottom edge descending, then id (a total order, so the result is unique)
  for (let i = 1; i < o.length; i++) {
    const p = o[i];
    const key = p.y + p.r;
    let j = i - 1;
    while (j >= 0) {
      const k = o[j].y + o[j].r;
      if (k > key || (k === key && o[j].id < p.id)) break;
      o[j + 1] = o[j];
      j--;
    }
    o[j + 1] = p;
  }
  let n = 0;
  for (let i = 0; i < o.length; i++) {
    const a = o[i];
    const top = a.y - a.r - MARGIN;
    for (let j = i + 1; j < o.length; j++) {
      const b = o[j];
      if (b.y + b.r < top) break;
      const dx = b.x - a.x, dy = b.y - a.y, rs = a.r + b.r + MARGIN;
      if (dx * dx + dy * dy < rs * rs) {
        w.pairs[n++] = a;
        w.pairs[n++] = b;
      }
    }
  }
  w.pairLen = n;
}

function solve(w: World, events: GameEvent[]): void {
  const pairs = w.pairs;
  for (let i = 0; i < w.pairLen; i += 2) {
    const a = pairs[i], b = pairs[i + 1];
    let dx = b.x - a.x, dy = b.y - a.y;
    const rs = a.r + b.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= rs * rs) continue;
    const d = Math.sqrt(d2);
    if (d > 0.0001) { dx /= d; dy /= d; } else { dx = 0; dy = -1; }
    const pen = Math.min(rs - d, MAX_CORRECTION);
    const wa = a.im / (a.im + b.im), wb = 1 - wa;
    a.x -= dx * pen * wa; a.y -= dy * pen * wa;
    b.x += dx * pen * wb; b.y += dy * pen * wb;
    const rx = b.x - b.px - (a.x - a.px), ry = b.y - b.py - (a.y - a.py);
    const along = rx * dx + ry * dy;
    const tx = rx - along * dx, ty = ry - along * dy;
    const len = Math.sqrt(tx * tx + ty * ty);
    if (len > 0.000001) {
      const k = Math.min(1, (FRICTION * pen) / len);
      a.x += tx * k * wa; a.y += ty * k * wa;
      b.x -= tx * k * wb; b.y -= ty * k * wb;
    }
    if (!a.landed) land(a, events);
    if (!b.landed) land(b, events);
  }
  for (const p of w.bodies) {
    if (p.x < p.r) p.x = p.r;
    else if (p.x > WORLD.w - p.r) p.x = WORLD.w - p.r;
    const floor = WORLD.h - p.r;
    if (p.y > floor) {
      const grip = (p.y - floor) * FLOOR_FRICTION;
      const moved = p.x - p.px;
      p.x -= Math.max(-grip, Math.min(grip, moved));
      p.y = floor;
      if (!p.landed) land(p, events);
    }
  }
}

function simulate(w: World, events: GameEvent[]): void {
  for (const p of w.bodies) { p.sx = p.x; p.sy = p.y; }
  findPairs(w);
  for (let s = 0; s < SUBSTEPS; s++) {
    for (const p of w.bodies) {
      p.vy += GRAVITY * H;
      p.px = p.x; p.py = p.y;
      p.x += p.vx * H; p.y += p.vy * H;
    }
    for (let it = 0; it < ITERATIONS; it++) solve(w, events);
    for (const p of w.bodies) {
      p.vx = Math.max(-MAX_SIDE, Math.min(MAX_SIDE, ((p.x - p.px) / H) * DAMPING));
      p.vy = Math.max(-MAX_RISE, Math.min(MAX_FALL, ((p.y - p.py) / H) * DAMPING));
    }
  }
}

function merge(w: World, events: GameEvent[]): void {
  const pairs = w.pairs;
  let merged = false;
  for (let i = 0; i < w.pairLen; i += 2) {
    const a = pairs[i], b = pairs[i + 1];
    if (a.dead || b.dead || a.level !== b.level) continue;
    const dx = b.x - a.x, dy = b.y - a.y, rs = a.r + b.r + TOUCH;
    if (dx * dx + dy * dy > rs * rs) continue;
    a.dead = true;
    b.dead = true;
    merged = true;
    w.combo = w.tick - w.lastMerge <= COMBO_TICKS ? Math.min(MAX_COMBO, w.combo + 1) : 1;
    w.lastMerge = w.tick;
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    if (a.level === MAX_LEVEL) {
      const gain = GOLDEN_BONUS * w.combo;
      w.score += gain;
      events.push({ k: 'golden', x, y, points: gain });
      continue;
    }
    const level = a.level + 1;
    const r = RADII[level];
    const gain = points(level) * w.combo;
    w.score += gain;
    w.best = Math.max(w.best, level);
    const p = addPiece(w, level, Math.max(r, Math.min(WORLD.w - r, x)), Math.min(WORLD.h - r, y),
      (a.vx + b.vx) / 4, (a.vy + b.vy) / 4, true);
    // small outward pop on the neighbours
    for (const q of w.bodies) {
      if (q === p || q.dead) continue;
      const ox = q.x - p.x, oy = q.y - p.y, reach = p.r + q.r + 6;
      const d2 = ox * ox + oy * oy;
      if (d2 >= reach * reach || d2 === 0) continue;
      const d = Math.sqrt(d2);
      q.vx += (ox / d) * 1.2;
      q.vy += (oy / d) * 1.2;
    }
    events.push({ k: 'merge', level, x: p.x, y: p.y, points: gain, combo: w.combo });
  }
  if (merged) {
    compact(w.bodies);
    compact(w.order);
    wake(w);
  }
}

/** True if a settled piece sticks out above the line. */
function isAbove(w: World): boolean {
  for (const p of w.bodies) {
    if (p.y - p.r < WORLD.line && p.landed && w.tick - p.born >= FRESH_TICKS) return true;
  }
  return false;
}

/** Advances one tick (1/60 s). Does nothing once the game is over. */
export function step(state: GameState): GameEvent[] {
  const w = state as World;
  if (w.over) return [];
  const events: GameEvent[] = w.pending.length ? w.pending.splice(0) : [];
  w.tick++;
  if (w.cooldown > 0) w.cooldown--;
  if (w.combo > 0 && w.tick - w.lastMerge > COMBO_TICKS) w.combo = 0;

  if (!w.asleep) {
    if (w.tick - w.lastAct > SETTLE_TICKS) {
      w.asleep = true; // frozen until the next action
    } else {
      simulate(w, events);
      let quiet = true;
      for (const p of w.bodies) {
        p.angle += (p.x - p.sx) / p.r;
        if (Math.abs(p.x - p.sx) > QUIET_MOVE || Math.abs(p.y - p.sy) > QUIET_MOVE) quiet = false;
      }
      w.calm = quiet ? w.calm + 1 : 0;
      merge(w, events);
      w.above = isAbove(w);
      // stay awake while a young piece could still turn into a danger
      if (w.calm >= QUIET_TICKS && w.tick - w.lastAct >= FRESH_TICKS) {
        w.asleep = true;
        for (const p of w.bodies) { p.vx = 0; p.vy = 0; }
      }
    }
  }

  if (w.above) w.dangerTicks++;
  else if (w.dangerTicks > 0) w.dangerTicks = Math.max(0, w.dangerTicks - 2);
  w.danger = Math.min(1, w.dangerTicks / DANGER_TICKS);
  if (w.dangerTicks >= DANGER_TICKS) {
    w.over = true;
    events.push({ k: 'over' });
  }
  return events;
}

/** Lets the pile finish after the player stops, exactly as replay() does. */
export function settle(state: GameState): void {
  const w = state as World;
  const end = w.lastAct + SETTLE_TICKS;
  while (!w.over && w.tick < end) step(w);
}

const BAD: ReplayResult = { score: 0, ticks: 0, best: 0, over: false, valid: false };

function wellFormed(log: unknown): log is Action[] {
  if (!Array.isArray(log) || log.length > MAX_ACTIONS) return false;
  let last = 0;
  for (const a of log as unknown[]) {
    if (typeof a !== 'object' || a === null) return false;
    const { t, k, x } = a as { t?: unknown; k?: unknown; x?: unknown };
    if (typeof t !== 'number' || Math.floor(t) !== t || t < last || t >= MAX_TICKS) return false;
    if (k === 'drop') {
      if (typeof x !== 'number' || Math.floor(x) !== x || x < 0 || x > WORLD.w) return false;
    } else if (k !== 'wipe' && k !== 'shake') return false;
    last = t;
  }
  return true;
}

/** Recomputes a game from its inputs. valid=false (score 0) for a malformed, unordered or illegal log. */
export function replay(seed: number, log: Action[]): ReplayResult {
  if (!wellFormed(log)) return { ...BAD };
  const w = createGame(seed) as World;
  for (let i = 0; i < log.length; i++) {
    const a = log[i];
    while (!w.over && w.tick < a.t) {
      // frozen pile with a calm danger meter: nothing can change, so jump ahead
      if (w.asleep && !w.above && w.dangerTicks === 0 && w.pending.length === 0) {
        w.cooldown = Math.max(0, w.cooldown - (a.t - w.tick));
        w.tick = a.t;
        if (w.tick - w.lastMerge > COMBO_TICKS) w.combo = 0;
      } else step(w);
    }
    if (!act(w, a)) return { ...BAD };
    // an honest client never logs an unclamped x
    const done = w.log[i];
    if (a.k === 'drop' && done.k === 'drop' && done.x !== a.x) return { ...BAD };
  }
  settle(w);
  return { score: w.score, ticks: w.tick, best: w.best, over: w.over, valid: true };
}
