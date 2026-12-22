import { productKind, typeLabel } from './catalog';

let fail = 0;
const ok = (c: boolean, m: string) => { if (!c) { fail++; console.error('FAIL', m); } };

const t = (productType: string, tags: string[] = []) => productKind({ productType, tags });
for (const ty of ['Eyeglasses', 'Glasses', 'نظارة', 'نظارات', 'النظارات', 'نظارات طبية', 'Spectacles', 'Nadharat', 'Nerd glasses']) ok(t(ty) === 'eyeglasses', `frame ${ty}`);
ok(t('Sunglasses') === 'sun' && t('نظارات شمسية') === 'sun', 'sun');
ok(t('نظارات', ['Mens Sunglasses']) === 'sun' && t('N/A', ['Mens Eyeglasses']) === 'eyeglasses', 'tags decide garbled types');
ok(t('العدسات اللاصقة') === 'contact' && t('Contact Lens') === 'contact' && t('Colored Contact Lenses') === 'colored' && t('عدسات لاصقة ملونة') === 'colored', 'contact');
ok(t('ADD LENS OPTIONS') === 'other' && t('Accessories') === 'accessory' && t('إكسسوارات') === 'accessory' && t('Membership') === 'other', 'others');
ok(typeLabel('نظارات', 'en') === 'Eyeglasses' && typeLabel('Nadharat', 'en', ['Women Sunglasses']) === 'Sunglasses', 'en labels');
ok(!/[؀-ۿ]/.test(typeLabel('شيء غريب', 'en')) && typeLabel('Unknown', 'ar') === 'Unknown', 'no raw Arabic on English pages');
if (fail) process.exit(1);
console.log('catalog.kind ok');
