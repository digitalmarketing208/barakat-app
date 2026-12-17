import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REORDER_PLANS, reorderFireDate, REORDER_LEAD_DAYS } from '../src/account/reorder';

test('reminder fires lead-days before supply ends, at 10:00 local', () => {
  const now = new Date(2026, 11, 18, 15, 30);
  const d = reorderFireDate(30, now);
  assert.equal(d.getHours(), 10);
  assert.equal(Math.round((d.getTime() - new Date(2026, 11, 18, 10).getTime()) / 86400000), 30 - REORDER_LEAD_DAYS);
});
test('very short supply never fires in the past (earliest tomorrow 10:00)', () => {
  const now = new Date(2026, 11, 18, 15, 30);
  const d = reorderFireDate(2, now);
  assert.ok(d.getTime() > now.getTime());
  assert.equal(d.getDate(), 19);
});
test('plans have AR+EN labels and positive durations', () => {
  for (const p of REORDER_PLANS) { assert.ok(p.ar && p.en && p.days > 0); }
});
