import assert from 'node:assert/strict';
import { AutoLight, BrightnessDeps, LIMITS, MAX_AUTO_ON, MIN_ON_MS, OFF_MS, ON_MS, ScreenBrightness, luxFromExposure } from './light';

// ---- dark / light with hysteresis ----
const run = (a: AutoLight, from: number, ms: number, lux: number | null | ((t: number) => number), src: 'sensor' | 'exposure' = 'sensor') => {
  let flips = 0, was = a.on, t = from;
  for (; t < from + ms; t += 500) { const on = a.feed(typeof lux === 'function' ? lux(t) : lux, src, t); if (on !== was) { flips++; was = on; } }
  return { t, flips };
};
{
  const a = new AutoLight(); let r = run(a, 0, 1000, 3); assert.equal(a.on, false, 'not at once');
  r = run(a, r.t, 1500, 3); assert.equal(a.on, true, 'after 1.5 s of dark');
  r = run(a, r.t, 20000, 30); assert.equal(a.on, true, 'between the limits nothing changes');
  r = run(a, r.t, OFF_MS - 500, 200); assert.equal(a.on, true, 'not at once off');
  r = run(a, r.t, 1000, 200); assert.equal(a.on, false, 'bright room: off');
}
{ // the room flickers (television) around the limits: never on
  const a = new AutoLight(); assert.equal(run(a, 0, 60000, (t) => (t % 1000 ? 5 : 15)).flips, 0);
}
{ // worst case: our own light looks like a bright room to the sensor. It may not pulse.
  const a = new AutoLight(); let flips = 0, was = false;
  for (let t = 0; t < 300000; t += 500) { const on = a.feed(a.on ? 500 : 1, 'sensor', t); if (on !== was) { flips++; was = on; } }
  assert.ok(a.on); assert.equal(flips, 2 * MAX_AUTO_ON - 1, `${flips} changes in 5 minutes`);
  assert.ok(ON_MS + MIN_ON_MS > 5000, 'and those are seconds apart');
}
{ // the button wins for the whole visit, both ways
  const a = new AutoLight(); run(a, 0, 3000, 1); assert.ok(a.on); assert.equal(a.toggle(), false); run(a, 5000, 30000, 1); assert.equal(a.on, false);
  const b = new AutoLight(); assert.equal(b.toggle(), true); run(b, 0, 30000, 5000); assert.equal(b.on, true); assert.equal(b.isManual, true);
}
{ // no reading (no sensor): only the button
  const a = new AutoLight(); run(a, 0, 60000, null); assert.equal(a.on, false);
}
{ // iPhone: light from the camera's exposure
  assert.equal(luxFromExposure(0, 0), null);
  assert.ok(luxFromExposure(2500, 1 / 24)! < LIMITS.exposure.on, 'high ISO and a long exposure = dark');
  assert.ok(luxFromExposure(400, 1 / 60)! > LIMITS.exposure.off, 'a lit room');
  assert.ok(Math.abs(luxFromExposure(1000, 0.05, 1)! - 2 * luxFromExposure(1000, 0.05)!) < 1e-9, 'our own exposure bias is taken out');
}

// ---- the old brightness always comes back ----
function phone(o: { android?: boolean; start?: number; failSet?: number } = {}) {
  const p = { level: o.start ?? 0.3, override: false, saved: null as string | null, log: [] as number[], fail: o.failSet ?? 0 };
  const d: BrightnessDeps = {
    android: !!o.android,
    get: async () => p.level,
    set: async (v) => { if (p.fail > 0 && --p.fail === 0) throw new Error('refused'); assert.ok(p.saved !== null || !p.override, 'written down before it is raised'); p.level = v; p.override = true; p.log.push(v); },
    release: async () => { p.level = o.start ?? 0.3; p.override = false; },
    save: async (v) => { p.saved = v; }, load: async () => p.saved, clear: async () => { p.saved = null; }, wait: async () => { await new Promise((r) => setTimeout(r, 1)); },
  };
  return { p, d };
}
void (async () => {
  for (const android of [false, true]) {
    const { p, d } = phone({ android }); const s = new ScreenBrightness(d);
    await s.raise(); assert.equal(p.level, 1); assert.equal(p.saved, '0.3'); assert.ok(p.log.every((v, i) => !i || v >= p.log[i - 1]) && p.log.length > 4, 'a ramp, not a flash');
    await s.raise(); assert.equal(p.saved, '0.3', 'raising twice keeps the first value');
    await s.restore(); assert.equal(p.level, 0.3); assert.equal(p.saved, null); if (android) assert.equal(p.override, false, 'automatic brightness is back in charge');
    await s.restore(); assert.equal(p.level, 0.3);
    // background and back
    await s.raise(); await s.restore(); await s.raise(); assert.equal(p.level, 1); await s.restore(); assert.equal(p.level, 0.3);
    // closed in the middle of the ramp, and quick on / off / on / off
    const a = s.raise(); await new Promise((r) => setTimeout(r, 3)); await s.restore(); await a; assert.equal(p.level, 0.3); assert.equal(p.saved, null);
    void s.raise(); void s.restore(); void s.raise(); await s.restore(); assert.equal(p.level, 0.3); assert.equal(p.saved, null);
    const b = s.raise(); await new Promise((r) => setTimeout(r, 3)); void s.restore(); await s.raise(); await b; assert.equal(p.level, 1); await s.restore(); assert.equal(p.level, 0.3, 'the first value, not one from the ramp');
  }
  { // the app dies while bright: the next start repairs it, once
    const { p, d } = phone(); await new ScreenBrightness(d).raise(); assert.equal(p.level, 1);
    const next = new ScreenBrightness(d); assert.equal(await next.recover(), true); assert.equal(p.level, 0.3); assert.equal(await next.recover(), false);
  }
  { // the phone was locked after the crash (iPhone went back by itself) and the customer chose 0.6: left alone
    const { p, d } = phone(); await new ScreenBrightness(d).raise(); p.level = 0.6; await new ScreenBrightness(d).recover(); assert.equal(p.level, 0.6); assert.equal(p.saved, null);
  }
  { const { p, d } = phone({ failSet: 3 }); const s = new ScreenBrightness(d); await s.raise(); assert.equal(p.level, 0.3, 'an error half way puts it back'); await s.restore(); assert.equal(p.saved, null); }
  { const { p, d } = phone(); d.get = async () => { throw new Error('no module'); }; const s = new ScreenBrightness(d); await s.raise(); await s.restore(); assert.equal(p.log.length, 0); }
  console.log('tryon light ok');
})().catch((e) => { console.error(e); process.exit(1); });
