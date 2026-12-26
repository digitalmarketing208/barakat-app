// Balance simulation: `npx tsx scripts/game-tune.ts [games]`
import { act, createGame, points, replay, step } from '../src/game/engine';
import { FRAMES } from '../src/game/frames';
import { TICK_HZ, WORLD, type GameState } from '../src/game/types';

export type Bot = (s: GameState, rnd: () => number) => number;

export function prng(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomBot: Bot = (s, rnd) => Math.floor(rnd() * WORLD.w);

/** Where a level `level` piece dropped flat at x would first come to rest. */
function landing(s: GameState, x: number, level: number): { y: number; hit: number } {
  const r = FRAMES[level].h / 2, hl = FRAMES[level].w / 2 - r;
  let y = WORLD.h - r, hit = -1;
  for (const b of s.bodies) {
    const br = FRAMES[b.level].h / 2, bl = FRAMES[b.level].w / 2 - br, rs = r + br;
    if (Math.abs(b.x - x) >= hl + bl + rs) continue;
    for (let i = -3; i <= 3; i++) {
      const px = b.x + (b.ux * bl * i) / 3, py = b.y + (b.uy * bl * i) / 3;
      const dx = Math.max(0, Math.abs(px - x) - hl);
      if (dx >= rs) continue;
      const top = py - Math.sqrt(rs * rs - dx * dx);
      if (top < y) { y = top; hit = b.level; }
    }
  }
  return { y, hit };
}

function evaluate(s: GameState, x: number, level: number): number {
  const r = FRAMES[level].h / 2;
  const { y, hit } = landing(s, x, level);
  // deep is good; landing on an equal piece is best; landing on a smaller one traps it
  let v = y + r;
  if (hit === level) v += 300;
  else if (hit >= 0 && hit < level) v -= 40 * (level - hit);
  else if (hit >= 0) v -= 6 * (hit - level);
  // keep big pieces on the left
  v -= (level - 2) * x * 0.08;
  return v;
}

const columns = (level: number) => {
  const half = FRAMES[level].w / 2;
  return Array.from({ length: 25 }, (_, i) => Math.floor(half + (i * (WORLD.w - 2 * half)) / 24));
};

/** "Casual player": aims at the same level, with a shaky thumb and one careless drop in three. */
export const casualBot: Bot = (s, rnd) => {
  if (rnd() < 0.33) return Math.floor(rnd() * WORLD.w);
  let best = 0, bv = -1e9;
  for (const x of columns(s.cur)) {
    const v = evaluate(s, x, s.cur) + rnd() * 60;
    if (v > bv) { bv = v; best = x; }
  }
  return best + Math.floor(rnd() * 31) - 15;
};

export const greedyBot: Bot = (s) => {
  let best = 0, bv = -1e9;
  for (const x of columns(s.cur)) {
    const v = evaluate(s, x, s.cur);
    if (v > bv) { bv = v; best = x; }
  }
  return best;
};

/** Also considers where the next piece could go afterwards. */
export const lookBot: Bot = (s) => {
  let best = 0, bv = -1e9;
  for (const x of columns(s.cur)) {
    const { y, hit } = landing(s, x, s.cur);
    const ghost = { ...s, bodies: hit === s.cur ? s.bodies : [...s.bodies, { id: -1, level: s.cur, x, y, vx: 0, vy: 0, ux: 1, uy: 0, w: 0 }] };
    let nv = -1e9;
    for (const nx of columns(s.next)) nv = Math.max(nv, evaluate(ghost, nx, s.next));
    const v = evaluate(s, x, s.cur) + 0.5 * nv;
    if (v > bv) { bv = v; best = x; }
  }
  return best;
};

/** Plays one game, one drop every `every` ticks. */
export function play(seed: number, bot: Bot, every = 60, maxDrops = 3000): GameState {
  const s = createGame(seed);
  const rnd = prng(seed * 7 + 1);
  let drops = 0;
  while (!s.over && drops < maxDrops) {
    if (act(s, { t: s.tick, k: 'drop', x: bot(s, rnd) })) drops++;
    for (let i = 0; i < every && !s.over; i++) step(s);
  }
  return s;
}

const SECONDS_PER_DROP = 1.4;

function main() {
  const n = Number(process.argv[2]) || 200;
  const pct = (a: number[], p: number) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
  for (const [name, bot] of [['random', randomBot], ['casual', casualBot], ['greedy', greedyBot], ['lookahead', lookBot]] as const) {
    const scores: number[] = [], drops: number[] = [], best = new Array(10).fill(0);
    let longest = createGame(0);
    for (let seed = 1; seed <= n; seed++) {
      const s = play(seed, bot);
      scores.push(s.score);
      drops.push(s.log.length);
      best[s.best]++;
      if (s.log.length > longest.log.length) longest = s;
    }
    scores.sort((a, b) => a - b);
    drops.sort((a, b) => a - b);
    const t0 = performance.now();
    const r = replay(longest.seed, longest.log);
    console.log(name,
      `\n  score p10/50/60/85/96/max ${[0.1, 0.5, 0.6, 0.85, 0.96, 1].map((p) => pct(scores, p)).join(' / ')}`,
      `\n  drops p10/50/90 ${[0.1, 0.5, 0.9].map((p) => pct(drops, p)).join(' / ')}; median minutes at ${SECONDS_PER_DROP}s/drop ${(pct(drops, 0.5) * SECONDS_PER_DROP / 60).toFixed(1)}`,
      `\n  best level counts ${best.join(',')}`,
      `\n  longest replay: ${longest.log.length} drops, ${(longest.tick / TICK_HZ).toFixed(0)}s game, ${(performance.now() - t0).toFixed(0)} ms, match=${r.score === longest.score}`);
  }
  console.log('points per level', Array.from({ length: 10 }, (_, i) => points(i)).join(','));
}

if (/game-tune\.ts$/.test(process.argv[1] ?? '')) main();
