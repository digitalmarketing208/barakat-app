import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { createApp, memberRef, suspicious, suspiciousLens, weekOf, weekEndsAt, type D1Like, type D1Statement, type Env } from '../game-worker/src/index';
import { act, createGame, replay, settle, step } from '../src/game/engine';
import type { Action } from '../src/game/types';
import { createLensGame, pick, replayLens, stepLens } from '../src/lensgame/engine';
import { CUSTOMERS, LENSES } from '../src/lensgame/content';
import { applyMission, applySpend, normalise } from '../src/game/storage';

// ---- D1 on node:sqlite ----
function d1(): D1Like & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  raw.exec(readFileSync(join(__dirname, '../game-worker/schema.sql'), 'utf8'));
  const make = (sql: string, args: SQLInputValue[] = []): D1Statement => ({
    bind: (...v) => make(sql, v as SQLInputValue[]),
    first: async <T>() => (raw.prepare(sql).get(...args) ?? null) as T | null,
    all: async <T>() => ({ results: raw.prepare(sql).all(...args) as T[] }),
    run: async () => ({ meta: { changes: Number(raw.prepare(sql).run(...args).changes) } }),
  });
  return { raw, prepare: (sql) => make(sql), batch: async (list) => Promise.all(list.map((s) => s.run())) };
}

const T0 = Date.parse('2027-02-10T09:00:00Z'); // a Wednesday
const LOG: Action[] = [{ t: 0, k: 'drop', x: 180 }];

/** Members 1.. have token "token-000N"; "token-none" is signed in but not a member. The fake replay scores `score`. */
function setup(vars: Partial<Env> = {}, realReplay = false) {
  const db = d1();
  const env: Env = {
    DB: db, REWARDS_API: 'https://rewards.test', FLAG_SCORE: '12000', LENS_TIERS: '[{"id":"t5","score":6500},{"id":"t10","score":10000},{"id":"t15","score":12500}]', TIERS: JSON.stringify([{ id: 't5', score: 1500, percent: 5, min_order_sar: 0 }, { id: 't10', score: 3500, percent: 10, min_order_sar: 200 }, { id: 't15', score: 7000, percent: 15, min_order_sar: 400 }]), TOKEN_SECRET: 'test-secret', ADMIN_KEY: 'test-admin-key',
    LICENCE_NO: 'LIC-1', ENABLED: '1', START_AT: '2027-02-01T00:00:00+03:00', END_AT: '2027-02-28T23:59:59+03:00',
    ...vars,
  };
  const s = { now: T0, score: 100 };
  const app = createApp({
    now: () => s.now,
    fetch: async (_url, init) => {
      const t = new Headers(init?.headers).get('Authorization')!.slice(7);
      if (t === 'token-none') return Response.json({ ok: true, member: null });
      const n = /^token-(\d+)$/.exec(t)?.[1];
      if (!n) return Response.json({ ok: false, error: 'unauthorized' }, { status: 401 });
      return Response.json({ ok: true, member: { id: Number(n), name: 'Sara Test', mobile: '966500000000' } });
    },
    ...(realReplay ? {} : { replay: () => ({ score: s.score, ticks: 600, best: 4, over: true, valid: true }) }),
  });
  async function call(method: string, path: string, who?: number | string, body?: unknown, headers: Record<string, string> = {}) {
    if (who !== undefined) headers.Authorization = 'Bearer ' + (typeof who === 'number' ? 'token-' + String(who).padStart(4, '0') : who);
    const res = await app.fetch(new Request('https://game.test' + path, {
      method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
    }), env);
    return { status: res.status, ...(await res.json()) as any };
  }
  const admin = (path: string, body?: unknown, key = 'test-admin-key') =>
    call(body === undefined ? 'GET' : 'POST', path, undefined, body, { 'X-Admin-Key': key });
  const start = async (who: number) => { s.now += 4000; return call('POST', '/game/start', who, {}); };
  async function play(who: number, score: number, log = LOG) {
    s.score = score;
    const g = await start(who);
    s.now += 1000;
    return { game_id: g.game_id as string, ...await call('POST', '/game/finish', who, { game_id: g.game_id, log }) };
  }
  const load = (tier: string, ...codes: string[]) =>
    admin('/admin/codes', { tier, expires_at: '2027-12-31T00:00:00Z', codes });
  return { db, env, s, call, admin, start, play, load };
}

test('auth: missing, bad and non-member tokens; nothing sensitive stored', async () => {
  const w = setup();
  assert.equal((await w.call('POST', '/game/start', undefined, {})).error, 'unauthorized');
  assert.equal((await w.call('POST', '/game/start', 'token-bad!', {})).error, 'unauthorized');
  assert.equal((await w.call('POST', '/game/start', 'token-none', {})).error, 'not_member');
  await w.play(1, 100);
  await w.call('POST', '/game/me', 1, { show_name: true });
  const dump = JSON.stringify(['games', 'players'].map((t) => w.db.raw.prepare(`SELECT * FROM ${t}`).all()));
  assert.ok(!dump.includes('token-') && !dump.includes('9665'));
  assert.ok(dump.includes(await memberRef('test-secret', 1)));
});

test('double finish, also in parallel, scores once', async () => {
  const w = setup();
  await w.load('t5', 'CODE-AAA1', 'CODE-AAA2');
  const g = await w.start(1);
  w.s.score = 2000; w.s.now += 1000;
  const body = { game_id: g.game_id, log: LOG, score: 999999 };
  const [a, b] = await Promise.all([w.call('POST', '/game/finish', 1, body), w.call('POST', '/game/finish', 1, body)]);
  const [ok, no] = a.ok ? [a, b] : [b, a];
  assert.equal(ok.score, 2000); // the client's score is ignored
  assert.equal(ok.coupons.length, 1);
  assert.equal(no.error, 'duplicate');
  assert.equal((await w.call('POST', '/game/finish', 1, body)).error, 'duplicate');
});

test('forged and foreign games, expiry, start gap', async () => {
  const w = setup();
  const g = await w.start(1);
  assert.equal((await w.call('POST', '/game/finish', 1, { game_id: 'nope', log: LOG })).error, 'not_found');
  assert.equal((await w.call('POST', '/game/finish', 2, { game_id: g.game_id, log: LOG })).error, 'not_found');
  assert.equal((await w.call('POST', '/game/start', 1, {})).error, 'rate_limited'); // within 3 s
  w.s.now += 3600_001;
  assert.equal((await w.call('POST', '/game/finish', 1, { game_id: g.game_id, log: LOG })).error, 'expired');
});

test('daily limit of 60 starts', async () => {
  const w = setup();
  for (let i = 0; i < 60; i++) assert.ok((await w.start(1)).ok);
  assert.equal((await w.start(1)).error, 'rate_limited');
  assert.ok((await w.start(2)).ok);
});

test('fast-forwarded log, oversized body and illegal log are refused', async () => {
  const w = setup({}, true);
  const g = await w.start(1);
  w.s.now += 2000;
  const r = await w.call('POST', '/game/finish', 1, { game_id: g.game_id, log: [{ t: 0, k: 'drop', x: 100 }, { t: 3000, k: 'drop', x: 100 }] });
  assert.equal(r.error, 'invalid_log');
  assert.equal((await w.call('POST', '/game/finish', 1, { game_id: g.game_id, log: LOG })).error, 'duplicate');
  const h = await w.start(1);
  assert.equal((await w.call('POST', '/game/finish', 1, 'x'.repeat(300_000))).error, 'bad_request');
  w.s.now += 2000; // two drops inside the cooldown
  assert.equal((await w.call('POST', '/game/finish', 1, { game_id: h.game_id, log: [{ t: 0, k: 'drop', x: 100 }, { t: 1, k: 'drop', x: 100 }] })).error, 'invalid_log');
});

test('real engine: the server score equals the app score', async () => {
  const w = setup({}, true);
  const g = await w.start(1);
  const state = createGame(g.seed);
  for (let i = 0; i < 40 && !state.over; i++) {
    act(state, { t: state.tick, k: 'drop', x: (i * 97) % 360 });
    for (let k = 0; k < 35 + (i % 7) * 9; k++) step(state);
  }
  settle(state);
  w.s.now += (state.tick / 60) * 1000;
  const r = await w.call('POST', '/game/finish', 1, { game_id: g.game_id, log: state.log });
  assert.equal(r.ok, true);
  assert.equal(r.score, state.score);
  assert.equal(replay(g.seed, state.log).score, state.score);
});

test('no licence, not enabled or outside the dates: scores count, no codes', async () => {
  for (const vars of [{ LICENCE_NO: '' }, { ENABLED: '0' }, { END_AT: '2027-02-05T00:00:00Z' }, { START_AT: '' }]) {
    const w = setup(vars);
    await w.load('t15', 'CODE-AAA1');
    const r = await w.play(1, 9000);
    assert.deepEqual(r.coupons, []);
    assert.equal(r.rank, 1);
    const c = await w.call('GET', '/game/config');
    assert.deepEqual([c.prizes_on, c.licence_no, c.weekly_prize], [false, null, null]);
    assert.deepEqual((await w.admin('/admin/winners')).winners, []);
  }
});

test('codes: highest tier only, once per tier per week, empty pool, race for the last code', async () => {
  const w = setup();
  assert.deepEqual((await w.play(1, 2000)).coupons, []); // empty pool
  await w.load('t5', 'CODE-T5-1');
  const [a, b] = [await w.start(1), await w.start(2)];
  w.s.score = 2000; w.s.now += 1000;
  const both = await Promise.all([[1, a], [2, b]].map(([who, g]: any) => w.call('POST', '/game/finish', who, { game_id: g.game_id, log: LOG })));
  assert.equal(both.flatMap((r) => r.coupons).length, 1);
  await w.load('t5', 'CODE-T5-2', 'CODE-T5-3');
  await w.load('t10', 'CODE-T10-1');
  await w.load('t15', 'CODE-T15-1');
  assert.deepEqual((await w.play(3, 8000)).coupons.map((c: any) => [c.tier, c.percent]), [['t15', 15]]);
  assert.deepEqual((await w.play(3, 8000)).coupons, []);
  assert.deepEqual((await w.play(3, 2000)).coupons, []); // lower tier after a higher one
  assert.equal((await w.call('GET', '/game/me', 3)).coupons.length, 1);
  w.s.now += 7 * 86400_000;
  assert.deepEqual((await w.play(3, 2000)).coupons.map((c: any) => c.tier), ['t5']); // new week
});

test('week boundary is Sunday 00:00 Riyadh', async () => {
  const sat = Date.parse('2027-02-13T20:59:59Z'), sun = sat + 1000;
  assert.equal(weekOf(sat), '2027-02-07');
  assert.equal(weekOf(sun), '2027-02-14');
  assert.equal(weekEndsAt('2027-02-07'), '2027-02-13T21:00:00.000Z');
  const w = setup();
  w.s.now = sat - 60_000;
  await w.play(1, 500);
  assert.equal((await w.call('GET', '/game/board')).rows.length, 1);
  w.s.now = sun;
  assert.equal((await w.call('GET', '/game/board')).rows.length, 0);
  assert.equal((await w.admin('/admin/winners?week=2027-02-07')).winners.length, 1);
});

test('board: ties by earliest, default names, show_name', async () => {
  const w = setup();
  await w.play(1, 500);
  await w.play(2, 500);
  await w.play(2, 100);
  await w.call('POST', '/game/me', 2, { show_name: true });
  const b = await w.call('GET', '/game/board', 2);
  assert.match(b.rows[0].name, /^لاعب \d{4}$/);
  assert.deepEqual([b.rows[1].name, b.rows[1].me, b.me], ['Sara', true, { rank: 2, score: 500 }]);
  assert.equal(b.rows.length, 2);
});

test('flagged game is hidden and pays nothing until cleared; remove; exclude', async () => {
  const w = setup();
  await w.load('t15', 'CODE-T15-1');
  const r = await w.play(1, 50_000);
  assert.deepEqual([r.rank, r.coupons.length, r.week_best], [null, 0, 50_000]);
  assert.equal((await w.call('GET', '/game/board')).rows.length, 0);
  assert.equal((await w.admin('/admin/winners')).review[0].game_id, r.game_id);
  assert.equal((await w.admin('/admin/clear', { game_id: r.game_id })).coupons[0].code, 'CODE-T15-1');
  assert.equal((await w.admin('/admin/winners')).winners[0].flags, 'score');
  assert.deepEqual((await w.admin('/admin/remove', { game_id: r.game_id })).codes_to_disable, ['CODE-T15-1']);
  assert.equal((await w.call('GET', '/game/board')).rows.length, 0);
  await w.play(2, 700);
  assert.ok((await w.admin('/admin/exclude', { member_id: 2, reason: 'staff' })).ok);
  assert.equal((await w.call('GET', '/game/board')).rows.length, 0);
});

test('bot cadence is flagged, human cadence is not', () => {
  const drops = (gap: (i: number) => number) => {
    let t = 0;
    return Array.from({ length: 40 }, (_, i): Action => ({ t: (t += gap(i)), k: 'drop', x: 100 }));
  };
  assert.deepEqual(suspicious(drops(() => 30), 100, 1000), ['cadence', 'frame_perfect']);
  assert.deepEqual(suspicious(drops((i) => 35 + ((i * 37) % 60)), 100, 1000), []);
});

test('admin key and member deletion', async () => {
  const w = setup();
  assert.equal((await w.admin('/admin/winners', undefined, 'wrong')).status, 401);
  await w.load('t5', 'CODE-T5-1', 'CODE-T5-2');
  await w.play(1, 2000);
  assert.ok((await w.call('DELETE', '/game/me', 1)).ok);
  assert.equal((await w.call('GET', '/game/board')).rows.length, 0);
  assert.deepEqual((await w.play(1, 2000)).coupons, []); // deleting does not give a second code
});

test('missions: once per Riyadh day, cap 3, spend', () => {
  let d = applyMission(normalise(null, T0), 'tryon');
  d = applyMission(d, 'tryon');
  assert.equal(d.inv.wipe, 1);
  for (let day = 1; day < 6; day++) d = applyMission(normalise(d, T0 + day * 86400_000), 'size');
  assert.equal(d.inv.wipe, 3);
  assert.equal(applySpend(d, 'wipe').data.inv.wipe, 2);
  assert.equal(applySpend(d, 'shake').ok, false);
  assert.equal(normalise('garbage', T0).inv.shake, 0);
});

// ---- Lens Rush ----
/** Plays a real round: `rights` right answers after `wait(i)` ticks each, then stops. */
function lensRound(seed: number, rights: number, wait = (i: number) => 90 + ((i * 53) % 100)) {
  const g = createLensGame(seed);
  while (!g.over && g.right < rights) {
    const turn = g.turn;
    if (turn && g.tick - turn.shownAt >= wait(g.right)) {
      const answer = CUSTOMERS[turn.customer].answer;
      pick(g, turn.tray.findIndex((i) => LENSES[i].id === answer));
    }
    stepLens(g);
  }
  return g;
}

test('lens: server score, per-game board and week best, shared weekly code', async () => {
  const w = setup({}, true);
  await w.load('t5', 'CODE-T5-1', 'CODE-T5-2');
  async function playLens(rights: number) {
    w.s.now += 4000;
    const g = await w.call('POST', '/game/start', 1, { game: 'lens' });
    const state = lensRound(g.seed, rights);
    w.s.now += (state.tick / 60) * 1000;
    const r = await w.call('POST', '/game/finish', 1, { game_id: g.game_id, log: state.log });
    return { ...r, expected: replayLens(g.seed, state.log).score };
  }
  const r = await playLens(14);
  assert.equal(r.ok, true);
  assert.equal(r.score, r.expected);
  assert.ok(r.score >= 6500);
  assert.equal(r.coupons[0].tier, 't5');
  assert.equal((await w.call('GET', '/game/board?game=lens')).rows[0].best, 14);
  assert.equal((await w.call('GET', '/game/board')).rows.length, 0);
  const me = await w.call('GET', '/game/me', 1);
  assert.deepEqual([me.week_best, me.week_bests.lens], [0, r.score]);
  assert.equal((await w.admin('/admin/winners?game=lens')).winners.length, 1);
  assert.equal((await w.admin('/admin/winners')).winners.length, 0);
  assert.equal((await w.call('GET', '/game/board?game=chess')).error, 'bad_request');
  assert.equal((await w.call('POST', '/game/start', 2, { game: 'chess' })).error, 'bad_request');
});

test('lens: the tier code is shared with merge', async () => {
  const w = setup({ LENS_TIERS: '[{"id":"t5","score":100}]' }); // merge replay faked, lens replay real
  await w.load('t5', 'CODE-T5-1', 'CODE-T5-2');
  assert.deepEqual((await w.call('GET', '/game/config')).lens_tiers, [{ id: 't5', score: 100, percent: 5, min_order_sar: 0 }]);
  assert.equal((await w.play(1, 3300)).coupons.length, 1);
  w.s.now += 4000;
  const g = await w.call('POST', '/game/start', 1, { game: 'lens' });
  const round = lensRound(g.seed, 3);
  w.s.now += (round.tick / 60) * 1000;
  const r = await w.call('POST', '/game/finish', 1, { game_id: g.game_id, log: round.log });
  assert.ok(r.score >= 100);
  assert.deepEqual(r.coupons, []);
});

test('lens: fast-forwarded, merge-shaped and impossible logs are refused', async () => {
  const w = setup({}, true);
  for (const log of [[{ t: 5000, pick: 0 }], LOG, [{ t: 3, pick: 0 }], [{ t: 60, pick: 7 }]]) {
    w.s.now += 4000;
    const g = await w.call('POST', '/game/start', 1, { game: 'lens' });
    w.s.now += 2000;
    assert.equal((await w.call('POST', '/game/finish', 1, { game_id: g.game_id, log })).error, 'invalid_log');
  }
});

test('lens: superhuman rounds are flagged, human ones are not', () => {
  const run = (reactions: number[], wrong = 1) => suspiciousLens({ score: 100, wrong, reactions }, 1000);
  assert.deepEqual(run(Array(20).fill(20)), ['superhuman', 'cadence']);
  assert.deepEqual(run(Array.from({ length: 20 }, (_, i) => 90 + ((i * 53) % 100))), []);
  assert.deepEqual(run(Array.from({ length: 60 }, (_, i) => 90 + ((i * 53) % 100)), 0), ['perfect_run']);
});
