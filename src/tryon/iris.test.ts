import { IrisCalibrator, MeshResult, measureStill, modeLabel, pdFor, toLandmarks } from './iris';
import { landmarks } from './fit3d.sim';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } };
const near = (a: number, b: number, t: number) => Math.abs(a - b) <= t;
const still = (pdMm: number, yaw = 0, distMm = 400, focal?: number): MeshResult => {
  const sc = { pdMm, distMm, yaw, pitch: 0, roll: 0, w: 960, h: 1280, focalPx: 1100 };
  const pts = landmarks(sc).flatMap((p) => [p.x, p.y, p.z]);
  return { found: true, w: 960, h: 1280, focalPx: focal ?? 1100, count: 478, points: pts };
};

ok(toLandmarks({ found: false, w: 1, h: 1 }) === null && toLandmarks({ found: true, w: 1, h: 1, points: [1, 2, 3] }) === null, 'no face / short result');
for (const pd of [56, 63, 69]) { const f = measureStill(still(pd)); ok(!!f && f.metric && near(f.pdMm, pd, 0.6), `iris PD ${pd} -> ${f?.pdMm.toFixed(2)}`); }
{ const f = measureStill(still(60, 0, 300, null as unknown as number)); ok(!!f && near(f.pdMm, 60, 1.5), 'no EXIF focal: default focal still close'); }

const c = new IrisCalibrator();
ok(c.mode(false, false).mode === 'pd63' && pdFor(c.mode(false, false)) === undefined, 'no native module: PD 63 fallback');
ok(c.mode(true, true).mode === 'pd63', 'model failed: PD 63 fallback');
ok(!c.add(measureStill(still(61, 25))), 'turned head not used for calibration');
c.add(measureStill(still(61))); c.add(measureStill(still(61.4)));
ok(c.mode(true, false).mode === 'calibrating', 'needs 3 samples');
c.add(measureStill(still(60.6)));
const m = c.mode(true, false);
ok(m.mode === 'iris' && near(pdFor(m)!, 61, 0.7), `locked iris PD ${JSON.stringify(m)}`);
ok(/IRIS/.test(modeLabel(m)) && /ASSUMED/.test(modeLabel(c.mode(false, false))), 'overlay labels');

if (fail) process.exit(1);
console.log('tryon iris scale ok');
