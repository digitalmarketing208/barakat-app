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
test('at least 45 customers, every level well stocked, every lens an answer twice or more', () => {
  assert.ok(CUSTOMERS.length >= 45);
  for (const n of [1, 2, 3]) assert.ok(CUSTOMERS.filter((c) => c.level === n).length >= 12, `level ${n}`);
  for (const l of LENSES) assert.ok(CUSTOMERS.filter((c) => c.answer === l.id).length >= 2, l.id);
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
    assert.match(c.says.ar, /ما احتجت نظارة قراءة|القريب عندي واضح/, c.id);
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
