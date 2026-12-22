import { useCallback } from 'react';
import { useI18n } from '../../i18n';

const S = {
  ar: {
    prompt: 'اعرف مقاسك في 10 ثواني', promptSub: 'نقول لك إذا الإطار يناسب وجهك',
    fits: 'تناسب مقاسك', narrower: 'أضيق من مقاسك بشوي', wider: 'أعرض من مقاسك بشوي',
    note: 'تقدير استرشادي', guide: 'دليل المقاسات', change: 'غيّر مقاسي',
    sheetTitle: 'مقاسك', byNumbers: 'من نظارتك الحالية',
    numbersHint: 'الأرقام الثلاثة مطبوعة داخل ذراع نظارتك مثل 52 □ 18 – 140',
    lens: 'عرض العدسة', bridge: 'الجسر', temple: 'طول الذراع', mm: 'ملم',
    byFace: 'أو اختر حسب وجهك',
    narrow: 'صغير', narrowD: 'وجهك صغير وأغلب النظارات تبان لك كبيرة',
    medium: 'متوسط', mediumD: 'أغلب الإطارات تناسبك',
    wide: 'عريض', wideD: 'الأذرع تضغط على الصدغين وأغلب النظارات تبان لك صغيرة',
    mySize: 'مقاسك', noData: 'مقاسات هذا الإطار غير متوفرة',
    save: 'احفظ مقاسي', saved: 'تم حفظ مقاسك على جهازك فقط', pick: 'اختر مقاسك أو اكتب عرض العدسة',
  },
  en: {
    prompt: 'Find your size in 10 seconds', promptSub: 'We tell you if a frame suits your face',
    fits: 'Fits your size', narrower: 'A little narrower than your size', wider: 'A little wider than your size',
    note: 'A guide, not a guarantee', guide: 'Size guide', change: 'Change my size',
    sheetTitle: 'Your size', byNumbers: 'From your current glasses',
    numbersHint: 'The three numbers are printed inside the temple, for example 52 □ 18 – 140',
    lens: 'Lens width', bridge: 'Bridge', temple: 'Temple length', mm: 'mm',
    byFace: 'Or choose by your face',
    narrow: 'Narrow', narrowD: 'Your face is small and most glasses look big on you',
    medium: 'Medium', mediumD: 'Most frames suit you',
    wide: 'Wide', wideD: 'Temples press on your sides and most glasses look small on you',
    mySize: 'Your size', noData: 'Size info not available for this frame',
    save: 'Save my size', saved: 'Your size is saved on this phone only', pick: 'Pick a size or type your lens width',
  },
} as const;

export type FitKey = keyof typeof S.en;
export function useFitS() {
  const { lang } = useI18n();
  return useCallback((k: FitKey) => S[lang][k] ?? S.en[k], [lang]);
}
