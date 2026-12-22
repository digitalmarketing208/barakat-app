import { useCallback } from 'react';
import { useI18n } from '../../i18n';

const S = {
  ar: {
    pickPower: 'اختر القوة لكل عين', change: 'تغيير', sheetTitle: 'قوة العدسات',
    right: 'العين اليمنى', left: 'العين اليسرى', both: 'العينين', same: 'نفس المقاس للعينين',
    boxes: 'عدد العلب', plus: 'زيادة', minus: 'نقصان', summary: 'يمين {r} · يسار {l}', summaryOne: '{e} {p}',
    r: 'يمين', l: 'يسار', soldPower: 'خلصت الكمية', add: 'أضف للسلة', pickFirst: 'اختر القوة لكل عين أولاً', pickRightFirst: 'اختر قوة العين اليمنى', pickLeftFirst: 'اختر قوة العين اليسرى', added: 'تمت الإضافة',
    myLenses: 'عدساتي', reorder: 'اطلب عدساتك مرة ثانية', addCard: 'أضفها للسلة', soldCard: 'خلصت الكمية لهذا المقاس', view: 'عرض المنتج',
    noPower: 'القوة', none: '—',
  },
  en: {
    pickPower: 'Choose the power for each eye', change: 'Change', sheetTitle: 'Lens power',
    right: 'Right eye', left: 'Left eye', both: 'Both eyes', same: 'Same power for both eyes',
    boxes: 'Boxes', plus: 'Increase', minus: 'Decrease', summary: 'Right {r} · Left {l}', summaryOne: '{e} {p}',
    r: 'Right', l: 'Left', soldPower: 'Out of stock', add: 'Add to cart', pickFirst: 'Choose the power for each eye first', pickRightFirst: 'Choose the right eye power', pickLeftFirst: 'Choose the left eye power', added: 'Added',
    myLenses: 'My lenses', reorder: 'Order your lenses again', addCard: 'Add to cart', soldCard: 'This power is out of stock', view: 'View product',
    noPower: 'Power', none: '-',
  },
} as const;

export type CLKey = keyof typeof S.en;
export function useCLS() {
  const { lang } = useI18n();
  return useCallback((k: CLKey, vars?: Record<string, string | number>) => {
    let s: string = S[lang][k] ?? S.en[k];
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, String(b));
    return s;
  }, [lang]);
}
