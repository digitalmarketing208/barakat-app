import { useCallback } from 'react';
import { useI18n } from '../../i18n';

const S = {
  drop: ['نزل سعرها {n} {c}', 'Price dropped {n} {c}'],
  back: ['رجعت متوفرة', 'Back in stock'],
  notify: ['نبّهني إذا توفّرت', 'Notify me when available'],
  notifyHint: ['بننبّهك أول ما تفتح التطبيق وتكون متوفرة', 'We will alert you the next time you open the app and it is back'],
  notifyOn: ['تمام، بننبّهك إذا توفّرت', 'Done, we will alert you when it is back'],
  notifyOff: ['إلغاء التنبيه', 'Turn off the alert'],
  notifTitle: ['رجعت متوفرة', 'Back in stock'],
  notifBody: ['{t} متوفرة الحين في البركات للنظارات', '{t} is available again at Barakat Optical'],
  dropsTitle: ['نزل سعرها', 'Price drops'],
  dropsSub: ['منتجات في مفضلتك نزل سعرها', 'Saved items that got cheaper'],
} as const;

export type WKey = keyof typeof S;

export function useW() {
  const { lang } = useI18n();
  return useCallback((k: WKey, vars?: Record<string, string | number>) => {
    let s: string = S[k][lang === 'ar' ? 0 : 1];
    if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b));
    return s;
  }, [lang]);
}
export const wText = (lang: 'ar' | 'en', k: WKey, vars?: Record<string, string | number>) => {
  let s: string = S[k][lang === 'ar' ? 0 : 1];
  if (vars) for (const [a, b] of Object.entries(vars)) s = s.split(`{${a}}`).join(String(b));
  return s;
};
