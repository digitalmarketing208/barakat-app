// Strings for the shared kit. Arabic is written fresh in everyday Saudi Arabic, not translated.
import { useCallback } from 'react';
import { useI18n } from '../i18n';

const dict = {
  ar: {
    payLater: 'قسّمها على 4 دفعات بدون فوائد: {amt} {cur} لكل دفعة',
    payLaterTitle: 'قسّمها على 4 دفعات',
    payLaterBody: 'تُقسَّم قيمة الطلب على 4 دفعات متساوية. الموافقة تتم عند إتمام الدفع وليست مضمونة مسبقاً.',
    payLaterVia: 'عبر {p}',
    delivery: 'توصيل {d}',
    deliveryNoDate: 'توصيل خلال 48 ساعة',
    freeOver: 'توصيل مجاني فوق {n} {cur}',
    returns: 'استرجاع خلال {n} أيام عمل',
    warranty: 'ضمان {n} شهر',
    secure: 'دفع آمن ومشفّر',
    payMarks: 'طرق الدفع',
    close: 'إغلاق',
    ok: 'تمام',
  },
  en: {
    payLater: 'Split in 4 interest-free payments: {amt} {cur} each',
    payLaterTitle: 'Split in 4 payments',
    payLaterBody: 'The order is split into 4 equal payments. Approval happens at checkout and is not guaranteed in advance.',
    payLaterVia: 'via {p}',
    delivery: 'Delivery {d}',
    deliveryNoDate: 'Delivery within 48 hours',
    freeOver: 'Free delivery over {n} {cur}',
    returns: 'Returns within {n} working days',
    warranty: '{n}-month warranty',
    secure: 'Secure, encrypted payment',
    payMarks: 'Payment methods',
    close: 'Close',
    ok: 'Got it',
  },
} as const;

export type KKey = keyof typeof dict.en;

/** `const k = useK(); k('returns', { n: 7 })` */
export function useK() {
  const { lang } = useI18n();
  return useCallback((key: KKey, vars?: Record<string, string | number>): string => {
    let s: string = dict[lang][key] ?? dict.en[key];
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.replace(`{${a}}`, String(b));
    return s;
  }, [lang]);
}
