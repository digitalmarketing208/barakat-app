// Retry timing for Shopify throttling (HTTP 429 and GraphQL THROTTLED). Pure: no React Native imports (unit-tested).

export type BackoffOpts = {
  /** first delay, doubled per attempt */
  baseMs?: number;
  /** longest wait for one attempt (Retry-After above this is clamped) */
  capMs?: number;
  /** server-requested wait for this attempt, if any */
  retryAfterMs?: number | null;
  /** 0..1 random source (tests pass a fixed one) */
  rand?: () => number;
};

/**
 * Delay before retry number `attempt` (0-based): "full jitter" exponential backoff, base * 2^attempt, a random point in
 * the upper half so retries from many phones spread out. A Retry-After from the server is honoured as the minimum.
 */
export function backoffMs(attempt: number, o: BackoffOpts = {}): number {
  const base = o.baseMs ?? 500, cap = o.capMs ?? 8000, rand = o.rand ?? Math.random;
  const exp = Math.min(cap, base * 2 ** Math.max(0, attempt));
  const jittered = exp / 2 + rand() * (exp / 2);
  const ra = o.retryAfterMs != null && o.retryAfterMs > 0 ? Math.min(cap, o.retryAfterMs) : 0;
  return Math.round(Math.max(jittered, ra));
}

/** Retry-After header: delta-seconds ("2", "0.5") or an HTTP date. Returns milliseconds, or null when absent/invalid. */
export function parseRetryAfter(v: string | null | undefined, now = Date.now()): number | null {
  if (!v) return null;
  const s = v.trim();
  if (/^\d+(\.\d+)?$/.test(s)) return Math.round(Number(s) * 1000);
  const t = Date.parse(s);
  return Number.isFinite(t) ? Math.max(0, t - now) : null;
}

type GqlErr = { message?: string; extensions?: { code?: string } };
/** True when a GraphQL response says the request was throttled (Storefront returns 200 + errors[].extensions.code THROTTLED). */
export function isThrottled(json: unknown): boolean {
  const errs = (json as { errors?: GqlErr[] } | null)?.errors;
  return Array.isArray(errs) && errs.some((e) => e?.extensions?.code === 'THROTTLED' || /throttled/i.test(e?.message ?? ''));
}

/** Error carrying the server's requested wait, so outer retry loops (offline sync) can honour it too. */
export class ThrottleError extends Error {
  constructor(msg: string, public retryAfterMs: number | null = null) { super(msg); }
}
export const retryAfterOf = (e: unknown): number | null =>
  e && typeof e === 'object' && 'retryAfterMs' in e && typeof (e as { retryAfterMs: unknown }).retryAfterMs === 'number' ? (e as { retryAfterMs: number }).retryAfterMs : null;

export type Sleep = (ms: number) => Promise<void>;
const realSleep: Sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Runs `fn`; while it throws a ThrottleError, waits (backoffMs, honouring its retryAfterMs) and tries again,
 * at most `retries` extra times. Any other error, or the last throttle, is rethrown to the caller.
 */
export async function withBackoff<T>(fn: () => Promise<T>, o: BackoffOpts & { retries?: number; sleep?: Sleep } = {}): Promise<T> {
  const retries = o.retries ?? 3, sleep = o.sleep ?? realSleep;
  for (let attempt = 0; ; attempt++) {
    try { return await fn(); } catch (e) {
      if (!(e instanceof ThrottleError) || attempt >= retries) throw e;
      await sleep(backoffMs(attempt, { ...o, retryAfterMs: e.retryAfterMs }));
    }
  }
}
