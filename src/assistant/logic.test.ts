import assert from 'node:assert/strict';
import { COPY, WA_TEXT, handoverText, intentOf, isSafe, say, searchQuery, teamOpen } from './logic';

assert.equal(intentOf('أبغى أكلم موظف'), 'handover');
assert.equal(intentOf('agent please'), 'handover');
assert.equal(intentOf('التحقق من التأمين'), 'insurance');
assert.equal(intentOf('حجز فحص نظر'), 'booking');
assert.equal(intentOf('وين طلبي'), 'track');
assert.equal(intentOf('هل هي متوفرة في فرع قريب'), 'branches');
assert.equal(intentOf('أبغى نظارة شمسية نسائية سوداء كات آي'), 'search');
assert.equal(searchQuery('أبغى نظارة شمسية سوداء "x"'), 'شمسية سوداء x');

// Sat 23 Dec 2026 is a Wednesday. Riyadh = UTC+3.
assert.equal(teamOpen(Date.parse('2026-12-23T09:30:00+03:00')), true);
assert.equal(teamOpen(Date.parse('2026-12-23T18:00:00+03:00')), false, '6 pm closed');
assert.equal(teamOpen(Date.parse('2026-12-23T08:59:00+03:00')), false);
assert.equal(teamOpen(Date.parse('2026-12-25T12:00:00+03:00')), false, 'Friday closed');
assert.equal(teamOpen(Date.parse('2026-12-26T12:00:00+03:00')), true, 'Saturday open');

// No promises in any fixed copy, in either language.
for (const [k, v] of Object.entries(COPY)) for (const l of ['ar', 'en'] as const) assert.ok(isSafe(say(k as keyof typeof COPY, l, { d: '16 ديسمبر', n: 25, h: 'x', t: '9:41' })), `${k}/${l}`);
for (const v of Object.values(WA_TEXT)) { assert.ok(isSafe(v.ar)); assert.ok(isSafe(v.en)); }
assert.equal(isSafe('السعر 594 ر.س'), false);
assert.equal(isSafe('يصلك بكرة'), false);
assert.equal(isSafe('We reply within 10 minutes'), false);
assert.equal(isSafe('تم الحجز'), false);
assert.ok(COPY.welcome.ar.includes('نظارات البركات'));
assert.ok(!JSON.stringify(COPY).match(/بوبا|تكافل|ميدغلف|tawuniya|bupa|medgulf/i), 'no insurer names');

const h = handoverText({ lang: 'ar', topic: 'توفر Galia Bonnieux في فروع الرياض', lastShown: 'ثلاثة فروع', history: ['a', 'b', 'c', 'd'] });
assert.ok(h.includes('الموضوع') && h.includes('b / c / d') && !h.includes('a /'));
console.log('assistant ok');
