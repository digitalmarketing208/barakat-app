import { useCallback } from 'react';
import { useI18n } from '../../i18n';

const S = {
  ar: {
    row: 'احجزها وجرّبها في الفرع', rowSub: 'نحجزها لك وتجرّبها قبل الشراء',
    title: 'اختر الفرع', send: 'أرسل الحجز عبر واتساب', pickFirst: 'اختر فرع أول',
    inStock: 'متوفرة', away: '{n} كم', hotline: 'الخط الساخن', or: 'أو اتصل على',
    sub: 'نفتح لك واتساب برسالة جاهزة، وفريقنا يأكد لك الحجز',
  },
  en: {
    row: 'Reserve and try it at a branch', rowSub: 'We hold it for you to try before you buy',
    title: 'Choose a branch', send: 'Send reservation on WhatsApp', pickFirst: 'Choose a branch first',
    inStock: 'In stock', away: '{n} km', hotline: 'Hotline', or: 'Or call',
    sub: 'WhatsApp opens with a ready message and our team confirms the reservation',
  },
} as const;

export type ReserveKey = keyof typeof S.en;
export function useReserveS() {
  const { lang } = useI18n();
  return useCallback((k: ReserveKey, vars?: Record<string, string | number>) => {
    let s: string = S[lang][k] ?? S.en[k];
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, String(b));
    return s;
  }, [lang]);
}
