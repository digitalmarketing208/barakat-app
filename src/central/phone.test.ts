// Run: npx tsx src/central/phone.test.ts
import { displayMobile, normalizeOrderNo, normalizeSaMobile, toLatinDigits, validName } from './phone';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } else console.log('ok  ', m); };

ok(toLatinDigits('٠٥٥١٢٣') === '055123', 'arabic-indic digits');
ok(toLatinDigits('۰۵۵') === '055', 'persian digits');
for (const v of ['0551234567', '551234567', '966551234567', '+966551234567', '00966551234567', '055 123 4567', '+966 (55) 123-4567', '٠٥٥١٢٣٤٥٦٧', '+٩٦٦٥٥١٢٣٤٥٦٧', '‎0551234567']) {
  ok(normalizeSaMobile(v) === '966551234567', `valid ${JSON.stringify(v)}`);
}
for (const v of ['', '0112345678', '05512345', '05512345678', '9665512345', 'abc', '0551234567x', '+1 555 123 4567', '8001248882']) {
  ok(normalizeSaMobile(v) === null, `invalid ${JSON.stringify(v)}`);
}
ok(displayMobile('966551234567') === '055 123 4567', 'display');
ok(normalizeOrderNo(' #BO-١٠٢٣ ') === 'BO-1023', 'order no');
ok(validName('Ali') && validName('علي') && !validName('a') && !validName('12345'), 'names');

if (fail) { console.error(`${fail} failed`); process.exit(1); }
console.log('all phone tests passed');
