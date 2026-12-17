import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS, applyRegion, CONTACT, REGION, uaeEnabled } from '../src/config';
import { plansVisible } from '../src/planFlag';
import { buildDeleteRoute } from '../src/auth/deleteRequest';
import { money } from '../src/shopify';

test('SA is default currency SAR', () => {
  applyRegion('SA');
  assert.equal(CONTACT.currency, 'SAR');
  assert.equal(REGION.code, 'SA');
});
test('AE falls back to SA until the UAE store is configured', () => {
  applyRegion('AE');
  if (!uaeEnabled) { assert.equal(REGION.code, 'SA'); assert.equal(CONTACT.currency, 'SAR'); }
  else { assert.equal(CONTACT.currency, 'AED'); }
  assert.equal(REGIONS.AE.cur.code, 'AED');
  applyRegion('SA');
});
test('money formats integers without decimals and others with 2', () => {
  assert.equal(money({ amount: '499.00' }), '499');
  assert.equal(money({ amount: '499.5' }), '499.50');
});
test('iOS plans flag: hidden on iOS by default, on with flag, always on Android', () => {
  assert.equal(plansVisible('ios'), false);
  assert.equal(plansVisible('ios', '0'), false);
  assert.equal(plansVisible('ios', '1'), true);
  assert.equal(plansVisible('android'), true);
  assert.equal(plansVisible('web'), true);
});
test('delete account: emails support when address set, with encoded subject/body', () => {
  const r = buildDeleteRoute('privacy@example.test', 'Delete & go', 'Account: a@b.c');
  assert.equal(r.channel, 'email');
  if (r.channel === 'email') {
    assert.ok(r.url.startsWith('mailto:privacy@example.test?subject=Delete%20%26%20go&body='));
    assert.ok(r.url.includes('Account%3A%20a%40b.c'));
  }
});
test('delete account: falls back to WhatsApp when no email', () => {
  const r = buildDeleteRoute('', 's', 'msg');
  assert.deepEqual(r, { channel: 'whatsapp', message: 'msg' });
  assert.deepEqual(buildDeleteRoute(undefined, 's', 'm'), { channel: 'whatsapp', message: 'm' });
});
