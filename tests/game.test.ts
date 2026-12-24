import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_ACTIONS, MAX_TICKS, SETTLE_TICKS, act, createGame, points, replay, settle, step } from '../src/game/engine';
import { DROP_COOLDOWN, RADII, WORLD, type Action, type Body, type GameEvent, type GameState } from '../src/game/types';
import { greedyBot, play, prng, randomBot, type Bot } from '../scripts/game-tune';

const run = (s: GameState, ticks: number) => {
  const events: GameEvent[] = [];
  for (let i = 0; i < ticks; i++) events.push(...step(s));
  return events;
};
const put = (s: GameState, level: number, x: number) => {
  s.cur = level;
  assert.ok(act(s, { t: 0, k: 'drop', x }));
};
const snapshot = (s: GameState) => JSON.stringify(s.bodies.map((b: Body) => [b.id, b.level, b.x, b.y]));

/** Live game with irregular timing and boosters. */
function live(seed: number, bot: Bot, maxDrops: number): GameState {
  const s = createGame(seed);
  const rnd = prng(seed + 99);
  let drops = 0;
  while (!s.over && drops < maxDrops) {
    if (act(s, { t: s.tick, k: 'drop', x: bot(s, rnd) })) drops++;
    if (rnd() < 0.04) act(s, { t: s.tick, k: 'wipe' });
    if (rnd() < 0.04) act(s, { t: s.tick, k: 'shake' });
    run(s, DROP_COOLDOWN + Math.floor(rnd() * (rnd() < 0.05 ? 1200 : 60)));
  }
  settle(s);
  return s;
}

test('replay reproduces live games exactly', () => {
  for (const bot of [randomBot, greedyBot]) {
    for (let seed = 1; seed <= 12; seed++) {
      // odd seeds quit mid-game
      const s = live(seed, bot, seed % 2 ? 40 : 1000);
      const r = replay(seed, JSON.parse(JSON.stringify(s.log)));
      assert.deepEqual(r, { score: s.score, ticks: s.tick, best: s.best, over: s.over, valid: true }, `seed ${seed}`);
    }
  }
});

test('score cannot change after the settle window', () => {
  const s = live(5, greedyBot, 30);
  const score = s.score, pile = snapshot(s);
  run(s, 2000);
  assert.equal(s.score, score);
  assert.equal(snapshot(s), pile);
  assert.ok(SETTLE_TICKS > 0);
});

test('pieces stay inside the walls and barely overlap at rest', () => {
  for (let seed = 1; seed <= 15; seed++) {
    const s = createGame(seed);
    const rnd = prng(seed);
    const bot = seed % 2 ? randomBot : greedyBot;
    for (let d = 0; d < 60 && !s.over; d++) {
      act(s, { t: s.tick, k: 'drop', x: bot(s, rnd) });
      for (let i = 0; i < 60; i++) {
        step(s);
        for (const b of s.bodies) {
          const r = RADII[b.level];
          assert.ok(b.x >= r - 0.01 && b.x <= WORLD.w - r + 0.01 && b.y <= WORLD.h - r + 0.01, `seed ${seed} out of walls`);
        }
      }
    }
    run(s, 400);
    for (let i = 0; i < s.bodies.length; i++) {
      for (let j = i + 1; j < s.bodies.length; j++) {
        const a = s.bodies[i], b = s.bodies[j];
        const overlap = RADII[a.level] + RADII[b.level] - Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
        assert.ok(overlap < 3, `seed ${seed}: overlap ${overlap}`);
      }
    }
    if (s.over) continue;
    const before = snapshot(s);
    run(s, 60);
    assert.equal(snapshot(s), before, `seed ${seed}: no jitter at rest`);
  }
});

test('drop: cooldown, clamping and logging', () => {
  const s = createGame(1);
  assert.ok(act(s, { t: 999, k: 'drop', x: -50 }));
  assert.deepEqual(s.log[0], { t: 0, k: 'drop', x: RADII[s.bodies[0].level] });
  assert.equal(act(s, { t: 0, k: 'drop', x: 100 }), false);
  run(s, DROP_COOLDOWN);
  assert.equal(act(s, { t: 0, k: 'drop', x: NaN }), false);
  assert.ok(act(s, { t: 0, k: 'drop', x: 9999 }));
  const last = s.bodies[s.bodies.length - 1];
  assert.equal(last.x, WORLD.w - RADII[last.level]);
});

test('boosters work once each', () => {
  const s = createGame(2);
  assert.equal(act(s, { t: 0, k: 'shake' }), false);
  assert.equal(act(s, { t: 0, k: 'wipe' }), false);
  put(s, 0, 50);
  run(s, 40);
  put(s, 3, 250);
  run(s, 90);
  assert.ok(act(s, { t: 0, k: 'wipe' }));
  assert.deepEqual(s.bodies.map((b) => b.level), [3]);
  assert.equal(act(s, { t: 0, k: 'wipe' }), false);
  assert.ok(run(s, 1).some((e) => e.k === 'wipe' && e.count === 1));
  run(s, 100);
  const before = snapshot(s);
  assert.ok(act(s, { t: 0, k: 'shake' }));
  assert.equal(act(s, { t: 0, k: 'shake' }), false);
  assert.ok(run(s, 20).some((e) => e.k === 'shake'));
  assert.notEqual(snapshot(s), before);
  assert.deepEqual(s.used, { wipe: true, shake: true });
});

test('merge chain raises the combo; two golden frames burst', () => {
  const t = createGame(3);
  put(t, 0, 180);
  run(t, 90);
  put(t, 0, 180);
  const events = run(t, 90);
  assert.equal(t.bodies.length, 1);
  assert.equal(t.score, points(1));
  assert.ok(events.some((e) => e.k === 'merge' && e.level === 1 && e.combo === 1));

  const g = createGame(3);
  put(g, 9, 100);
  run(g, 40);
  put(g, 9, 260);
  const burst = run(g, 120);
  assert.equal(g.bodies.length, 0);
  assert.ok(burst.some((e) => e.k === 'golden'));
  assert.equal(g.score, 200);

  let combo = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const c = createGame(seed);
    const rnd = prng(seed);
    for (let d = 0; d < 80 && !c.over; d++) {
      act(c, { t: 0, k: 'drop', x: greedyBot(c, rnd) });
      for (const e of run(c, 60)) if (e.k === 'merge') combo = Math.max(combo, e.combo);
    }
  }
  assert.ok(combo >= 3 && combo <= 5, `combo ${combo}`);
});

test('a fresh piece is not danger; a pile over the line ends the game', () => {
  const s = createGame(4);
  put(s, 4, 180);
  for (let i = 0; i < 200; i++) {
    step(s);
    assert.equal(s.danger, 0);
  }
  // random play until the pile wins
  const rnd = prng(4);
  let rose = false, fell = false, overEvent = false, last = 0;
  for (let i = 0; i < 1000 && !s.over; i++) {
    act(s, { t: 0, k: 'drop', x: randomBot(s, rnd) });
    for (let j = 0; j < 45; j++) {
      if (step(s).some((e) => e.k === 'over')) overEvent = true;
      if (s.danger > last) rose = true;
      if (s.danger < last) fell = true;
      last = s.danger;
    }
  }
  assert.ok(s.over && overEvent && rose && fell);
  assert.equal(s.danger, 1);
  const tick = s.tick;
  assert.deepEqual(step(s), []);
  assert.equal(s.tick, tick);
  assert.equal(act(s, { t: 0, k: 'drop', x: 100 }), false);
});

test('bad logs are invalid', () => {
  const drop = (t: number, x = 100): Action => ({ t, k: 'drop', x });
  const bad: unknown[] = [
    null, {}, 'x', [null], [1], [drop(-1)], [drop(1.5)], [drop(0, 100.5)], [drop(0, -4)], [drop(0, 0)],
    [drop(0, NaN)], [{ t: 0, k: 'nuke' }], [{ t: 0, k: 'drop' }], [drop(100), drop(50)], [drop(0), drop(5)],
    [{ t: 0, k: 'wipe' }], [drop(0), { t: 40, k: 'shake' }, { t: 80, k: 'shake' }], [drop(MAX_TICKS)],
    Array.from({ length: MAX_ACTIONS + 1 }, (_, i) => drop(i * 30)),
  ];
  for (const log of bad) assert.equal(replay(1, log as Action[]).valid, false, JSON.stringify(log)?.slice(0, 80));
  // actions after the game is over
  const s = play(1, randomBot);
  assert.ok(s.over);
  assert.equal(replay(1, s.log).valid, true);
  assert.equal(replay(1, [...s.log, drop(s.tick + 100)]).valid, false);
  assert.equal(replay(1, []).valid, true);
});

test('idle ticks cost almost nothing, with the same result', () => {
  const s = createGame(6);
  put(s, 2, 100);
  run(s, 1000);
  let t0 = performance.now();
  run(s, 200000);
  assert.ok(performance.now() - t0 < 500, 'live idle');
  assert.ok(act(s, { t: 0, k: 'drop', x: 200 }));
  settle(s);
  t0 = performance.now();
  const r = replay(6, s.log);
  assert.ok(performance.now() - t0 < 200, 'replay idle');
  assert.equal(r.ticks, s.tick);
  assert.equal(r.score, s.score);
});

test('replaying a long game is fast', () => {
  let s = createGame(1);
  for (let seed = 1; seed <= 20; seed++) {
    const g = play(seed, greedyBot);
    if (g.log.length > s.log.length) s = g;
  }
  const t0 = performance.now();
  const r = replay(s.seed, s.log);
  const ms = performance.now() - t0;
  console.log(`long replay: ${s.log.length} drops, ${s.tick} ticks, ${ms.toFixed(0)} ms`);
  assert.equal(r.score, s.score);
  assert.ok(ms < 3000);
});
