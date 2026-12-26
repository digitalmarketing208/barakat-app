// Barakat Merge – pure deterministic engine (rigid capsules, position-based dynamics); runs in the app and in the Cloudflare Worker.
// Only + - * / Math.sqrt/floor/min/max/abs and Math.imul, so every JS engine computes the same numbers.
// vx, vy are world units per tick; w is radians per tick. Each body is a capsule of radius h/2 and
// total length w (see frames.ts). A capsule looks the same physically when (ux,uy) is negated, so the
// engine keeps ux >= -FLIP and the frame image is never shown upside down (no damage to the physics).
import { FRAMES } from './frames';
import { WORLD, DROP_COOLDOWN, MAX_LEVEL, type Action, type Body, type GameEvent, type GameState, type ReplayResult } from './types';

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

const SUBSTEPS = 4, ITERATIONS = 3, H = 1 / SUBSTEPS;
const GRAVITY = 0.35, DAMPING = 0.998, SPIN_DAMPING = 0.985;
const RIGHTING = 1.2; // mild pull back to level
const FLIP = 0.25;
const LEVEL_ENOUGH = 0.06; // no righting torque on a nearly level piece, so flat stacks can rest
const MAX_FALL = 8, MAX_RISE = 3, MAX_SIDE = 5, MAX_SPIN = 0.15;
const MAX_CORRECTION = 1.5, FRICTION = 0.7, WALL_FRICTION = 0.7;
const SLOW = 0.5, SLOW_SPIN = 0.01, CALM = 0.7;
const PARALLEL = 0.15; // |sin| of the angle under which two contact points are used
const MARGIN = 12, TOUCH = 0.8;
const FRESH_TICKS = 60; // a dropped piece cannot count as danger before this age
const QUIET_MOVE = 0.04, QUIET_TICKS = 30, FORCE_SLEEP = 180;
/**
 * Chance (out of 100) of being handed level 0..4. The mix gets bulkier as the game goes on,
 * which is what keeps a game short: stage 1 up to piece 20, stage 2 up to piece 45, then stage 3.
 */
const SPAWN_WEIGHTS = [[24, 26, 24, 16, 10], [8, 12, 20, 30, 30], [4, 6, 15, 30, 45]] as const;
const STAGE_ENDS = [20, 45] as const;

/** Points for creating a piece of `level` (triangular numbers), before the combo multiplier. */
export const points = (level: number): number => (level * (level + 1)) / 2;

interface Piece extends Body {
  r: number; hl: number; // capsule radius and half length of its core segment
  ext: number; im: number; ii: number; // bounding radius, inverse mass, inverse inertia
  px: number; py: number; pux: number; puy: number;
  sx: number; sy: number; sux: number; suy: number;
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

function addPiece(w: World, level: number, x: number, y: number, vx: number, vy: number, ux: number, uy: number, landed: boolean): Piece {
  const f = FRAMES[level];
  const r = f.h / 2;
  const p: Piece = {
    id: w.nextId++, level, x, y, vx, vy, ux, uy, w: 0,
    r, hl: f.w / 2 - r, ext: f.w / 2, im: 1 / f.w, ii: 12 / (f.w * (f.w * f.w + f.h * f.h)),
    px: x, py: y, pux: ux, puy: uy, sx: x, sy: y, sux: ux, suy: uy, born: w.tick, landed, dead: false,
  };
  confine(p);
  w.bodies.push(p);
  w.order.push(p);
  return p;
}

/** Hard guarantee that no part of a piece is outside the walls or floor. */
function confine(p: Piece): void {
  const ex = Math.abs(p.ux) * p.hl + p.r;
  if (p.x < ex) p.x = ex;
  else if (p.x > WORLD.w - ex) p.x = WORLD.w - ex;
  const floor = WORLD.h - Math.abs(p.uy) * p.hl - p.r;
  if (p.y > floor) p.y = floor;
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
    const half = FRAMES[w.cur].w / 2;
    // whole units, with the whole piece inside the walls
    const x = Math.max(-Math.floor(-half), Math.min(Math.floor(WORLD.w - half), Math.floor(action.x + 0.5)));
    addPiece(w, w.cur, x, WORLD.spawnY, 0, 2, 1, 0, false);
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
      p.w += (((h >>> 20) % 101) - 50) / 1000;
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
    const key = p.y + p.ext;
    let j = i - 1;
    while (j >= 0) {
      const k = o[j].y + o[j].ext;
      if (k > key || (k === key && o[j].id < p.id)) break;
      o[j + 1] = o[j];
      j--;
    }
    o[j + 1] = p;
  }
  let n = 0;
  for (let i = 0; i < o.length; i++) {
    const a = o[i];
    const top = a.y - a.ext - MARGIN;
    for (let j = i + 1; j < o.length; j++) {
      const b = o[j];
      if (b.y + b.ext < top) break;
      const dx = b.x - a.x, dy = b.y - a.y, rs = a.ext + b.ext + MARGIN;
      if (dx * dx + dy * dy < rs * rs) {
        w.pairs[n++] = a;
        w.pairs[n++] = b;
      }
    }
  }
  w.pairLen = n;
}

function rotate(p: Piece, angle: number): void {
  const x = p.ux - p.uy * angle, y = p.uy + p.ux * angle;
  const len = Math.sqrt(x * x + y * y);
  p.ux = x / len;
  p.uy = y / len;
}

/** Contact between the core points (ax,ay) of a and (bx,by) of b, with position-based friction. */
function contact(a: Piece, b: Piece, ax: number, ay: number, bx: number, by: number, events: GameEvent[]): void {
  let nx = bx - ax, ny = by - ay;
  const rs = a.r + b.r;
  const d2 = nx * nx + ny * ny;
  if (d2 >= rs * rs) return;
  let d = Math.sqrt(d2);
  if (d > 0.0001) { nx /= d; ny /= d; } else {
    // the cores cross: separate along the line between the centres
    nx = b.x - a.x; ny = b.y - a.y;
    const c = Math.sqrt(nx * nx + ny * ny);
    if (c > 0.0001) { nx /= c; ny /= c; } else { nx = 0; ny = -1; }
    d = 0;
  }
  const rax = ax + nx * a.r - a.x, ray = ay + ny * a.r - a.y;
  const rbx = bx - nx * b.r - b.x, rby = by - ny * b.r - b.y;
  // relative movement of the two touching points during this substep
  const aAlong = rax * a.ux + ray * a.uy, aAcross = a.ux * ray - a.uy * rax;
  const bAlong = rbx * b.ux + rby * b.uy, bAcross = b.ux * rby - b.uy * rbx;
  const mx = (b.x + rbx - (b.px + b.pux * bAlong - b.puy * bAcross)) - (a.x + rax - (a.px + a.pux * aAlong - a.puy * aAcross));
  const my = (b.y + rby - (b.py + b.puy * bAlong + b.pux * bAcross)) - (a.y + ray - (a.py + a.puy * aAlong + a.pux * aAcross));
  const ca = rax * ny - ray * nx, cb = rbx * ny - rby * nx;
  const push = Math.min(rs - d, MAX_CORRECTION) / (a.im + a.ii * ca * ca + b.im + b.ii * cb * cb);
  a.x -= nx * push * a.im; a.y -= ny * push * a.im;
  b.x += nx * push * b.im; b.y += ny * push * b.im;
  rotate(a, -a.ii * ca * push);
  rotate(b, b.ii * cb * push);
  const along = mx * nx + my * ny;
  let tx = mx - along * nx, ty = my - along * ny;
  const len = Math.sqrt(tx * tx + ty * ty);
  if (len > 0.000001) {
    tx /= len; ty /= len;
    const fa = rax * ty - ray * tx, fb = rbx * ty - rby * tx;
    const grip = Math.min(len / (a.im + a.ii * fa * fa + b.im + b.ii * fb * fb), FRICTION * push);
    a.x += tx * grip * a.im; a.y += ty * grip * a.im;
    b.x -= tx * grip * b.im; b.y -= ty * grip * b.im;
    rotate(a, a.ii * fa * grip);
    rotate(b, -b.ii * fb * grip);
  }
  if (!a.landed) land(a, events);
  if (!b.landed) land(b, events);
}

/** Closest core points of two capsules are written here (no allocation). */
const near = { ax: 0, ay: 0, bx: 0, by: 0 };

function closest(a: Piece, b: Piece): void {
  const rx = a.x - b.x, ry = a.y - b.y;
  const k = a.ux * b.ux + a.uy * b.uy;
  const c = a.ux * rx + a.uy * ry, f = b.ux * rx + b.uy * ry;
  const den = 1 - k * k;
  let s = den > 0.000001 ? Math.max(-a.hl, Math.min(a.hl, (k * f - c) / den)) : 0;
  let t = k * s + f;
  if (t < -b.hl || t > b.hl) {
    t = t < 0 ? -b.hl : b.hl;
    s = Math.max(-a.hl, Math.min(a.hl, k * t - c));
  }
  near.ax = a.x + a.ux * s; near.ay = a.y + a.uy * s;
  near.bx = b.x + b.ux * t; near.by = b.y + b.uy * t;
}

/** Contact of a with the point of b nearest to position s along a's core. */
function sideContact(a: Piece, b: Piece, s: number, events: GameEvent[]): void {
  const ax = a.x + a.ux * s, ay = a.y + a.uy * s;
  const t = Math.max(-b.hl, Math.min(b.hl, (ax - b.x) * b.ux + (ay - b.y) * b.uy));
  contact(a, b, ax, ay, b.x + b.ux * t, b.y + b.uy * t, events);
}

function collide(a: Piece, b: Piece, flip: boolean, events: GameEvent[]): void {
  const dx = b.x - a.x, dy = b.y - a.y, reach = a.ext + b.ext;
  if (dx * dx + dy * dy >= reach * reach) return;
  if (Math.abs(a.ux * b.uy - a.uy * b.ux) < PARALLEL) {
    // nearly parallel: two points across the overlap, so that stacks lie flat
    const mid = dx * a.ux + dy * a.uy;
    const half = Math.abs(a.ux * b.ux + a.uy * b.uy) * b.hl;
    const lo = Math.max(-a.hl, mid - half), hi = Math.min(a.hl, mid + half);
    if (hi - lo > 1) {
      // alternate which end goes first, so the pile does not creep to one side
      sideContact(a, b, flip ? hi : lo, events);
      sideContact(a, b, flip ? lo : hi, events);
      return;
    }
  }
  closest(a, b);
  contact(a, b, near.ax, near.ay, near.bx, near.by, events);
}

/** One end of a piece against a wall or the floor; (nx,ny) points into the play area. */
function plane(p: Piece, end: number, nx: number, ny: number, depth: number, events: GameEvent[]): void {
  const rx = p.ux * p.hl * end - nx * p.r, ry = p.uy * p.hl * end - ny * p.r;
  const along = rx * p.ux + ry * p.uy, across = p.ux * ry - p.uy * rx;
  const mx = p.x + rx - (p.px + p.pux * along - p.puy * across);
  const my = p.y + ry - (p.py + p.puy * along + p.pux * across);
  const c = rx * ny - ry * nx;
  const push = depth / (p.im + p.ii * c * c);
  p.x += nx * push * p.im; p.y += ny * push * p.im;
  rotate(p, p.ii * c * push);
  const tx = -ny, ty = nx;
  const slide = mx * tx + my * ty;
  const f = rx * ty - ry * tx;
  const most = WALL_FRICTION * push;
  const grip = Math.max(-most, Math.min(most, slide / (p.im + p.ii * f * f)));
  p.x -= tx * grip * p.im; p.y -= ty * grip * p.im;
  rotate(p, -p.ii * f * grip);
  if (ny < 0 && !p.landed) land(p, events);
}

function solve(w: World, flip: boolean, events: GameEvent[]): void {
  const pairs = w.pairs;
  for (let i = 0; i < w.pairLen; i += 2) collide(pairs[i], pairs[i + 1], flip, events);
  for (const p of w.bodies) {
    for (let end = -1; end <= 1; end += 2) {
      const floor = p.y + p.uy * p.hl * end + p.r - WORLD.h;
      if (floor > 0) plane(p, end, 0, -1, floor, events);
      const left = p.r - (p.x + p.ux * p.hl * end);
      if (left > 0) plane(p, end, 1, 0, left, events);
      const right = p.x + p.ux * p.hl * end + p.r - WORLD.w;
      if (right > 0) plane(p, end, -1, 0, right, events);
    }
  }
}

function simulate(w: World, events: GameEvent[]): void {
  for (const p of w.bodies) { p.sx = p.x; p.sy = p.y; p.sux = p.ux; p.suy = p.uy; }
  findPairs(w);
  for (let s = 0; s < SUBSTEPS; s++) {
    for (const p of w.bodies) {
      p.vy += GRAVITY * H;
      if (p.uy > LEVEL_ENOUGH || p.uy < -LEVEL_ENOUGH) p.w -= (RIGHTING * p.uy * H) / p.ext; // weaker on long pieces, like gravity
      p.px = p.x; p.py = p.y; p.pux = p.ux; p.puy = p.uy;
      p.x += p.vx * H; p.y += p.vy * H;
      rotate(p, p.w * H);
    }
    for (let it = 0; it < ITERATIONS; it++) solve(w, it % 2 === 1, events);
    for (const p of w.bodies) {
      confine(p);
      p.vx = Math.max(-MAX_SIDE, Math.min(MAX_SIDE, ((p.x - p.px) / H) * DAMPING));
      p.vy = Math.max(-MAX_RISE, Math.min(MAX_FALL, ((p.y - p.py) / H) * DAMPING));
      p.w = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, ((p.pux * p.uy - p.puy * p.ux) / H) * SPIN_DAMPING));
      // bleed off slow creeping and rocking so the pile comes to rest
      if (p.vx * p.vx + p.vy * p.vy < SLOW * SLOW && p.w * p.w < SLOW_SPIN * SLOW_SPIN) {
        p.vx *= CALM; p.vy *= CALM; p.w *= CALM;
      }
      if (p.ux < -FLIP) { p.ux = -p.ux; p.uy = -p.uy; }
    }
  }
}

function merge(w: World, events: GameEvent[]): void {
  const pairs = w.pairs;
  let merged = false;
  for (let i = 0; i < w.pairLen; i += 2) {
    const a = pairs[i], b = pairs[i + 1];
    if (a.dead || b.dead || a.level !== b.level) continue;
    closest(a, b);
    const gx = near.bx - near.ax, gy = near.by - near.ay, rs = a.r + b.r + TOUCH;
    if (gx * gx + gy * gy > rs * rs) continue;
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
    const gain = points(level) * w.combo;
    w.score += gain;
    w.best = Math.max(w.best, level);
    // average orientation (the two axes have no direction, so align them first)
    const sign = a.ux * b.ux + a.uy * b.uy < 0 ? -1 : 1;
    let ux = a.ux + b.ux * sign, uy = a.uy + b.uy * sign;
    const len = Math.sqrt(ux * ux + uy * uy);
    ux /= len; uy /= len;
    if (ux < 0) { ux = -ux; uy = -uy; }
    const p = addPiece(w, level, x, y, (a.vx + b.vx) / 4, (a.vy + b.vy) / 4, ux, uy, true);
    // small outward pop on the neighbours
    for (const q of w.bodies) {
      if (q === p || q.dead) continue;
      const ox = q.x - p.x, oy = q.y - p.y, reach = p.ext + q.ext;
      const d2 = ox * ox + oy * oy;
      if (d2 >= reach * reach || d2 === 0) continue;
      const d = Math.sqrt(d2);
      q.vx += (ox / d) * 0.8;
      q.vy += (oy / d) * 0.8;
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
    if (p.y - Math.abs(p.uy) * p.hl - p.r < WORLD.line && p.landed && w.tick - p.born >= FRESH_TICKS) return true;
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
        if (Math.abs(p.x - p.sx) > QUIET_MOVE || Math.abs(p.y - p.sy) > QUIET_MOVE ||
          (Math.abs(p.ux - p.sux) + Math.abs(p.uy - p.suy)) * p.hl > QUIET_MOVE) quiet = false;
      }
      w.calm = quiet ? w.calm + 1 : 0;
      merge(w, events);
      w.above = isAbove(w);
      // stay awake while a young piece could still turn into a danger
      const still = w.tick - Math.max(w.lastAct, w.lastMerge);
      if ((w.calm >= QUIET_TICKS && w.tick - w.lastAct >= FRESH_TICKS) || still >= FORCE_SLEEP) {
        w.asleep = true;
        for (const p of w.bodies) { p.vx = 0; p.vy = 0; p.w = 0; }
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
