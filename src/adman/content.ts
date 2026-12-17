// «البركات أضمن» campaign screen copy. Owner rules: never show membership prices (subject to change), "ليست تأمينا" disclaimer,
// offer line "up to 75%", no starting price, never name insurers. Pure data so it is unit-testable.
export const ADMAN_OFFER = { ar: 'خصومات تصل إلى 75%', en: 'Discounts up to 75%' } as const;
export const ADMAN_TITLE = { ar: 'البركات أضمن', en: 'Barakat Adman' } as const;
export const ADMAN_LINE = { ar: 'ما عندك تأمين؟ البركات أضمن', en: 'No insurance? Barakat has you covered' } as const;
export const ADMAN_DISCLAIMER = { ar: 'ليست تأمينا', en: 'Not insurance' } as const;
export const ADMAN_MEMBERSHIP = { ar: 'تفاصيل العضوية قريبا', en: 'Membership details coming soon' } as const;

export const ADMAN_POINTS: { icon: 'pricetag-outline' | 'glasses-outline' | 'ribbon-outline' | 'eye-outline'; ar: [string, string]; en: [string, string] }[] = [
  { icon: 'pricetag-outline', ar: ['خصم دائم لعملاء الكاش', 'لكل من لا يستخدم التأمين: خصومات تصل إلى 75% على الإطارات والعدسات.'], en: ['A standing discount for cash customers', 'For everyone not using insurance: discounts up to 75% on frames and lenses.'] },
  { icon: 'glasses-outline', ar: ['نظارة كاملة بسعر واضح', 'إطار من علاماتنا مع عدسات أساسية مشمولة، بلا مفاجآت عند الدفع.'], en: ['Complete glasses, clear price', 'A frame from our own brands with basic lenses included, no surprises at checkout.'] },
  { icon: 'eye-outline', ar: ['فحص نظر مجاني', 'افحص نظرك في أقرب فرع قبل أن تختار.'], en: ['Free eye test', 'Have your eyes tested at your nearest branch before you choose.'] },
  { icon: 'ribbon-outline', ar: ['عضويات البركات', ADMAN_MEMBERSHIP.ar], en: ['Barakat memberships', ADMAN_MEMBERSHIP.en] },
];

/** Screen is off by default (launch date not set). Turn on with EXPO_PUBLIC_ADMAN=1. */
export const admanEnabled = (flag?: string): boolean => flag === '1';
