import { isDefaultVariant, reserveMessage, reserveUrl } from './message';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } };

const base = { title: 'Ray-Ban RB3025', url: 'https://barakatoptical.com.sa/products/rb3025', branch: 'فرع الرياض' };
const ar = reserveMessage({ ...base, lang: 'ar', variant: 'Gold / 58' });
ok(ar.includes('أبغى أحجزها وأجرّبها') && ar.includes('فرع الرياض') && ar.includes('Ray-Ban RB3025 (Gold / 58)') && ar.includes(base.url), 'arabic message');
const en = reserveMessage({ ...base, branch: 'Riyadh', lang: 'en', variant: 'Default Title' });
ok(en.includes('Riyadh') && !en.includes('Default Title') && en.includes(base.url), 'english, default variant dropped');
ok(isDefaultVariant(null) && isDefaultVariant('Default Title') && !isDefaultVariant('Black'), 'default variant');
const u = reserveUrl('9668001248882', { ...base, lang: 'ar' });
ok(u.startsWith('https://wa.me/9668001248882?text=') && decodeURIComponent(u.split('text=')[1]).includes(base.title), 'wa.me url');

if (fail) process.exit(1);
console.log('reserve message tests passed');
