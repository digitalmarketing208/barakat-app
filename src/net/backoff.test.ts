// Run: npx tsx src/net/backoff.test.ts
import { ThrottleError, backoffMs, isThrottled, parseRetryAfter, retryAfterOf, withBackoff } from './backoff';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };

async function main() {
  const lo = () => 0, hi = () => 0.999999;
  ok(backoffMs(0, { baseMs: 500, rand: lo }) === 250 && backoffMs(0, { baseMs: 500, rand: hi }) === 500, 'attempt 0: 250..500 ms');
  ok(backoffMs(2, { baseMs: 500, rand: lo }) === 1000 && backoffMs(2, { baseMs: 500, rand: hi }) === 2000, 'attempt 2: 1..2 s (exponential)');
  ok(backoffMs(10, { baseMs: 500, capMs: 8000, rand: hi }) === 8000, 'capped');
  ok(backoffMs(0, { baseMs: 500, rand: lo, retryAfterMs: 3000 }) === 3000, 'Retry-After honoured as the minimum');
  ok(backoffMs(0, { baseMs: 500, capMs: 8000, rand: lo, retryAfterMs: 60000 }) === 8000, 'huge Retry-After clamped to cap');
  const spread = new Set(Array.from({ length: 50 }, () => backoffMs(3)));
  ok(spread.size > 5, 'jitter spreads retries');

  ok(parseRetryAfter('2') === 2000 && parseRetryAfter('0.5') === 500, 'Retry-After seconds');
  const now = Date.parse('2026-11-26T10:00:00Z');
  ok(parseRetryAfter('Thu, 26 Nov 2026 10:00:05 GMT', now) === 5000, 'Retry-After HTTP date');
  ok(parseRetryAfter(null) === null && parseRetryAfter('soon') === null, 'missing / invalid Retry-After');

  ok(isThrottled({ errors: [{ message: 'Throttled', extensions: { code: 'THROTTLED' } }] }), 'GraphQL THROTTLED detected');
  ok(!isThrottled({ errors: [{ message: 'Field x does not exist' }] }) && !isThrottled({ data: {} }) && !isThrottled(null), 'other errors are not throttles');
  ok(retryAfterOf(new ThrottleError('t', 1200)) === 1200 && retryAfterOf(new Error('x')) === null, 'retryAfterOf');

  // withBackoff: retries throttles (max 3), waits per backoff, gives up with the last ThrottleError.
  let calls = 0; const waits: number[] = [];
  const sleep = async (ms: number) => { waits.push(ms); };
  const r = await withBackoff(async () => { calls++; if (calls < 3) throw new ThrottleError('429', calls === 1 ? 4000 : null); return 'done'; }, { sleep, rand: lo, baseMs: 500 });
  ok(r === 'done' && calls === 3, 'succeeds after two throttles');
  ok(waits[0] === 4000 && waits[1] === 500, 'first wait honours Retry-After, second is exponential');

  calls = 0; waits.length = 0;
  let thrown: unknown = null;
  try { await withBackoff(async () => { calls++; throw new ThrottleError('429'); }, { sleep, retries: 3 }); } catch (e) { thrown = e; }
  ok(calls === 4 && waits.length === 3 && thrown instanceof ThrottleError, 'max 3 retries, then the throttle surfaces (caller falls back to cache)');

  calls = 0;
  try { await withBackoff(async () => { calls++; throw new Error('boom'); }, { sleep }); } catch { /* expected */ }
  ok(calls === 1, 'non-throttle errors are not retried');
}

main().then(() => {
  if (fail) { console.error(`${fail} failed`); process.exit(1); }
  console.log('all backoff tests passed');
}).catch((e) => { console.error(e); process.exit(1); });
