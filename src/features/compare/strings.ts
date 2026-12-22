import { useCallback } from 'react';
import { useI18n } from '../../i18n';

const S = {
  compare: ['قارن', 'Compare'],
  compareN: ['قارن ({n})', 'Compare ({n})'],
  add: ['أضفها للمقارنة', 'Add to compare'],
  added: ['في المقارنة', 'In compare'],
  full: ['تقدر تقارن 3 إطارات بالكثير', 'You can compare up to 3 frames'],
  pickTwo: ['اختر إطارين أو ثلاثة للمقارنة', 'Pick two or three frames to compare'],
  title: ['مقارنة الإطارات', 'Compare frames'],
  clear: ['مسح', 'Clear'],
  close: ['إغلاق', 'Close'],
  price: ['السعر', 'Price'],
  lens: ['عرض العدسة', 'Lens width'],
  bridge: ['الجسر', 'Bridge'],
  temple: ['الذراع', 'Temple'],
  fit: ['مناسبتها لك', 'Fit for you'],
  colors: ['الألوان', 'Colours'],
  fits: ['تناسب مقاسك', 'Fits'],
  narrower: ['أضيق', 'Narrower'],
  wider: ['أعرض', 'Wider'],
  addCart: ['أضف للسلة', 'Add to cart'],
  choose: ['اختر', 'Choose'],
  sold: ['غير متوفر', 'Sold out'],
  mm: ['ملم', 'mm'],
} as const;
export type CKey = keyof typeof S;
export function useCS() {
  const { lang } = useI18n();
  return useCallback((k: CKey, v?: Record<string, string | number>) => {
    let s: string = S[k][lang === 'ar' ? 0 : 1];
    if (v) for (const [a, b] of Object.entries(v)) s = s.split(`{${a}}`).join(String(b));
    return s;
  }, [lang]);
}
