// Run: npx tsx src/account/deleteApi.test.ts   (fetch is injected; checks the /me/delete call and the local-wipe key list)
import assert from 'node:assert/strict';
import { DeleteAccountError, deletePageUrl, deletionPlan, personalKeys, requestDeletion } from './deleteApi';

type Call = { url: string; init: { method: string; headers: Record<string, string>; body: string } };
const fake = (status: number, body: unknown, calls: Call[] = []) => async (url: string, init: Call['init']) => {
  calls.push({ url, init }); return { status, json: async () => body };
};
const code = async (p: Promise<unknown>) => { try { await p; return 'ok'; } catch (e) { assert.ok(e instanceof DeleteAccountError); return e.code; } };

(async () => {
  assert.equal(deletionPlan({ rewards: false, shopify: false }), 'none');
  assert.equal(deletionPlan({ rewards: true, shopify: false }), 'rewards');
  assert.equal(deletionPlan({ rewards: false, shopify: true }), 'shopify');
  assert.equal(deletionPlan({ rewards: true, shopify: true }), 'both');
  assert.equal(deletePageUrl('https://w.example.dev/'), 'https://w.example.dev/account/delete');

  // Rewards only: bearer token, shopify false, no Shopify token or email sent
  let calls: Call[] = [];
  let r = await requestDeletion({ apiBase: 'https://w.dev', rewardsToken: 'rt', email: 'a@b.co', fetchImpl: fake(200, { ok: true, rewards: 'deleted', shopify: 'skipped', request_id: 4 }, calls) });
  assert.deepEqual(r, { rewards: 'deleted', shopify: 'skipped', requestId: 4 });
  assert.equal(calls[0].url, 'https://w.dev/me/delete'); assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.headers.authorization, 'Bearer rt');
  assert.deepEqual(JSON.parse(calls[0].init.body), { source: 'app', shopify: false });

  // Both: Shopify flag + customer token + email hint
  calls = [];
  r = await requestDeletion({ apiBase: 'https://w.dev', rewardsToken: 'rt', shopifyToken: 'st', email: 'a@b.co', fetchImpl: fake(200, { ok: true, rewards: 'deleted', shopify: 'queued' }, calls) });
  assert.equal(r.shopify, 'queued');
  assert.deepEqual(JSON.parse(calls[0].init.body), { source: 'app', shopify: true, shopify_token: 'st', email: 'a@b.co' });

  // Shopify only: no bearer header
  calls = [];
  r = await requestDeletion({ apiBase: 'https://w.dev', shopifyToken: 'st', fetchImpl: fake(200, { ok: true, rewards: 'none', shopify: 'requested' }, calls) });
  assert.equal(calls[0].init.headers.authorization, undefined); assert.equal(r.rewards, 'none'); assert.equal(r.shopify, 'requested');

  // errors
  assert.equal(await code(requestDeletion({ apiBase: 'x' })), 'unauthorized');
  assert.equal(await code(requestDeletion({ apiBase: 'x', rewardsToken: 't', fetchImpl: fake(401, { ok: false }) })), 'unauthorized');
  assert.equal(await code(requestDeletion({ apiBase: 'x', rewardsToken: 't', fetchImpl: fake(429, { ok: false, error: 'limit_reached' }) })), 'limit');
  assert.equal(await code(requestDeletion({ apiBase: 'x', shopifyToken: 's', fetchImpl: fake(503, { ok: false, error: 'not_configured' }) })), 'not_configured');
  assert.equal(await code(requestDeletion({ apiBase: 'x', rewardsToken: 't', fetchImpl: fake(500, { ok: false }) })), 'server');
  assert.equal(await code(requestDeletion({ apiBase: 'x', rewardsToken: 't', fetchImpl: async () => { throw new Error('offline'); } })), 'network');

  // local wipe keys: personal data for every store, settings and catalog caches kept
  const all = ['cartId', 'AE:cartId', 'wishlist', 'AE:wishlist', 'recent', 'cartSnap', 'cartOps', 'cartCodes', 'profile', 'AE:profile', 'vault.profile', 'vault.AE:profile',
    'rx.saved.v1', 'rewards.me.at.v1', 'barakat.addresses.v1', 'cartNote', 'eyeHealth.v1', 'receipts.pending.v1',
    'lang', 'country.v1', 'barakat.consent.v1', 'onboarding.done.v1', 'offcat:v1', 'offers:clock:v1', 'auth.discovery'];
  const gone = personalKeys(all);
  for (const k of ['lang', 'country.v1', 'barakat.consent.v1', 'onboarding.done.v1', 'offcat:v1', 'offers:clock:v1', 'auth.discovery']) assert.ok(!gone.includes(k), k);
  assert.equal(gone.length, all.length - 7);
  console.log('deleteApi tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
