import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CUSTOMERS, LENSES } from '../src/lensgame/content';

const ids = new Set(LENSES.map((l) => l.id));
const byId = (id: string) => CUSTOMERS.find((c) => c.id === id)!;
const texts = [...LENSES.flatMap((l) => [{ ar: l.ar, en: l.en }, l.does, l.tip]), ...CUSTOMERS.map((c) => c.says)];

test('ids are unique', () => {
  assert.equal(ids.size, LENSES.length);
  assert.equal(new Set(CUSTOMERS.map((c) => c.id)).size, CUSTOMERS.length);
  assert.equal(new Set(CUSTOMERS.map((c) => c.says.ar)).size, CUSTOMERS.length);
});
test('answers and close ids exist; answer never in close; no duplicates', () => {
  for (const c of CUSTOMERS) {
    assert.ok(ids.has(c.answer), `${c.id}: ${c.answer}`);
    for (const x of c.close) assert.ok(ids.has(x), `${c.id}: ${x}`);
    assert.ok(!c.close.includes(c.answer), c.id);
    assert.equal(new Set(c.close).size, c.close.length, c.id);
  }
});
test('at least 170 customers, every level well stocked, every lens an answer 8 times or more on 3+ backgrounds', () => {
  assert.ok(CUSTOMERS.length >= 170);
  for (const n of [1, 2, 3]) assert.ok(CUSTOMERS.filter((c) => c.level === n).length >= 45, `level ${n}`);
  for (const l of LENSES) {
    const mine = CUSTOMERS.filter((c) => c.answer === l.id);
    assert.ok(mine.length >= 8, `${l.id}: ${mine.length}`);
    assert.ok(new Set(mine.map((c) => c.bg)).size >= 3, `${l.id} backgrounds`);
    assert.equal(new Set(mine.map((c) => c.level)).size, 3, `${l.id} levels`);
  }
});
test('at least 3 clearly wrong lenses for every customer', () => {
  for (const c of CUSTOMERS) assert.ok(LENSES.length - 1 - c.close.length >= 3, c.id);
});
test('stand-in lenses are never offered as wrong', () => {
  const need = (answer: string, close: string[]) => {
    for (const c of CUSTOMERS.filter((x) => x.answer === answer)) for (const x of close) assert.ok(c.close.includes(x), `${c.id} needs ${x}`);
  };
  need('hmc', ['bluewall', 'uvprotect', 'lifelong']); // every coating system includes anti-reflection
  need('lifelong', ['hmc']);
  need('gamers', ['bluewall']); need('bluewall', ['gamers']);
  need('transitions', ['uvprotect']);
  need('triomyocare', ['viva']);
  need('prisma', ['prisma-id', 'camber']); need('camber', ['prisma', 'prisma-id']); need('prisma-id', ['prisma', 'camber']);
  need('office', ['plus-mobile', 'prisma', 'comfort']); need('plus-mobile', ['office', 'prisma']);
  for (const c of CUSTOMERS.filter((x) => x.fx === 'night_glare')) assert.ok(c.close.includes('hmc'), c.id);
});
test('Signia Drive vs Prisma Plus Drive: the wrong one appears only when the customer says so', () => {
  for (const c of CUSTOMERS.filter((x) => x.answer === 'signia-drive' && !x.close.includes('plus-drive')))
    assert.match(c.says.ar, /ما احتجت نظارة قراءة|القريب عندي واضح|بدون نظارة قراءة/, c.id);
  for (const c of CUSTOMERS.filter((x) => x.answer === 'plus-drive' && !x.close.includes('signia-drive')))
    assert.match(c.says.ar, /قراءة|للخريطة/, c.id);
  assert.match(byId('no-tint').says.ar, /ما أبغاها تغمق/);
  assert.match(byId('twenty-five').says.ar, /ما أحتاج نظارة قراءة/);
});
test('kids myopia lens always mentions the specialist', () => {
  for (const c of CUSTOMERS.filter((x) => x.answer === 'triomyocare')) { assert.match(c.says.ar, /الأخصائي/); assert.match(c.says.en, /specialist/); }
  assert.match(LENSES.find((l) => l.id === 'triomyocare')!.does.ar, /الأخصائي/);
});
test('both languages present and within length limits', () => {
  for (const t of texts) { assert.match(t.ar, /[\u0600-\u06FF]/, t.en); assert.match(t.en, /[A-Za-z]/); assert.doesNotMatch(t.en, /[\u0600-\u06FF]/); }
  for (const c of CUSTOMERS) for (const s of [c.says.ar, c.says.en]) assert.ok(s.length <= 70, `${s.length}: ${s}`);
  for (const l of LENSES) {
    for (const s of [l.ar, l.en]) assert.ok(s.length <= 26, s);
    for (const s of [l.does.ar, l.does.en, l.tip.ar, l.tip.en]) assert.ok(s.length <= 60, `${s.length}: ${s}`);
  }
});
test('no banned names, origin, prices, medical promises or guarantees', () => {
  const all = JSON.stringify(texts);
  assert.doesNotMatch(all, /zeiss|essilor|nikon|زايس|إيسيلور|ايسيلور|نيكون|eyewa|magrabi|lenskart|مغربي|ايوا|أيوا/i);
  assert.doesNotMatch(all, /صنع في|صناعة|مصنع|made in|factory|سعودية|saudi/i);
  assert.doesNotMatch(all, /[%٪]|\bSAR\b|ريال|ر\.س|خصم|discount/i);
  assert.doesNotMatch(all, /علاج|يعالج|تعالج|يشفي|شفاء|يمنع|تمنع|يوقف|توقف|\b(cures?|treats?|treatment|heals?|prevents?|stops)\b/i);
  assert.doesNotMatch(all, /مضمون|ضمان|نضمن|guarantee|warranty|100/i);
  assert.doesNotMatch(all, /مرض|مريض|أعمى|\b(sick|ill|patient|blind|disease)\b/i);
  assert.doesNotMatch(all, /نوم|أنام|أرق|\bsleep|insomnia|retina|شبكية|damage/i);
  assert.doesNotMatch(all, /—/);
});

// The server replays rounds by customer index: these must stay first and in this order for ever.
const FIRST_59 = [
  'signs', 'back-row', 'wave', 'laptop-day', 'exam-week', 'twenty-five', 'dammam', 'signs-night',
  'night-driver', 'night-shift', 'dash-readers', 'two-pairs-road', 'mirrors', 'fifty-night', 'accordion', 'readers-paper',
  'desk-forty', 'majlis-pairs', 'label', 'first-progressive', 'floor-waves', 'room-moves', 'guest-turn', 'my-measure',
  'tailored', 'narrow-sides', 'family-group', 'short-arm', 'tablet-books', 'padel', 'hike', 'fishing',
  'captain', 'panel-up', 'top-shelf', 'ceiling-lights', 'flash', 'clean-mirror', 'daily-filter', 'screen-to-screen',
  'just-coating', 'riyadh-sun', 'beach-day', 'no-tint', 'fries', 'dust', 'ten-wipes', 'cup-base',
  'sticks-out', 'heavy-nose', 'one-pair', 'mall-exit', 'swap', 'ranked', 'squad', 'stream',
  'daughter', 'primary', 'more-than-board',
];
test('the first 59 customers keep their ids and order', () => {
  assert.deepEqual(CUSTOMERS.slice(0, 59).map((c) => c.id), FIRST_59);
});
test('every background is used, the 12 added ones at least 4 times each', () => {
  const count = (bg: string) => CUSTOMERS.filter((c) => c.bg === bg).length;
  for (const bg of ['kitchen', 'supermarket', 'tv_majlis', 'airport', 'gym', 'desert_camp', 'workshop', 'teacher_board', 'night_rain', 'coffee_shop', 'stadium', 'book_reading'])
    assert.ok(count(bg) >= 4, `${bg}: ${count(bg)}`);
  for (const bg of ['night_road', 'day_road', 'laptop', 'phone', 'gaming', 'beach', 'street_sun', 'majlis_menu', 'office_desk', 'meeting_room', 'mirror_face', 'kids_class', 'sport_field', 'market_walk', 'photo_selfie', 'cockpit'])
    assert.ok(count(bg) >= 1, bg);
});
test('no duplicate lines, and no opening of 4 words used more than 3 times', () => {
  for (const k of ['ar', 'en'] as const) {
    const lines = CUSTOMERS.map((c) => c.says[k].toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim());
    assert.equal(new Set(lines).size, lines.length, k);
    const openings = new Map<string, number>();
    for (const l of lines) { const o = l.split(' ').slice(0, 4).join(' '); openings.set(o, (openings.get(o) ?? 0) + 1); }
    for (const [o, n] of openings) assert.ok(n <= 3, `${n}x ${o}`);
  }
});
test('the clue that makes the answer unique is in the line', () => {
  const all = (answer: string, ar: RegExp, en: RegExp) => {
    for (const c of CUSTOMERS.filter((x) => x.answer === answer)) { assert.match(c.says.ar, ar, c.id); assert.match(c.says.en, en, c.id); }
  };
  all('viva', /واضح|تمام|عادي|زين/, /clear|fine|don't/);
  all('plus-sport', /قراءة/, /reader|reading/);
  all('plus-drive', /قراءة|للخريطة/, /readers|two pairs/);
  for (const c of CUSTOMERS.filter((x) => x.answer === 'comfort' && !x.close.includes('office'))) assert.match(c.says.ar, /قراءة/, c.id);
  for (const c of CUSTOMERS.filter((x) => x.answer === 'uvprotect' && !x.close.includes('transitions'))) assert.match(c.says.ar, /ما أبغاها تغمق|ما تغمق/, c.id);
});
