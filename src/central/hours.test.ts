// Run: npx tsx src/central/hours.test.ts
import { hoursLabel, ksaDate, ksaNow, openState, parseShifts, slotsFor } from './hours';
import raw from '../data/branches.json';
import { parseBranches } from '../branches';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };
// Saudi local time -> Date. 2026-11-19 is a Thursday, 2026-11-20 a Friday, 2026-11-21 a Saturday.
const at = (s: string) => new Date(`${s}+03:00`);

ok(JSON.stringify(parseShifts('10:00-23:30')) === '[[600,1410]]', 'single shift');
ok(JSON.stringify(parseShifts('16:00-22:00,09:30-12:00')) === '[[570,720],[960,1320]]', 'split shift sorted');
ok(JSON.stringify(parseShifts('21:00-00:00')) === '[[1260,1440]]', 'midnight close');
ok(JSON.stringify(parseShifts('21:00-01:00')) === '[[1260,1500]]', 'past midnight');
ok(parseShifts('').length === 0 && parseShifts('closed').length === 0 && parseShifts('25:00-26:00').length === 0, 'closed / junk');

ok(ksaNow(new Date('2026-11-19T21:30:00Z')).day === 5, 'UTC Thu 21:30 is Friday 00:30 in Riyadh');
ok(ksaNow(new Date('2026-11-19T21:30:00Z')).minutes === 30, 'minutes in Riyadh');

const shop = { hours: '10:00-23:30', fri: '16:00-23:00' };
ok(openState(shop, at('2026-11-19T09:59:00')).open === false, 'before opening');
ok(openState(shop, at('2026-11-19T09:59:00')).opensAt === '10:00' && openState(shop, at('2026-11-19T09:59:00')).opensInDays === 0, 'opens later today');
ok(openState(shop, at('2026-11-19T10:00:00')).open, 'opening minute is open');
ok(openState(shop, at('2026-11-19T22:45:00')).closingSoon, 'closing soon within the hour');
ok(!openState(shop, at('2026-11-19T22:00:00')).closingSoon, 'not closing soon 90 min before');
ok(!openState(shop, at('2026-11-19T23:30:00')).open, 'closing minute is closed');
const thuNight = openState(shop, at('2026-11-19T23:45:00'));
ok(thuNight.opensAt === '16:00' && thuNight.opensInDays === 1, 'Thursday night -> opens Friday 4 PM');
ok(!openState(shop, at('2026-11-20T11:00:00')).open, 'Friday morning closed');
ok(openState(shop, at('2026-11-20T16:30:00')).open, 'Friday afternoon open');
ok(openState(shop, at('2026-11-20T23:10:00')).opensAt === '10:00', 'Friday night -> Saturday 10 AM');

const split = { hours: '09:30-12:00,16:00-22:00', fri: '' };
ok(openState(split, at('2026-11-19T11:00:00')).open, 'split: morning shift open');
const brk = openState(split, at('2026-11-19T13:00:00'));
ok(!brk.open && brk.onBreak && brk.opensAt === '16:00' && brk.opensInDays === 0, 'split: afternoon break');
ok(openState(split, at('2026-11-19T21:30:00')).closingSoon, 'split: evening closing soon');
const fri = openState(split, at('2026-11-20T12:00:00'));
ok(!fri.open && fri.opensAt === '09:30' && fri.opensInDays === 1, 'closed Friday -> Saturday 9:30');
const thu = openState(split, at('2026-11-19T22:30:00'));
ok(thu.opensInDays === 2 && thu.opensAt === '09:30', 'Thursday night, Friday closed -> opens in 2 days');

const late = { hours: '13:00-15:00,21:00-01:00', fri: '' };
ok(openState(late, at('2026-11-19T00:30:00')).open, 'Wednesday shift past midnight still open early Thursday');
ok(openState(late, at('2026-11-20T00:30:00')).open, 'Thursday shift spills into closed Friday');
ok(!openState(late, at('2026-11-20T01:30:00')).open, 'closed after the spill');
ok(!openState({ hours: '', fri: '' }, at('2026-11-19T12:00:00')).open && openState({ hours: '', fri: '' }).opensAt === null, 'never open');

ok(JSON.stringify(slotsFor(split, 4)) === JSON.stringify(['09:30', '10:30', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00']), 'split-shift slots');
ok(slotsFor(shop, 4, { afterMin: 20 * 60 }).join() === '21:00,22:00', 'only later slots today');
ok(slotsFor(split, 5).length === 0, 'no Friday slots when closed');
ok(hoursLabel('09:30-12:00,16:00-22:00', false, 'Closed') === '9:30 AM - 12:00 PM, 4:00 PM - 10:00 PM', 'label en');
ok(hoursLabel('', true, 'مغلق') === 'مغلق', 'label closed');
const d = ksaDate(new Date('2026-11-19T22:00:00Z'));
ok(d.iso === '2026-11-20' && d.dow === 5, 'Saudi date after 9 PM UTC is next day');

const list = parseBranches(raw, 1) ?? [];
ok(list.length === raw.length, 'every bundled branch is valid');
ok(list.filter((b) => b.type === 'optical').length >= 34 && list.filter((b) => b.type === 'hearing').length === 8, 'optical + 8 hearing');
ok(list.every((b) => parseShifts(b.hours).length > 0), 'every branch has Sat-Thu hours');
ok(new Set(list.map((b) => b.code)).size === list.length, 'unique codes');
ok(parseBranches([{ code: 'X', name: 'x', lat: 'bad' }]) === null, 'invalid remote list rejected');

if (fail) { console.error(`${fail} failed`); process.exit(1); }
console.log('all hours tests passed');
