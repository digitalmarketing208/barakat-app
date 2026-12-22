// Barakat Spin unit tests: npx tsx src/spin/spin.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  JITTER_MAX, cosmeticJitter, labelRotation, formatCountdown, landingDuration, mod, msUntil, segmentAngle, segmentAtRotation,
  segmentBounds, segmentCentre, segmentColors, splitDuration, splitLabel, targetRotation, toArabicDigits, wedgePath,
} from './wheel';
import { SpinError, createSpinApi, isRetryable, mapSpinError, parseResult, parseStatus, segmentIndexFor } from './api';
import { spinStrings } from './strings';

let passed = 0;
function test(name: string, fn: () => void | Promise<void>) {
  return Promise.resolve().then(fn).then(
    () => { passed++; },
    (e) => { console.error('FAIL', name); throw e; },
  );
}

async function main() {
  await test('segment angles', () => {
    for (let n = 2; n <= 12; n++) {
      assert.equal(segmentAngle(n) * n, 360);
      assert.deepEqual(segmentBounds(0, n), [0, 360 / n]);
      assert.equal(segmentCentre(n - 1, n), 360 - 180 / n);
    }
    assert.equal(mod(-30, 360), 330);
    assert.equal(mod(725, 360), 5);
  });

  await test('angle -> segment under the 12 o\'clock pointer', () => {
    // No rotation: pointer sits at wheel angle 0 = start of segment 0
    assert.equal(segmentAtRotation(0, 8), 0);
    // Rotate the wheel clockwise by 10deg: the pointer now reads wheel angle 350 = last segment
    assert.equal(segmentAtRotation(10, 8), 7);
    // Rotate by -50 (i.e. 310): pointer reads wheel angle 50 -> segment 1 for 8 segments of 45deg
    assert.equal(segmentAtRotation(-50, 8), 1);
    assert.equal(segmentAtRotation(360 * 5 + 10, 8), 7);
  });

  await test('lands on every segment centre for 4..12 segments, any start, any jitter', () => {
    const starts = [0, 17.3, 359.9, 1234.5, -90, 7200.25];
    const jitters = [0, JITTER_MAX, -JITTER_MAX, 0.1, -0.2, 5, -5, NaN];
    for (let n = 4; n <= 12; n++) {
      for (let i = 0; i < n; i++) {
        for (const cur of starts) {
          for (const j of jitters) {
            const target = targetRotation(cur, i, n, 3, j);
            assert.ok(target > cur + 3 * 360 - 1e-9, `turns n=${n} i=${i}`);
            assert.ok(target - cur < 4 * 360 + 1e-9, `not too far n=${n} i=${i}`);
            assert.equal(segmentAtRotation(target, n), i, `n=${n} i=${i} cur=${cur} j=${j}`);
            // stays clear of the edges (pointer never sits on a separator)
            const under = mod(-target, 360);
            const [a0, a1] = segmentBounds(i, n);
            const margin = (0.5 - JITTER_MAX) * segmentAngle(n) - 1e-6;
            assert.ok(under - a0 >= margin && a1 - under >= margin, `margin n=${n} i=${i}`);
          }
        }
        // zero jitter = exact centre
        const t0 = targetRotation(0, i, n, 2, 0);
        assert.ok(Math.abs(mod(-t0, 360) - segmentCentre(i, n)) < 1e-9);
      }
    }
  });

  await test('landing duration matches the hand-over speed and is clamped', () => {
    assert.equal(landingDuration(1440, 0.9), 4800);
    assert.equal(landingDuration(100, 0.9), 2600);
    assert.equal(landingDuration(99999, 0.9), 6800);
    assert.equal(landingDuration(1000, 0), 6800);
  });

  await test('no Math.random in deciding the outcome', () => {
    const real = Math.random;
    Math.random = () => { throw new Error('Math.random used'); };
    try {
      for (let n = 4; n <= 12; n++) for (let i = 0; i < n; i++) assert.equal(segmentAtRotation(targetRotation(42, i, n, 4, 0.2), n), i);
      const st = parseStatus({ ok: true, enabled: true, can_spin: true, segments: [{ id: 'a', kind: 'points', label_ar: 'أ', label_en: 'A' }, { id: 'b', kind: 'perk', label_ar: 'ب', label_en: 'B' }] });
      assert.equal(segmentIndexFor(st.segments, { id: 'x', segment_id: 'b', created_at: '', prize: { kind: 'perk', label_ar: '', label_en: '' } }), 1);
    } finally { Math.random = real; }
    // the cosmetic jitter is the only random input and it can never move the result to another segment
    for (const r of [0, 0.5, 0.999999, 1]) {
      const j = cosmeticJitter(() => r);
      assert.ok(Math.abs(j) <= JITTER_MAX + 1e-12);
      for (let n = 4; n <= 12; n++) assert.equal(segmentAtRotation(targetRotation(0, 3, n, 4, j), n), 3);
    }
    // source check: wheel.ts uses Math.random only as the default for the cosmetic jitter; api.ts never
    const wheelSrc = readFileSync(join(__dirname, 'wheel.ts'), 'utf8');
    assert.equal((wheelSrc.match(/Math\.random/g) || []).length, 1);
    assert.ok(/cosmeticJitter\(rand: \(\) => number = Math\.random\)/.test(wheelSrc));
    for (const f of ['api.ts', 'client.ts', 'SpinScreen.tsx', 'Wheel.tsx', 'Confetti.tsx']) {
      assert.ok(!/Math\.random/.test(readFileSync(join(__dirname, f), 'utf8')), f);
    }
  });

  await test('unknown segment id -> -1 (reveal without a misleading landing)', () => {
    const segs = [{ id: 'p50', kind: 'points' as const, label_ar: '', label_en: '' }];
    assert.equal(segmentIndexFor(segs, { id: '1', segment_id: 'zz', created_at: '', prize: { kind: 'points', label_ar: '', label_en: '' } }), -1);
  });

  await test('countdown formatting AR/EN', () => {
    const ms = ((2 * 24 + 3) * 3600 + 15 * 60 + 9) * 1000;
    assert.deepEqual(splitDuration(ms), { d: 2, h: 3, m: 15, s: 9 });
    assert.equal(formatCountdown(ms, 'en'), '2d 03:15:09');
    assert.equal(formatCountdown(ms, 'ar'), 'يومان و 03:15:09');
    assert.equal(formatCountdown(ms, 'ar', { arabicDigits: true }), 'يومان و ٠٣:١٥:٠٩');
    assert.equal(formatCountdown(86400000 + 1000, 'ar'), 'يوم و 00:00:01');
    assert.equal(formatCountdown(5 * 86400000, 'ar', { seconds: false }), '5 أيام و 00:00');
    assert.equal(formatCountdown(12 * 86400000, 'ar', { seconds: false }), '12 يوماً و 00:00');
    assert.equal(formatCountdown(59000, 'en'), '00:00:59');
    assert.equal(formatCountdown(-5, 'en'), '00:00:00');
    assert.equal(toArabicDigits('2026'), '٢٠٢٦');
    const now = Date.parse('2026-11-19T10:00:00Z');
    assert.equal(msUntil('2026-11-19T10:00:30Z', now), 30000);
    assert.equal(msUntil('2026-11-19T09:00:00Z', now), 0);
    assert.equal(msUntil('nonsense', now), 0);
    assert.equal(msUntil(null, now), 0);
  });

  await test('error mapping', () => {
    for (const c of ['spin_off', 'spin_used', 'not_member', 'frozen', 'device_limit', 'too_new', 'terms_required'] as const) {
      assert.equal(mapSpinError(403, { ok: false, error: c }).code, c);
    }
    const used = mapSpinError(409, { ok: false, error: 'spin_used', next_at: '2026-11-23T21:00:00Z' });
    assert.equal(used.nextAt, '2026-11-23T21:00:00Z');
    assert.equal(mapSpinError(404, { ok: false, error: 'not_found' }).code, 'unsupported');
    assert.equal(mapSpinError(405, null).code, 'unsupported');
    assert.equal(mapSpinError(401, null).code, 'unauthorized');
    assert.equal(mapSpinError(500, { ok: false, error: 'boom' }).code, 'server');
    assert.equal(mapSpinError(502, null).code, 'server');
    assert.ok(isRetryable(new SpinError('network')));
    assert.ok(isRetryable(new SpinError('server')));
    assert.ok(!isRetryable(new SpinError('spin_used')));
  });

  await test('client: envelope, idem_key reused on retry, network + 404 mapping', async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    let mode: 'fail' | 'ok' | '404' = 'fail';
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      if (mode === 'fail') throw new TypeError('Network request failed');
      if (mode === '404') return new Response(JSON.stringify({ ok: false, error: 'not_found' }), { status: 404 });
      return new Response(JSON.stringify({
        ok: true, next_at: '2026-11-23T21:00:00Z',
        spin: { id: 's1', segment_id: 'd25', created_at: '2026-11-19T10:00:00Z', prize: { kind: 'discount', sar: 25, min_order_sar: 200, discount_code: 'SPIN-ABC', label_ar: 'خصم', label_en: 'Off' } },
      }), { status: 200 });
    }) as unknown as typeof fetch;
    let n = 0;
    const api = createSpinApi({ apiBase: 'https://x.test/', getToken: () => 'tok', getDeviceId: async () => 'dev-1', newIdemKey: () => `key-${++n}`, fetchImpl });
    const a = api.newAttempt();
    await assert.rejects(a.run('1'), (e: unknown) => e instanceof SpinError && e.code === 'network');
    mode = 'ok';
    const r = await a.run('1');
    assert.equal(r.spin.prize.discount_code, 'SPIN-ABC');
    assert.equal(r.next_at, '2026-11-23T21:00:00Z');
    const b1 = JSON.parse(String(calls[0].init.body));
    const b2 = JSON.parse(String(calls[1].init.body));
    assert.equal(b1.idem_key, 'key-1');
    assert.equal(b2.idem_key, 'key-1', 'retry reuses the key');
    assert.deepEqual(b2, { device_id: 'dev-1', idem_key: 'key-1', terms_version: '1' });
    assert.equal(calls[1].url, 'https://x.test/me/spin');
    assert.equal(calls[1].init.method, 'POST');
    assert.equal((calls[1].init.headers as Record<string, string>).Authorization, 'Bearer tok');
    assert.equal(api.newAttempt().idemKey, 'key-2', 'a new attempt gets a new key');
    mode = '404';
    await assert.rejects(api.status(), (e: unknown) => e instanceof SpinError && e.code === 'unsupported');
    // no token -> unauthorized without a request
    const before = calls.length;
    const anon = createSpinApi({ apiBase: 'https://x.test', getToken: () => null, getDeviceId: () => 'd', newIdemKey: () => 'k', fetchImpl });
    await assert.rejects(anon.status(), (e: unknown) => e instanceof SpinError && e.code === 'unauthorized');
    assert.equal(calls.length, before);
    // no api base -> config
    const none = createSpinApi({ apiBase: '', getToken: () => 't', getDeviceId: () => 'd', newIdemKey: () => 'k', fetchImpl });
    await assert.rejects(none.status(), (e: unknown) => e instanceof SpinError && e.code === 'config');
  });

  await test('status parsing is defensive and never invents a prize', () => {
    const st = parseStatus({ ok: true, enabled: true, can_spin: false, next_at: '2026-11-23T21:00:00Z', reason: 'weird', terms_version: '', segments: [{ id: '', kind: 'points' }, { id: 'a', kind: 'cash' }, { id: 'b', kind: 'points', label_ar: '٥٠ نقطة', label_en: '50 pts', color: '#123456' }, null], last: { id: 'x', prize: { kind: 'nope' } } });
    assert.equal(st.reason, null);
    assert.equal(st.terms_version, '1');
    assert.equal(st.segments.length, 1);
    assert.equal(st.segments[0].color, '#123456');
    assert.equal(st.last, null);
    assert.equal(parseStatus({}).enabled, false);
  });

  await test('artwork helpers', () => {
    for (let n = 2; n <= 13; n++) {
      const c = segmentColors(n, ['R', 'W', 'G', 'M']);
      for (let i = 0; i < n; i++) assert.notEqual(c[i], c[(i + 1) % n], `neighbours n=${n} i=${i}`);
    }
    assert.ok(wedgePath(100, 100, 90, 0, 45).startsWith('M 100 100 L 100 10 A 90 90 0 0 1'));
    assert.deepEqual(splitLabel('50 نقطة'), ['50 نقطة']);
    assert.deepEqual(splitLabel('Free eye test voucher', 11), ['Free eye', 'test voucher']);
  });

  await test('labelRotation keeps labels upright', () => {
    const upright = (r: number) => { const m = mod(r, 360); return m <= 90 || m >= 270; };
    for (const radial of [false, true]) {
      for (let n = 2; n <= 13; n++) {
        for (let i = 0; i < n; i++) {
          const c = segmentCentre(i, n);
          const r = labelRotation(c, radial);
          assert.ok(upright(r), `n=${n} i=${i} radial=${radial} r=${r}`);
          // flipped by exactly 180 or not at all
          const base = radial ? c - 90 : c;
          assert.ok(r === base || r === base + 180, `n=${n} i=${i}`);
        }
      }
    }
    assert.equal(labelRotation(45, false), 45);
    assert.equal(labelRotation(180, false), 360);
    assert.equal(labelRotation(135, false), 315);
    assert.equal(labelRotation(90, true), 0);
    assert.equal(labelRotation(270, true), 360);
    assert.equal(labelRotation(300, true), 390);
    assert.equal(labelRotation(30, true), -60);
  });

  await test('status sends device_id; budget reason and spin_budget error', async () => {
    const urls: string[] = [];
    const api = createSpinApi({
      apiBase: 'https://x.test', getToken: () => 't', getDeviceId: () => 'dev 1', newIdemKey: () => 'k',
      fetchImpl: (async (u: string) => { urls.push(u); return { status: 200, json: async () => ({ ok: true, enabled: true, can_spin: false, reason: 'budget', segments: [] }) }; }) as unknown as typeof fetch,
    });
    const st = await api.status();
    assert.equal(urls[0], 'https://x.test/me/spin?device_id=dev%201');
    assert.equal(st.reason, 'budget');
    assert.equal(mapSpinError(409, { ok: false, error: 'spin_budget' }).code, 'spin_budget');
    assert.ok(spinStrings.en.e_spin_budget.includes('try again next month'));
    assert.equal(spinStrings.en.pointsBody, 'Added to your points, ready to use now');
    assert.equal(parseResult({ id: 42, segment_id: 's', created_at: '', prize: { kind: 'points', points: 5 } })?.id, '42');
  });

  await test('strings: AR and EN have identical keys, brand rules', () => {
    const ka = Object.keys(spinStrings.ar).sort();
    const ke = Object.keys(spinStrings.en).sort();
    assert.deepEqual(ka, ke);
    for (const k of ka) assert.ok((spinStrings.ar as Record<string, string>)[k] && (spinStrings.en as Record<string, string>)[k], k);
    const all = JSON.stringify(spinStrings);
    assert.ok(!all.includes('للبصريات'));
    assert.ok(!/559071446/.test(all));
    assert.equal(spinStrings.en.note, 'Free game, no purchase needed. Points and Qitaf are never combined on one invoice.');
  });

  console.log(`spin tests: ${passed} passed`);
}

main().catch((e) => { console.error(e); process.exit(1); });
