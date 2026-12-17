import { test } from 'node:test';
import assert from 'node:assert/strict';
import frames from '../src/size/frames.json';
import { SizedFrame, fitFor, fitOfFrame, matchFrames, parseMm } from '../src/size/match';
const D = frames as SizedFrame[];

test('boundaries', () => {
  assert.equal(fitFor(50, 20), 'narrow'); // 120
  assert.equal(fitFor(51, 20), 'medium'); // 122
  assert.equal(fitFor(56, 20), 'medium'); // 132
  assert.equal(fitFor(57, 20), 'wide');   // 134
});
test('dataset loaded and matching respects tolerance and closeness', () => {
  assert.ok(D.length > 1500);
  const f = D.find((x) => fitOfFrame(x))!;
  const r = matchFrames(D, { lens: f.l, temple: f.tw, bridge: f.b, tol: 0 });
  assert.ok(r.length >= 1 && r.every((x) => x.l === f.l && x.tw === f.tw && x.b === f.b));
  assert.ok(r.some((x) => x.h === f.h));
});
test('no numbers -> no results; bogus data has no fit label', () => {
  assert.deepEqual(matchFrames(D, {}), []);
  assert.equal(fitOfFrame({ ...D[0], l: 99, b: 1 }), null);
});
test('parseMm handles Arabic digits and units', () => {
  assert.equal(parseMm('٥٢'), 52);
  assert.equal(parseMm('52 mm'), 52);
  assert.equal(parseMm('abc'), undefined);
});
