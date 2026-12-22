// In-app account deletion (App Store 5.1.1(v), Google Play): one Worker call, POST /me/delete.
// No React Native imports, so it runs under plain tsx in the tests.

export type DeleteResult = {
  rewards: 'deleted' | 'none';
  shopify: 'requested' | 'queued' | 'not_found' | 'skipped';
  requestId?: number;
};
export type DeleteErrorCode = 'network' | 'unauthorized' | 'limit' | 'not_configured' | 'server';
export class DeleteAccountError extends Error {
  constructor(readonly code: DeleteErrorCode) { super(code); this.name = 'DeleteAccountError'; }
}

/** What the person is signed in to on this phone. */
export type DeletePlan = 'none' | 'rewards' | 'shopify' | 'both';
export const deletionPlan = (a: { rewards: boolean; shopify: boolean }): DeletePlan =>
  a.rewards && a.shopify ? 'both' : a.rewards ? 'rewards' : a.shopify ? 'shopify' : 'none';

/** Public web page (Google Play deletion URL), served by the Rewards Worker. */
export const deletePageUrl = (apiBase: string) => `${apiBase.replace(/\/+$/, '')}/account/delete`;

type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal }) => Promise<{ status: number; json(): Promise<unknown> }>;

/**
 * Deletes the Rewards membership (when a Rewards token is given) and, with a Shopify token, asks the Worker to erase
 * the online-store customer too. Throws DeleteAccountError. Tokens are sent only to the Worker, never logged.
 */
export async function requestDeletion(opts: {
  apiBase: string; rewardsToken?: string | null; shopifyToken?: string | null; email?: string | null;
  fetchImpl?: FetchLike; timeoutMs?: number;
}): Promise<DeleteResult> {
  const { apiBase, rewardsToken, shopifyToken, email } = opts;
  if (!rewardsToken && !shopifyToken) throw new DeleteAccountError('unauthorized');
  const f: FetchLike = opts.fetchImpl ?? ((u, i) => fetch(u, i));
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (rewardsToken) headers.authorization = `Bearer ${rewardsToken}`;
  const body = JSON.stringify({
    source: 'app',
    shopify: !!shopifyToken,
    ...(shopifyToken ? { shopify_token: shopifyToken } : {}),
    ...(shopifyToken && email ? { email } : {}),
  });
  const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctl ? setTimeout(() => ctl.abort(), opts.timeoutMs ?? 20000) : null;
  let res: { status: number; json(): Promise<unknown> };
  try {
    res = await f(`${apiBase.replace(/\/+$/, '')}/me/delete`, { method: 'POST', headers, body, signal: ctl?.signal });
  } catch { throw new DeleteAccountError('network'); } finally { if (timer) clearTimeout(timer); }
  const j = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; rewards?: string; shopify?: string; request_id?: number } | null;
  if (res.status === 401) throw new DeleteAccountError('unauthorized');
  if (res.status === 429) throw new DeleteAccountError('limit');
  if (res.status === 503 && j?.error === 'not_configured') throw new DeleteAccountError('not_configured');
  if (res.status >= 500 && res.status !== 503) throw new DeleteAccountError('server');
  if (!j || j.ok !== true) throw new DeleteAccountError(res.status >= 500 ? 'network' : 'server');
  const rewards = j.rewards === 'deleted' ? 'deleted' : 'none';
  const shopify = j.shopify === 'requested' || j.shopify === 'queued' || j.shopify === 'not_found' ? j.shopify : 'skipped';
  return { rewards, shopify, ...(typeof j.request_id === 'number' ? { requestId: j.request_id } : {}) };
}

/** AsyncStorage keys with personal data, for every store country (storeKey: SA = bare name, others `<CC>:name`). */
const PER_STORE = ['cartId', 'cartSnap', 'cartOps', 'cartCodes', 'wishlist', 'recent', 'profile'];
const GLOBAL = [
  'rx.saved.v1', 'rewards.me.v1', 'rewards.me.at.v1', 'receipts.pending.v1', 'barakat.push.unregister.v1', 'barakat.device.v1',
  'barakat.addresses.v1', 'eyeHealth.v1', 'rest', 'cartNote', 'spin.terms.accepted.v1', 'auth.bio', 'errorLog',
];
/** The keys to remove out of all AsyncStorage keys (language, country, consent, onboarding and catalog caches stay). */
export function personalKeys(allKeys: readonly string[]): string[] {
  return allKeys.filter((k) => {
    if (GLOBAL.includes(k) || k.startsWith('vault.')) return true;
    const name = /^[A-Z]{2}:(.+)$/.exec(k)?.[1] ?? k;
    return PER_STORE.includes(name);
  });
}
