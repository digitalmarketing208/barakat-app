import assert from 'node:assert/strict';
import { EMPTY_INS_FORM, SITE_INSURANCE_ENDPOINT, buildInsPayload, digits, insErrorKey, insView, insWhatsappText, insuranceEndpoint, postIns, statusIns, validateInsForm } from './insuranceCheck';

const good = { ...EMPTY_INS_FORM, name: 'سارة أحمد', mobile: '٠٥٥١٢٣٤٥٦٧', id: '1012345678', dd: '5', mm: '9', yy: '1990', insurer: 'X Insurance', city: 'riyadh', branch: 'B101', consent: true };
assert.equal(digits('٠٥٥ 123'), '055123');
assert.deepEqual(validateInsForm(good, 2026), []);
assert.deepEqual(validateInsForm(EMPTY_INS_FORM, 2026).sort(), ['branch', 'city', 'consent', 'dd', 'id', 'insurer', 'mm', 'mobile', 'name', 'yy'].sort());
assert.deepEqual(validateInsForm({ ...good, id: '3012345678', mobile: '0612345678', email: 'bad@', yy: '2030' }, 2026).sort(), ['email', 'id', 'mobile', 'yy']);

const p = buildInsPayload(good, { branchName: 'Olaya Kingdom', lang: 'ar', lat: 24.1234567, eventId: 'e1' });
assert.equal(p.mobile, '0551234567');
assert.equal(p.birth, '05/09/1990');
assert.equal(p.cal, 'g');
assert.equal(p.branch, 'B101');
assert.equal(p.lat, 24.123457);
assert.equal(p.lng, '');
assert.equal(p.consent, true);
assert.equal(p.hp, '');
assert.equal(p.event_id, 'e1');

assert.equal(insuranceEndpoint(''), SITE_INSURANCE_ENDPOINT);
assert.equal(insuranceEndpoint(' https://x/exec '), 'https://x/exec');
assert.equal(insView(null), 'pending');
assert.equal(insView({ status: 'pending' }), 'pending');
assert.equal(insView({ status: 'covered' }), 'covered');
assert.equal(insView({ status: 'copay' }), 'copay');
assert.equal(insView({ status: 'not' }), 'not');
assert.equal(insView({ status: 'info' }), 'info');
assert.equal(insErrorKey({ error: 'wait' }), 'wait');
assert.equal(insErrorKey({ error: 'invalid' }), 'err');
assert.equal(insErrorKey(null), 'net');
assert.ok(!insWhatsappText(good, true, 'العليا').includes('1012345678'), 'no ID number in WhatsApp text');

(async () => {
  const calls: { url: string; body: string }[] = [];
  const f = async (url: string, init: { body: string }) => { calls.push({ url, body: init.body }); return { json: async () => ({ ok: true, ref: 'BI1-1' }) }; };
  assert.deepEqual(await postIns('https://e/exec', p, f), { ok: true, ref: 'BI1-1' });
  await statusIns('https://e/exec', 'BI1-1', '١٠١٢٣٤٥٦٧٨', f);
  assert.deepEqual(JSON.parse(calls[1].body), { a: 'status', ref: 'BI1-1', id: '1012345678' });
  assert.equal(calls[0].url, 'https://e/exec');
  console.log('insurance check tests passed');
})().catch((e) => { console.error(e); process.exit(1); });
