import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUSTOMERS, LENSES } from '../src/lensgame/content';
import {
  createLensGame, pick, replayLens, stepLens, todaySeed, HEARTS, LIMIT_END, LIMIT_START, REVEAL_TICKS, WRONG_REVEAL_TICKS,
} from '../src/lensgame/engine';
import { MAX_ROUND_TICKS, ROUND_TICKS, type LensState } from '../src/lensgame/types';
import { applyDaily, applyRound, dailyView, normalise, UNLOCK_AT } from '../src/lensgame/storage';

const answerAt = (g: LensState) => g.turn!.tray.findIndex((i) => LENSES[i].id === CUSTOMERS[g.turn!.customer].answer);
const wait = (g: LensState, ticks: number) => { for (let i = 0; i < ticks; i++) stepLens(g); };
const nextTurn = (g: LensState) => { while (!g.turn && !g.over) stepLens(g); };

test('content: every customer has an answer and at least three fair wrong options', () => {
  for (const c of CUSTOMERS) {
    assert.ok(LENSES.some((l) => l.id === c.answer), c.id);
    assert.ok(LENSES.filter((l) => l.id !== c.answer && !c.close.includes(l.id)).length >= 3, c.id);
  }
});

test('trays: 3 then 4, answer once, never a close lens; no repeat until the pool is used; limits fall 9s -> 4s', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const g = createLensGame(seed);
    const seen: number[] = [];
    let limit = LIMIT_START;
    while (!g.over && seen.length < 30) {
      const turn = g.turn!, c = CUSTOMERS[turn.customer];
      assert.equal(turn.tray.length, seen.length >= 6 ? 4 : 3);
      assert.equal(new Set(turn.tray).size, turn.tray.length);
      assert.ok(answerAt(g) >= 0);
      assert.ok(turn.tray.every((i) => !c.close.includes(LENSES[i].id)));
      assert.ok(turn.limit <= limit && turn.limit >= LIMIT_END);
      if (seen.length < 5) assert.equal(c.level, 1);
      assert.ok(!seen.includes(turn.customer), 'repeat');
      seen.push(turn.customer);
      limit = turn.limit;
      wait(g, 20);
      pick(g, answerAt(g));
      nextTurn(g);
    }
    assert.equal(limit, LIMIT_END);
  }
});

test('too-fast and out-of-range picks are ignored and not logged', () => {
  const g = createLensGame(7);
  wait(g, 14);
  assert.deepEqual(pick(g, 0), []);
  wait(g, 1);
  assert.deepEqual(pick(g, 9), []);
  assert.equal(g.log.length, 0);
  assert.equal(pick(g, answerAt(g)).length, 1);
  assert.deepEqual(pick(g, 0), []); // during the reveal
});

test('faster is worth more, combo caps at x5, time bonus is capped, reveal does not eat time', () => {
  const [fast, slow] = [createLensGame(3), createLensGame(3)];
  wait(fast, 20); wait(slow, 400);
  pick(fast, answerAt(fast)); pick(slow, answerAt(slow));
  assert.ok(fast.score > slow.score && Number.isInteger(fast.score));
  const left = fast.endsAt - fast.tick;
  wait(fast, REVEAL_TICKS);
  assert.equal(fast.endsAt - fast.tick, left);
  assert.ok(fast.turn);
  const g = createLensGame(3);
  let last = 0, bonus = 0;
  while (!g.over && g.right < 150) {
    wait(g, 15);
    const e = pick(g, answerAt(g))[0];
    assert.ok(e.k === 'right');
    last = e.points; bonus += e.bonusTicks;
    nextTurn(g);
  }
  assert.ok(last <= 200 * 5 && last > 150 * 5);
  assert.equal(bonus, MAX_ROUND_TICKS - ROUND_TICKS);
});

test('wrong and timeout cost a heart and the combo; three end the round', () => {
  const g = createLensGame(5);
  wait(g, 20);
  pick(g, answerAt(g));
  nextTurn(g);
  wait(g, 20);
  assert.equal(pick(g, (answerAt(g) + 1) % 3)[0].k, 'wrong');
  assert.deepEqual([g.hearts, g.combo, g.bestCombo], [HEARTS - 1, 0, 1]);
  const at = g.tick;
  nextTurn(g);
  assert.equal(g.tick - at, WRONG_REVEAL_TICKS);
  const events = [];
  while (!g.over) events.push(...stepLens(g));
  assert.equal(events.filter((e) => e.k === 'timeout').length, 2);
  assert.equal(events[events.length - 1].k, 'over');
  assert.equal(g.hearts, 0);
});

test('replay equals the game; bad logs are invalid', () => {
  const g = createLensGame(99);
  for (let i = 0; !g.over && i < 25; i++) {
    wait(g, 20 + ((i * 37) % 200));
    if (g.turn) pick(g, i % 6 === 5 ? 0 : answerAt(g));
    nextTurn(g);
  }
  const r = replayLens(99, g.log);
  assert.deepEqual([r.valid, r.score, r.right, r.reactions.length], [true, g.score, g.right, g.log.length]);
  for (const bad of [[{ t: 1, pick: 0 }], [{ t: 30, pick: 3 }], [{ t: 90, pick: 0 }, { t: 40, pick: 0 }], [{ t: 1e9, pick: 0 }], [null]]) {
    assert.equal(replayLens(99, bad as never).valid, false);
  }
});

test('daily seed is stable per date', () => {
  assert.equal(todaySeed('2027-02-10'), todaySeed('2027-02-10'));
  assert.notEqual(todaySeed('2027-02-10'), todaySeed('2027-02-11'));
});

test('storage: unlock at 3, best, daily streak by Riyadh day', () => {
  const r = applyRound(normalise(null), { score: 500, right: Array(UNLOCK_AT).fill('viva'), misses: [] });
  assert.deepEqual([r.unlocked, r.newBest, r.data.mastery.viva], [['viva'], true, 3]);
  assert.deepEqual(applyRound(r.data, { score: 100, right: ['viva'], misses: [] }).unlocked, []);
  const day = 86400_000, t = Date.parse('2027-02-10T20:00:00Z'); // 23:00 Riyadh
  let d = applyDaily(normalise(null), 10, t);
  d = applyDaily(d, 99, t);
  assert.deepEqual(dailyView(d, t), { done: true, streak: 1, score: 10 });
  d = applyDaily(d, 20, t + 2 * 3600_000); // 01:00 next day
  assert.equal(d.streak, 2);
  assert.equal(dailyView(d, t + 2 * day).streak, 2);
  assert.equal(dailyView(d, t + 3 * day).streak, 0);
  assert.equal(normalise('garbage').best, 0);
});
