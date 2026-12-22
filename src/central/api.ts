// HTTP calls to Barakat central systems (Apps Script web apps and the Qitaf Zapier hook).
// No secrets: URLs come from EXPO_PUBLIC_* env (src/config.ts CENTRAL). 10s timeout. Callers fall back to WhatsApp.
import { CENTRAL } from '../config';
import { REWARDS_API, readToken } from '../rewards/session';
import { fromBoardTrack, type Tracked } from './orderStatus';

const TIMEOUT_MS = 10000;
export type SendResult = { ok: true; ref?: string } | { ok: false; reason: 'off' | 'network' | 'rejected' };

async function withTimeout<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try { return await run(ctrl.signal); } finally { clearTimeout(timer); }
}

async function readJson(res: Response): Promise<Record<string, unknown> | null> {
  try { const j = await res.json(); return j && typeof j === 'object' ? (j as Record<string, unknown>) : null; } catch { return null; }
}

// Apps Script: a text/plain body avoids a CORS preflight on web; the script parses e.postData.contents as JSON.
async function postJson(url: string, body: unknown, accept: (j: Record<string, unknown> | null, res: Response) => boolean): Promise<SendResult> {
  if (!url) return { ok: false, reason: 'off' };
  try {
    return await withTimeout(async (signal) => {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8', Accept: 'application/json' }, body: JSON.stringify(body), signal });
      if (!res.ok) return { ok: false, reason: 'rejected' } as const;
      const j = await readJson(res);
      if (!accept(j, res)) return { ok: false, reason: 'rejected' } as const;
      const ref = j && (typeof j.id === 'string' || typeof j.id === 'number') ? String(j.id) : j && typeof j.ref === 'string' ? j.ref : undefined;
      return { ok: true, ref } as const;
    });
  } catch {
    return { ok: false, reason: 'network' };
  }
}

export type BookingRequest = {
  name: string;
  /** 9665XXXXXXXX */
  mobile: string;
  /** branch shop code, e.g. B101 / C131 */
  branch: string;
  branchName: string;
  /** YYYY-MM-DD (Saudi date) */
  date: string;
  /** HH:MM (24 h, Saudi time) */
  time: string;
  type: 'optical' | 'hearing';
  lang: 'ar' | 'en';
  source: 'app';
};

export const bookingEnabled = () => !!CENTRAL.bookingUrl;
/** Eye-test / hearing-test booking. Success needs a JSON `{ ok: true }` (Apps Script returns HTML on script errors). */
export const postBooking = (b: BookingRequest) => postJson(CENTRAL.bookingUrl, b, (j) => !!j && j.ok === true);

export type QitafRequest = {
  name: string; mobile: string;
  /** online order number, or '' when the purchase was in a branch */
  order: string;
  /** branch shop code for in-store purchases ('' for online) */
  branch: string;
  points: number;
  lang: 'ar' | 'en';
  source: 'app';
};
export const qitafEnabled = () => CENTRAL.qitafEnabled;
/** Sent through the Rewards Worker with the member's token. Not a member / signed out → reason 'off' (screen falls back to WhatsApp). */
export async function postQitaf(q: QitafRequest): Promise<SendResult> {
  if (!CENTRAL.qitafEnabled) return { ok: false, reason: 'off' };
  const token = await readToken().catch(() => null);
  if (!token) return { ok: false, reason: 'off' };
  try {
    return await withTimeout(async (signal) => {
      const res = await fetch(`${REWARDS_API}/qitaf/request`, {
        method: 'POST', signal,
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(q),
      });
      if (res.status === 401) return { ok: false, reason: 'off' } as const;
      const j = await readJson(res);
      if (!res.ok || !j || j.ok !== true) return { ok: false, reason: 'rejected' } as const;
      return { ok: true, ref: typeof j.ref === 'string' ? j.ref : undefined } as const;
    });
  } catch {
    return { ok: false, reason: 'network' };
  }
}

export const boardEnabled = () => !!CENTRAL.supportBoardUrl;
/**
 * Support Board order status via the board's public RPC (POST rpc=publicTrackOrder, Apps Script doPost). Returns null when not found;
 * throws on network errors so the caller can try the next source.
 */
export async function boardStatus(order: string, mobile: string): Promise<Tracked | null> {
  if (!CENTRAL.supportBoardUrl) return null;
  // POST to the board's public RPC (publicTrackOrder) so the mobile number never appears in a URL or server log.
  const rpc = JSON.stringify({
    channel: 'barakat-shopify-rpc-v1', id: `req_app${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`,
    format: 'json', method: 'publicTrackOrder', args: [order, mobile],
  });
  return withTimeout(async (signal) => {
    const res = await fetch(CENTRAL.supportBoardUrl, {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8', Accept: 'application/json' },
      body: `rpc=${encodeURIComponent(rpc)}`,
    });
    if (!res.ok) throw new Error(`board ${res.status}`);
    const j = await readJson(res);
    if (j && j.ok === false && typeof j.error === 'string' && /could not find|لم نجد/i.test(j.error)) return null; // not on the board
    if (!j || j.ok !== true) throw new Error('board error'); // paused, throttled or bad answer: caller tries the next source
    return fromBoardTrack(j.result, order);
  });
}
