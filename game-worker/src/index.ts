// Barakat Merge – Cloudflare Worker + D1. Endpoints: docs/GAME.md. Deploy: game-worker/README.md.
import { replay as engineReplay, MAX_ACTIONS } from '../../src/game/engine';
import { replayLens as engineReplayLens } from '../../src/lensgame/engine';
import { TICK_HZ } from '../../src/game/types';
import type { LensAction } from '../../src/lensgame/types';
import type {
  Action, BoardResponse, BoardRow, Coupon, FinishResponse, GameConfig, GameError, GameKind,
  MeGameResponse, RewardTier,
} from '../../src/game/types';

// Only the parts of the D1 / service binding API used here (avoids @cloudflare/workers-types).
export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
export interface D1Like {
  prepare(sql: string): D1Statement;
  batch(statements: D1Statement[]): Promise<{ meta: { changes: number } }[]>;
}
export interface Env {
  DB: D1Like;
  REWARDS_API: string;
  /** service binding to the Rewards Worker (optional; plain fetch otherwise) */
  REWARDS?: { fetch: (url: string, init?: RequestInit) => Promise<Response> };
  TOKEN_SECRET: string;
  ADMIN_KEY: string;
  TIERS?: string;
  /** same tier ids as TIERS, only the scores are read */
  LENS_TIERS?: string;
  WEEKLY_PRIZE?: string;
  LICENCE_NO?: string;
  ENABLED?: string;
  START_AT?: string;
  END_AT?: string;
  /** games scoring at least this are held for review */
  FLAG_SCORE?: string;
  LENS_FLAG_SCORE?: string;
  /** "0" stops new games */
  GAME_ONLINE?: string;
}

export const DEFAULT_TIERS: RewardTier[] = [
  { id: 't5', score: 1600, percent: 5, min_order_sar: 0 },
  { id: 't10', score: 2100, percent: 10, min_order_sar: 200 },
  { id: 't15', score: 2900, percent: 15, min_order_sar: 400 },
];
const DEFAULT_FLAG_SCORE = 7000;
export const DEFAULT_LENS_SCORES: Record<string, number> = { t5: 10000, t10: 30000, t15: 50000 }; // scripts/lens-tune.ts: players learn, so levels follow good and expert rounds
const DEFAULT_LENS_FLAG_SCORE = 75000;

const DAY = 86400_000;
const RIYADH = 3 * 3600_000; // UTC+3, no daylight saving
const GAME_TTL = 3600_000;
const START_GAP = 3000;
const STARTS_PER_DAY = 60;
const SLACK_TICKS = 3 * TICK_HZ;
const MAX_BODY = 256 * 1024;
const AUTH_TTL = 5 * 60_000;

/** The Sunday (Riyadh) that starts the week of `now`. */
export function weekOf(now: number): string {
  const local = new Date(now + RIYADH);
  return new Date(local.getTime() - local.getUTCDay() * DAY).toISOString().slice(0, 10);
}
export function weekEndsAt(week: string): string {
  return new Date(Date.parse(week + 'T00:00:00Z') + 7 * DAY - RIYADH).toISOString();
}

class Fail extends Error {
  constructor(readonly code: GameError, readonly status: number) { super(code); }
}
const badRequest = () => new Fail('bad_request', 400);

function mergeTiers(env: Env): RewardTier[] {
  try {
    const t = JSON.parse(env.TIERS || '') as RewardTier[];
    const good = Array.isArray(t) && t.length > 0 && t.every((x) =>
      typeof x?.id === 'string' && x.score > 0 && x.percent > 0 && x.percent < 100 && x.min_order_sar >= 0);
    if (good) return t;
  } catch { /* default */ }
  return DEFAULT_TIERS;
}

/** Lens tiers share ids, percent and minimum order with TIERS (one code per tier per week covers both games). */
function tiersOf(env: Env, game: GameKind = 'merge'): RewardTier[] {
  const base = mergeTiers(env);
  if (game === 'merge') return base;
  let scores = DEFAULT_LENS_SCORES;
  try {
    const t = JSON.parse(env.LENS_TIERS || '') as { id: string; score: number }[];
    if (Array.isArray(t) && t.length && t.every((x) => typeof x?.id === 'string' && x.score > 0)) {
      scores = Object.fromEntries(t.map((x) => [x.id, x.score]));
    }
  } catch { /* default */ }
  return base.filter((t) => scores[t.id] > 0).map((t) => ({ ...t, score: scores[t.id] }));
}

function gameOf(v: unknown): GameKind {
  if (v === undefined || v === null) return 'merge';
  if (v === 'merge' || v === 'lens') return v;
  throw badRequest();
}

/** Saudi competition rules: a licence with fixed dates. Anything missing means no prizes and no codes. */
export function prizesOn(env: Env, now: number): boolean {
  const from = Date.parse(env.START_AT || ''), to = Date.parse(env.END_AT || '');
  return !!env.LICENCE_NO?.trim() && env.ENABLED === '1' && now >= from && now <= to;
}

function weeklyPrize(env: Env): GameConfig['weekly_prize'] {
  try {
    const p = JSON.parse(env.WEEKLY_PRIZE || 'null') as GameConfig['weekly_prize'];
    return p && p.ar && p.en && p.winners > 0 ? { ...p, game: p.game === 'lens' ? 'lens' : 'merge' } : null;
  } catch { return null; }
}

// ---------- crypto ----------
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, '0')).join('');
const sha256 = async (s: string) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));

export async function memberRef(secret: string, id: string | number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(String(id)))).slice(0, 32);
}

/** Compares digests, so neither the length nor the position of a mismatch shows in the timing. */
async function sameKey(a: string, b: string): Promise<boolean> {
  const [x, y] = [await sha256(a), await sha256(b)];
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

// ---------- anti-bot ----------
/** Reasons to hold a verified game for review. Never a rejection. */
export function suspicious(log: Action[], score: number, flagScore: number): string[] {
  const out: string[] = [];
  if (score >= flagScore) out.push('score');
  const drops = log.filter((a) => a.k === 'drop');
  if (drops.length >= 25) {
    const gaps = drops.slice(1).map((d, i) => d.t - drops[i].t);
    const mean = gaps.reduce((s, g) => s + g, 0) / gaps.length;
    const sd = Math.sqrt(gaps.reduce((s, g) => s + (g - mean) * (g - mean), 0) / gaps.length);
    if (sd / mean < 0.08) out.push('cadence');
    // people rarely hit the very first tick the cooldown allows
    if (gaps.filter((g) => g === 30).length / gaps.length > 0.5) out.push('frame_perfect');
  }
  return out;
}

/** Same idea for Lens Rush: answers no person gives, or gives that evenly. `reactions` are ticks per pick. */
export function suspiciousLens(r: { score: number; wrong: number; reactions: number[] }, flagScore: number): string[] {
  const out: string[] = [];
  if (r.score >= flagScore) out.push('score');
  const n = r.reactions.length;
  if (n >= 10) {
    const mean = r.reactions.reduce((s, t) => s + t, 0) / n;
    if (mean < 0.75 * TICK_HZ) out.push('superhuman');
    const sd = Math.sqrt(r.reactions.reduce((s, t) => s + (t - mean) * (t - mean), 0) / n);
    if (n >= 15 && sd / mean < 0.12) out.push('cadence');
  }
  if (n >= 60 && r.wrong === 0) out.push('perfect_run');
  return out;
}

// ---------- shared queries ----------
interface Ranked { member: string; score: number; best: number; game_id: string; flags: string; rank: number; name: string | null }

/** Weekly best per member, best first, ties by earliest. `top` rows plus the row of `member`. */
async function ranking(env: Env, game: GameKind, week: string, top: number, member: string, prizeOnly = false): Promise<Ranked[]> {
  const { results } = await env.DB.prepare(
    `WITH mine AS (
       SELECT id, member, score, best, flags, finished_at,
              ROW_NUMBER() OVER (PARTITION BY member ORDER BY score DESC, finished_at, id) AS rn
       FROM games
       WHERE game = ? AND week = ? AND state = 'done' AND flagged = 0 AND removed = 0 AND score > 0 AND prize >= ?
         AND member NOT IN (SELECT member FROM excluded)
     ), ranked AS (
       SELECT id AS game_id, member, score, best, flags,
              ROW_NUMBER() OVER (ORDER BY score DESC, finished_at, id) AS rank
       FROM mine WHERE rn = 1
     )
     SELECT r.*, p.name FROM ranked r LEFT JOIN players p ON p.member = r.member
     WHERE r.rank <= ? OR r.member = ? ORDER BY r.rank`,
  ).bind(game, week, prizeOnly ? 1 : 0, top, member).all<Ranked>();
  return results;
}

async function weekBest(env: Env, game: GameKind, member: string, week: string): Promise<number> {
  const r = await env.DB.prepare(
    `SELECT MAX(score) AS s FROM games WHERE member = ? AND game = ? AND week = ? AND state = 'done' AND removed = 0`,
  ).bind(member, game, week).first<{ s: number | null }>();
  return r?.s ?? 0;
}

const isExcluded = async (env: Env, member: string) =>
  !!(await env.DB.prepare('SELECT 1 AS x FROM excluded WHERE member = ?').bind(member).first());

/**
 * Claims one code for the highest tier that `score` reaches, unless the member already has that tier or a
 * higher one this week. One statement, so two requests can never get the same code or two for one tier.
 */
async function issueCoupon(env: Env, game: GameKind, member: string, week: string, score: number, gameId: string, now: number): Promise<Coupon[]> {
  const tiers = tiersOf(env, game).slice().sort((a, b) => b.score - a.score);
  const tier = tiers.find((t) => score >= t.score);
  if (!tier || (await isExcluded(env, member))) return [];
  const covered = tiers.filter((t) => t.score >= tier.score).map((t) => t.id);
  const has = `SELECT 1 FROM codes WHERE member = ? AND week = ? AND tier IN (${covered.map(() => '?').join(',')})`;
  const row = await env.DB.prepare(
    `UPDATE codes SET member = ?, week = ?, claimed_at = ?, game_id = ?
     WHERE code = (SELECT code FROM codes WHERE tier = ? AND member IS NULL AND expires_at > ? ORDER BY expires_at, code LIMIT 1)
       AND member IS NULL AND NOT EXISTS (${has})
     RETURNING tier, percent, code, min_order_sar, expires_at`,
  ).bind(member, week, now, gameId, tier.id, new Date(now).toISOString(), member, week, ...covered).first<Coupon>();
  if (row) return [row];
  if (!(await env.DB.prepare(has).bind(member, week, ...covered).first())) console.warn('code pool empty for tier ' + tier.id);
  return [];
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  if (Number(request.headers.get('Content-Length') || 0) > MAX_BODY) throw badRequest();
  // count while reading: Content-Length may be missing or wrong
  const reader = request.body?.getReader();
  const decoder = new TextDecoder();
  let text = '', size = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) { await reader.cancel(); throw badRequest(); }
    text += decoder.decode(value, { stream: true });
  }
  try {
    const o = JSON.parse(text + decoder.decode() || '{}');
    if (o && typeof o === 'object' && !Array.isArray(o)) return o as Record<string, unknown>;
  } catch { /* below */ }
  throw badRequest();
}

interface Who { ref: string; name: string }
export interface Deps {
  now?: () => number;
  fetch?: (url: string, init?: RequestInit) => Promise<Response>;
  replay?: typeof engineReplay;
  replayLens?: typeof engineReplayLens;
}

export function createApp(deps: Deps = {}) {
  const clock = deps.now ?? (() => Date.now());
  const replay = deps.replay ?? engineReplay;
  const replayLens = deps.replayLens ?? engineReplayLens;
  /** SHA-256(token) -> member; per isolate, never persisted */
  const authCache = new Map<string, Who & { until: number }>();

  async function auth(request: Request, env: Env): Promise<Who> {
    const token = /^Bearer ([\x21-\x7e]{8,2048})$/.exec(request.headers.get('Authorization') || '')?.[1];
    if (!token) throw new Fail('unauthorized', 401);
    const key = await sha256(token);
    const hit = authCache.get(key);
    if (hit && hit.until > clock()) return hit;
    let res: Response;
    let data: { ok?: boolean; member?: { id?: unknown; name?: unknown } | null };
    try {
      const get = deps.fetch ?? (env.REWARDS ? env.REWARDS.fetch.bind(env.REWARDS) : fetch);
      res = await get(env.REWARDS_API.replace(/\/+$/, '') + '/me', {
        headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      if (res.status === 401) throw new Fail('unauthorized', 401);
      data = await res.json();
    } catch (e) {
      if (e instanceof Fail) throw e;
      throw new Fail('server', 502);
    }
    if (!res.ok || data.ok !== true) throw new Fail('server', 502);
    const id = data.member?.id;
    if (typeof id !== 'number' && typeof id !== 'string') throw new Fail('not_member', 403);
    const who = {
      ref: await memberRef(env.TOKEN_SECRET, id),
      name: String(data.member?.name ?? '').trim().split(/\s+/)[0].slice(0, 20),
      until: clock() + AUTH_TTL,
    };
    if (authCache.size >= 5000) authCache.clear();
    authCache.set(key, who);
    return who;
  }

  function config(env: Env): GameConfig {
    const now = clock(), on = prizesOn(env, now);
    return {
      enabled: env.GAME_ONLINE !== '0',
      prizes_on: on,
      licence_no: on ? env.LICENCE_NO!.trim() : null,
      tiers: tiersOf(env),
      lens_tiers: tiersOf(env, 'lens'),
      weekly_prize: on ? weeklyPrize(env) : null,
      week_ends_at: weekEndsAt(weekOf(now)),
    };
  }

  async function start(env: Env, who: Who, body: Record<string, unknown>) {
    if (env.GAME_ONLINE === '0') throw new Fail('disabled', 503);
    const game = gameOf(body.game);
    const now = clock();
    await env.DB.prepare(
      `DELETE FROM games WHERE member = ? AND created_at < ? AND state IN ('open','deleted')`,
    ).bind(who.ref, now - DAY).run();
    const id = crypto.randomUUID();
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    // both limits are checked by the insert itself, so parallel requests cannot pass them
    const r = await env.DB.prepare(
      `INSERT INTO games (id, member, game, seed, created_at, expires_at)
       SELECT ?, ?, ?, ?, ?, ?
       WHERE (SELECT COUNT(*) FROM games WHERE member = ? AND created_at > ?) < ?
         AND NOT EXISTS (SELECT 1 FROM games WHERE member = ? AND created_at > ?)`,
    ).bind(id, who.ref, game, seed, now, now + GAME_TTL, who.ref, now - DAY, STARTS_PER_DAY, who.ref, now - START_GAP).run();
    if (!r.meta.changes) throw new Fail('rate_limited', 429);
    return { game_id: id, seed };
  }

  async function finish(env: Env, who: Who, body: Record<string, unknown>): Promise<FinishResponse> {
    const gameId = body.game_id, log = body.log as (Action | LensAction)[];
    if (typeof gameId !== 'string' || gameId.length > 64 || !Array.isArray(log) || log.length > MAX_ACTIONS) throw badRequest();
    const now = clock();
    // claim first: a game is replayed once, even when two requests arrive together
    const game = await env.DB.prepare(
      `UPDATE games SET state = 'finishing' WHERE id = ? AND member = ? AND state = 'open' AND expires_at >= ?
       RETURNING game, seed, created_at`,
    ).bind(gameId, who.ref, now).first<{ game: GameKind; seed: number; created_at: number }>();
    if (!game) {
      const g = await env.DB.prepare('SELECT state FROM games WHERE id = ? AND member = ?')
        .bind(gameId, who.ref).first<{ state: string }>();
      if (!g || g.state === 'deleted') throw new Fail('not_found', 404); // also someone else's game
      if (g.state === 'open') throw new Fail('expired', 410);
      throw new Fail('duplicate', 409);
    }
    const reject = async () => {
      await env.DB.prepare(`UPDATE games SET state = 'rejected' WHERE id = ?`).bind(gameId).run();
      return new Fail('invalid_log', 422);
    };
    // the last input cannot be later than the time that has really passed (checked before the costly replay)
    const lastTick = Number(log[log.length - 1]?.t ?? 0);
    if (!(lastTick <= ((now - game.created_at) / 1000) * TICK_HZ + SLACK_TICKS)) throw await reject();
    let score = 0, best = 0, flags: string[] = [];
    if (game.game === 'lens') {
      const result = replayLens(game.seed, log as LensAction[]);
      if (!result.valid) throw await reject();
      score = result.score;
      best = result.right; // shown on the board
      flags = suspiciousLens(result, Number(env.LENS_FLAG_SCORE) || DEFAULT_LENS_FLAG_SCORE);
    } else {
      const result = replay(game.seed, log as Action[]);
      if (!result.valid) throw await reject();
      score = result.score;
      best = result.best;
      flags = suspicious(log as Action[], score, Number(env.FLAG_SCORE) || DEFAULT_FLAG_SCORE);
    }

    const week = weekOf(now);
    const before = await weekBest(env, game.game, who.ref, week);
    const prize = prizesOn(env, now);
    await env.DB.prepare(
      `UPDATE games SET state = 'done', finished_at = ?, week = ?, score = ?, best = ?, flags = ?, flagged = ?, prize = ?
       WHERE id = ? AND state = 'finishing'`,
    ).bind(now, week, score, best, flags.join(','), flags.length ? 1 : 0, prize ? 1 : 0, gameId).run();

    const coupons = prize && !flags.length ? await issueCoupon(env, game.game, who.ref, week, score, gameId, now) : [];
    const mine = (await ranking(env, game.game, week, 0, who.ref))[0];
    return {
      score,
      week_best: Math.max(before, score),
      rank: mine?.rank ?? null,
      new_best: score > before,
      coupons,
    };
  }

  async function board(env: Env, who: Who | null, game: GameKind): Promise<BoardResponse> {
    const week = weekOf(clock());
    const list = await ranking(env, game, week, 50, who?.ref ?? '');
    const rows: BoardRow[] = list.filter((r) => r.rank <= 50).map((r) => ({
      rank: r.rank,
      name: r.name || 'لاعب ' + String(parseInt(r.member.slice(0, 8), 16) % 10000).padStart(4, '0'),
      score: r.score,
      best: r.best,
      ...(r.member === who?.ref ? { me: true } : {}),
    }));
    const mine = list.find((r) => r.member === who?.ref);
    return { rows, me: mine ? { rank: mine.rank, score: mine.score } : null, week_ends_at: weekEndsAt(week) };
  }

  async function me(env: Env, who: Who): Promise<MeGameResponse> {
    const now = clock();
    const { results } = await env.DB.prepare(
      `SELECT tier, percent, code, min_order_sar, expires_at FROM codes
       WHERE member = ? AND expires_at > ? ORDER BY claimed_at DESC LIMIT 20`,
    ).bind(who.ref, new Date(now).toISOString()).all<Coupon>();
    const p = await env.DB.prepare('SELECT 1 AS x FROM players WHERE member = ?').bind(who.ref).first();
    const week = weekOf(now);
    const merge = await weekBest(env, 'merge', who.ref, week);
    const lens = await weekBest(env, 'lens', who.ref, week);
    return { coupons: results, show_name: !!p, week_best: merge, week_bests: { merge, lens } };
  }

  async function setShowName(env: Env, who: Who, body: Record<string, unknown>) {
    if (typeof body.show_name !== 'boolean') throw badRequest();
    if (body.show_name && who.name) {
      await env.DB.prepare(
        'INSERT INTO players (member, name) VALUES (?, ?) ON CONFLICT (member) DO UPDATE SET name = excluded.name',
      ).bind(who.ref, who.name).run();
    } else {
      await env.DB.prepare('DELETE FROM players WHERE member = ?').bind(who.ref).run();
    }
    return {};
  }

  /**
   * Removes the member's scores and name. Kept: the employee exclusion, this week's code claims and the
   * last 24 h of empty game rows, so that deleting cannot reset the one-code-per-week or daily limits.
   */
  async function remove(env: Env, who: Who) {
    const now = clock();
    await env.DB.batch([
      env.DB.prepare(`UPDATE codes SET member = 'gone:' || code, game_id = NULL WHERE member = ? AND week <> ?`)
        .bind(who.ref, weekOf(now)),
      env.DB.prepare('DELETE FROM games WHERE member = ? AND created_at <= ?').bind(who.ref, now - DAY),
      env.DB.prepare(
        `UPDATE games SET state = 'deleted', removed = 1, score = 0, best = 0, flags = '', flagged = 0,
                          prize = 0, week = NULL, finished_at = NULL WHERE member = ?`,
      ).bind(who.ref),
      env.DB.prepare('DELETE FROM players WHERE member = ?').bind(who.ref),
    ]);
    return {};
  }

  // ---------- admin ----------
  async function admin(request: Request, env: Env, url: URL) {
    const key = request.headers.get('X-Admin-Key') || '';
    if (!env.ADMIN_KEY || !(await sameKey(key, env.ADMIN_KEY))) throw new Fail('unauthorized', 401);
    const route = request.method + ' ' + url.pathname;
    const now = clock();

    if (route === 'GET /admin/winners') {
      const q = url.searchParams.get('week');
      const t = q ? Date.parse(q + 'T12:00:00Z') : now;
      if (!Number.isFinite(t)) throw badRequest();
      const week = weekOf(t);
      const game = gameOf(url.searchParams.get('game'));
      // only games finished while prizes were on can win
      const winners = (await ranking(env, game, week, 10, '', true)).map((r) => ({
        rank: r.rank, ref: r.member, name: r.name, score: r.score, game_id: r.game_id, flags: r.flags,
      }));
      const { results: review } = await env.DB.prepare(
        `SELECT id AS game_id, member AS ref, score, flags, prize FROM games
         WHERE game = ? AND week = ? AND state = 'done' AND flagged = 1 AND removed = 0 ORDER BY score DESC LIMIT 50`,
      ).bind(game, week).all();
      return { week, game, winners, review };
    }

    if (request.method !== 'POST') throw new Fail('not_found', 404);
    const body = await readJson(request);

    if (url.pathname === '/admin/codes') {
      const tier = tiersOf(env).find((t) => t.id === body.tier);
      const until = Date.parse(String(body.expires_at));
      const codes = body.codes;
      if (!tier || !(until > now) || !Array.isArray(codes) || !codes.length || codes.length > 1000
        || !codes.every((c) => typeof c === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(c))) throw badRequest();
      const insert = env.DB.prepare(
        'INSERT OR IGNORE INTO codes (code, tier, percent, min_order_sar, expires_at) VALUES (?, ?, ?, ?, ?)',
      );
      const done = await env.DB.batch((codes as string[]).map((c) =>
        insert.bind(c, tier.id, tier.percent, tier.min_order_sar, new Date(until).toISOString())));
      return { added: done.reduce((n, r) => n + r.meta.changes, 0) };
    }

    if (url.pathname === '/admin/exclude') {
      const ref = typeof body.ref === 'string' ? body.ref
        : typeof body.member_id === 'number' || typeof body.member_id === 'string'
          ? await memberRef(env.TOKEN_SECRET, body.member_id) : '';
      if (!/^[0-9a-f]{32}$/.test(ref)) throw badRequest();
      await env.DB.prepare('INSERT OR IGNORE INTO excluded (member, reason, created_at) VALUES (?, ?, ?)')
        .bind(ref, String(body.reason ?? '').slice(0, 200), now).run();
      return { ref };
    }

    if (url.pathname === '/admin/remove' || url.pathname === '/admin/clear') {
      if (typeof body.game_id !== 'string') throw badRequest();
      const g = await env.DB.prepare(`SELECT game, member, week, score, prize, flagged, removed FROM games WHERE id = ? AND state = 'done'`)
        .bind(body.game_id)
        .first<{ game: GameKind; member: string; week: string; score: number; prize: number; flagged: number; removed: number }>();
      if (!g) throw new Fail('not_found', 404);
      if (url.pathname === '/admin/remove') {
        await env.DB.prepare('UPDATE games SET removed = 1 WHERE id = ?').bind(body.game_id).run();
        // codes already handed out must be disabled in Shopify by hand
        const { results } = await env.DB.prepare('SELECT code FROM codes WHERE game_id = ?').bind(body.game_id).all<{ code: string }>();
        return { codes_to_disable: results.map((r) => r.code) };
      }
      await env.DB.prepare('UPDATE games SET flagged = 0 WHERE id = ?').bind(body.game_id).run();
      const coupons = g.flagged && g.prize && !g.removed
        ? await issueCoupon(env, g.game, g.member, g.week, g.score, body.game_id, now) : [];
      return { coupons };
    }
    throw new Fail('not_found', 404);
  }

  async function route(request: Request, env: Env): Promise<object> {
    const url = new URL(request.url);
    if (!env.TOKEN_SECRET) throw new Fail('server', 500);
    if (url.pathname.startsWith('/admin/')) return admin(request, env, url);
    switch (request.method + ' ' + url.pathname) {
      case 'GET /game/config': return config(env);
      case 'GET /game/board': {
        // the token is optional here: a bad one still gets the public board
        const who = request.headers.has('Authorization') ? await auth(request, env).catch(() => null) : null;
        return board(env, who, gameOf(url.searchParams.get('game')));
      }
      case 'POST /game/start': {
        const who = await auth(request, env);
        return start(env, who, await readJson(request));
      }
      case 'POST /game/finish': {
        const who = await auth(request, env);
        return finish(env, who, await readJson(request));
      }
      case 'GET /game/me': return me(env, await auth(request, env));
      case 'POST /game/me': {
        const who = await auth(request, env);
        return setShowName(env, who, await readJson(request));
      }
      case 'DELETE /game/me': return remove(env, await auth(request, env));
      default: throw new Fail('not_found', 404);
    }
  }

  return {
    async fetch(request: Request, env: Env): Promise<Response> {
      // bearer tokens only, no cookies, so any origin is safe; admin routes get no CORS at all
      const headers: Record<string, string> = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
      if (!new URL(request.url).pathname.startsWith('/admin/')) {
        headers['Access-Control-Allow-Origin'] = '*';
        headers['Access-Control-Allow-Headers'] = 'Authorization, Content-Type';
        headers['Access-Control-Allow-Methods'] = 'GET, POST, DELETE, OPTIONS';
        headers['Access-Control-Max-Age'] = '86400';
      }
      if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
      try {
        const data = await route(request, env);
        return new Response(JSON.stringify({ ok: true, ...data }), { headers });
      } catch (e) {
        const fail = e instanceof Fail ? e : new Fail('server', 500);
        if (!(e instanceof Fail)) console.error(e instanceof Error ? e.message : 'error');
        return new Response(JSON.stringify({ ok: false, error: fail.code }), { status: fail.status, headers });
      }
    },
  };
}

export default createApp();
