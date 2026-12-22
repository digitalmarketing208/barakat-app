// Barakat Spin client (docs/CONTRACT-v1.3.md, "Spin the Wheel"). Same envelope, timeout and error style as
// src/rewards/rewardsApi.ts, but with its own error codes (and `next_at` on spin_used), so it does its own fetch.
// No native imports here: the device id and the idempotency-key generator are injected (see client.ts),
// which keeps this file testable with plain node.
//
// The prize is decided by the Rewards Worker. This client never picks, stores or caches a prize.

export type SpinKind = 'points' | 'discount' | 'perk';
/** `budget`: this month's prize budget is used up ("the wheel is resting"). */
export type SpinReason = 'spin_used' | 'spin_off' | 'too_new' | 'frozen' | 'not_member' | 'budget';

export interface SpinSegment { id: string; kind: SpinKind; label_ar: string; label_en: string; color?: string }

export interface SpinPrize {
  kind: SpinKind;
  points?: number;
  sar?: number;
  min_order_sar?: number;
  discount_code?: string;
  perk?: 'eyetest' | string;
  label_ar: string;
  label_en: string;
  expires_at?: string;
}

export interface SpinResult { id: string; segment_id: string; created_at: string; prize: SpinPrize }

export interface SpinStatus {
  enabled: boolean;
  can_spin: boolean;
  next_at: string | null;
  reason: SpinReason | null;
  terms_version: string;
  segments: SpinSegment[];
  last: SpinResult | null;
}

export interface SpinPostResponse { spin: SpinResult; next_at: string | null; member?: unknown }

export type SpinErrorCode =
  | 'spin_off' | 'spin_used' | 'spin_budget' | 'not_member' | 'frozen' | 'device_limit' | 'too_new' | 'terms_required'
  | 'unauthorized' | 'bad_request'
  // client-side
  | 'network' | 'unsupported' | 'server' | 'config';

export const SPIN_API_CODES: SpinErrorCode[] = [
  'spin_off', 'spin_used', 'spin_budget', 'not_member', 'frozen', 'device_limit', 'too_new', 'terms_required', 'unauthorized', 'bad_request',
];

export class SpinError extends Error {
  readonly code: SpinErrorCode;
  readonly status: number;
  /** next allowed spin, sent with spin_used */
  readonly nextAt: string | null;
  constructor(code: SpinErrorCode, status = 0, nextAt: string | null = null, message?: string) {
    super(message || code);
    this.name = 'SpinError';
    this.code = code;
    this.status = status;
    this.nextAt = nextAt;
  }
}

/** True for errors where repeating the same request (same idem_key) is the right move. */
export const isRetryable = (e: unknown) => e instanceof SpinError && (e.code === 'network' || e.code === 'server');

type Body = { ok?: boolean; error?: string; message?: string; next_at?: unknown } | null;

/** Maps an HTTP status + JSON body to a SpinError. 404/405/501 mean the server has no spin routes yet. */
export function mapSpinError(status: number, body: Body): SpinError {
  const nextAt = body && typeof body.next_at === 'string' ? body.next_at : null;
  if (status === 404 || status === 405 || status === 501) return new SpinError('unsupported', status);
  const raw = body?.error || (status === 401 ? 'unauthorized' : '');
  const code: SpinErrorCode = (SPIN_API_CODES as string[]).includes(raw) ? (raw as SpinErrorCode) : 'server';
  return new SpinError(code, status, nextAt, body?.message);
}

const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);
const KINDS: SpinKind[] = ['points', 'discount', 'perk'];
const REASONS: SpinReason[] = ['spin_used', 'spin_off', 'too_new', 'frozen', 'not_member', 'budget'];

export function parsePrize(o: unknown): SpinPrize | null {
  if (!o || typeof o !== 'object') return null;
  const p = o as Record<string, unknown>;
  const kind = str(p.kind) as SpinKind;
  if (!KINDS.includes(kind)) return null;
  return {
    kind,
    points: num(p.points), sar: num(p.sar), min_order_sar: num(p.min_order_sar),
    discount_code: str(p.discount_code) || undefined,
    perk: str(p.perk) || undefined,
    label_ar: str(p.label_ar), label_en: str(p.label_en),
    expires_at: str(p.expires_at) || undefined,
  };
}

export function parseResult(o: unknown): SpinResult | null {
  if (!o || typeof o !== 'object') return null;
  const r = o as Record<string, unknown>;
  const prize = parsePrize(r.prize);
  if (!prize) return null;
  return { id: String(r.id ?? ''), segment_id: str(r.segment_id), created_at: str(r.created_at), prize };
}

export function parseSegments(v: unknown): SpinSegment[] {
  if (!Array.isArray(v)) return [];
  const out: SpinSegment[] = [];
  for (const o of v) {
    if (!o || typeof o !== 'object') continue;
    const s = o as Record<string, unknown>;
    const kind = str(s.kind) as SpinKind;
    if (!str(s.id) || !KINDS.includes(kind)) continue;
    out.push({ id: str(s.id), kind, label_ar: str(s.label_ar), label_en: str(s.label_en), color: str(s.color) || undefined });
  }
  return out;
}

export function parseStatus(o: Record<string, unknown>): SpinStatus {
  const reason = str(o.reason) as SpinReason;
  return {
    enabled: o.enabled === true,
    can_spin: o.can_spin === true,
    next_at: str(o.next_at) || null,
    reason: REASONS.includes(reason) ? reason : null,
    terms_version: str(o.terms_version, '1') || '1',
    segments: parseSegments(o.segments),
    last: parseResult(o.last),
  };
}

export interface SpinApiOptions {
  apiBase: string;
  getToken: () => string | null | Promise<string | null>;
  getDeviceId: () => string | Promise<string>;
  /** idempotency-key generator (expo-crypto randomUUID in the app) */
  newIdemKey: () => string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export const SPIN_TIMEOUT_MS = 12000;

export function createSpinApi(opts: SpinApiOptions) {
  const base = (opts.apiBase || '').replace(/\/+$/, '');
  const timeoutMs = opts.timeoutMs && opts.timeoutMs > 0 ? opts.timeoutMs : SPIN_TIMEOUT_MS;
  const doFetch = opts.fetchImpl || ((...a: Parameters<typeof fetch>) => fetch(...a));

  async function call(path: string, body?: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!base) throw new SpinError('config');
    const token = await opts.getToken();
    if (!token) throw new SpinError('unauthorized', 401);
    const headers: Record<string, string> = { Accept: 'application/json', Authorization: 'Bearer ' + token };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let res: Response;
    let data: Body = null;
    try {
      try {
        res = await doFetch(base + path, {
          method: body === undefined ? 'GET' : 'POST', headers,
          body: body === undefined ? undefined : JSON.stringify(body), signal: ctrl.signal,
        });
      } catch {
        throw new SpinError('network');
      }
      try {
        data = (await res.json()) as Body;
      } catch {
        if (ctrl.signal.aborted) throw new SpinError('network');
        data = null;
      }
    } finally {
      clearTimeout(timer);
    }
    if (!data || data.ok !== true) throw mapSpinError(res.status, data);
    return data as Record<string, unknown>;
  }

  async function spin(idem_key: string, terms_version: string): Promise<SpinPostResponse> {
    const device_id = await opts.getDeviceId();
    const o = await call('/me/spin', { device_id, idem_key, terms_version });
    const result = parseResult(o.spin);
    if (!result) throw new SpinError('server', 200, null, 'bad spin payload');
    return { spin: result, next_at: str(o.next_at) || null, member: o.member };
  }

  return {
    // device_id lets the server answer for this device too (device-limited members see the right state).
    status: async (): Promise<SpinStatus> => {
      const device_id = await opts.getDeviceId();
      return parseStatus(await call('/me/spin' + (device_id ? '?device_id=' + encodeURIComponent(device_id) : '')));
    },
    history: async (): Promise<SpinResult[]> => {
      const o = await call('/me/spin/history');
      return (Array.isArray(o.spins) ? o.spins : []).map(parseResult).filter((r): r is SpinResult => !!r);
    },
    spin,
    /**
     * One spin attempt = one idem_key. `run` may be called again after a network/server failure and sends the
     * same key, so the server returns the stored result instead of spinning twice.
     */
    newAttempt: (): SpinAttempt => {
      const idemKey = opts.newIdemKey();
      return { idemKey, run: (terms_version: string) => spin(idemKey, terms_version) };
    },
  };
}

export interface SpinAttempt { readonly idemKey: string; run: (terms_version: string) => Promise<SpinPostResponse> }
export type SpinApi = ReturnType<typeof createSpinApi>;

/**
 * Index of the server's segment on the wheel, or -1 when the wheel has no such segment (e.g. the prize table
 * changed since the wheel loaded). On -1 the screen reveals the prize without landing on a misleading segment.
 */
export function segmentIndexFor(segments: SpinSegment[], result: SpinResult): number {
  return segments.findIndex((s) => s.id === result.segment_id);
}
