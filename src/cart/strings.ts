// Strings for the cart hand-off, gap helper and retention cards (WP-E). `en` is typed from `ar`.
import { useCallback } from 'react';
import { useI18n } from '../i18n';

const ar = {
  total: 'الإجمالي',
  totalVat: 'شامل الضريبة',
  eta: 'التوصيل من 2 إلى 4 أيام عمل',
  secure: 'دفع آمن ومشفّر',
  policy: 'استرجاع خلال 7 أيام · ضمان 12 شهر',
  points: 'تكسب {n} نقطة مع هذا الطلب',
  promoToggle: 'عندك كود خصم؟',
  gapTitle: 'أضف بـ{n} ر.س ويصير التوصيل مجاني',
  gapLine: 'باقي لك {n} ر.س ويصير التوصيل مجاني',
  gapAdd: 'أضف',
  freeLeft: 'أضف {n} ر.س للحصول على توصيل مجاني',
  // Pending / offline reason shown under the checkout button
  checkoutWaiting: 'نكمل مزامنة سلتك أولاً',
  checkoutOffline: 'تحتاج اتصال بالإنترنت لإتمام الطلب',
  // Checkout return
  helpTitle: 'ما كمّلت الطلب؟',
  helpBody: 'سلتك محفوظة. إذا واجهتك مشكلة في الدفع أو عندك سؤال، نساعدك على واتساب.',
  helpWa: 'تواصل معنا على واتساب',
  helpWaMsg: 'مرحباً، بدأت طلب من التطبيق وما قدرت أكمله. أحتاج مساعدة',
  helpRetry: 'أكمل الطلب',
  helpDismiss: 'إخفاء',
  thanksTitle: 'تم استلام طلبك',
  thanksBody: 'شكراً لثقتك في نظارات البركات. بنرسل لك تحديثات الطلب، وتقدر تتابعه من هنا.',
  thanksTrack: 'تتبّع الطلب',
  thanksPoints: 'نقاطك بتنضاف لحسابك بعد تأكيد الطلب',
  thanksNotify: 'فعّل التنبيهات لتصلك أخبار طلبك',
  thanksNotifyOn: 'تم تفعيل التنبيهات',
  thanksDone: 'متابعة التسوق',
  // Prescription reminder
  rxTitle: 'باقي ترسل لنا وصفتك',
  rxBody: 'أرسل صورة الوصفة على واتساب وبنجهّز عدساتك.',
  rxSend: 'أرسل الوصفة على واتساب',
  rxMsg: 'مرحباً، أبغى أرسل وصفة النظر لطلبي من التطبيق',
  rxSent: 'أرسلتها',
  // Lens refill notification
  refillT: 'حان وقت عدساتك',
  refillB: 'عدساتك قاربت على الانتهاء. اطلبها مرة ثانية قبل ما تخلص',
} as const;

const en: { [K in keyof typeof ar]: string } = {
  total: 'Total',
  totalVat: 'incl. VAT',
  eta: 'Delivery in 2–4 working days',
  secure: 'Secure, encrypted payment',
  policy: '7-day returns · 12-month warranty',
  points: 'You earn {n} points with this order',
  promoToggle: 'Have a promo code?',
  gapTitle: 'Add SAR {n} to get free delivery',
  gapLine: 'SAR {n} to go for free delivery',
  gapAdd: 'Add',
  freeLeft: 'Add SAR {n} more for free delivery',
  checkoutWaiting: 'Finishing syncing your cart first',
  checkoutOffline: 'You need a connection to place the order',
  helpTitle: 'Did not finish your order?',
  helpBody: 'Your cart is saved. If payment gave you trouble or you have a question, we can help on WhatsApp.',
  helpWa: 'Chat with us on WhatsApp',
  helpWaMsg: 'Hello, I started an order in the app and could not finish it. I need help',
  helpRetry: 'Complete order',
  helpDismiss: 'Dismiss',
  thanksTitle: 'Your order is received',
  thanksBody: 'Thank you for choosing Barakat Optical. We will send you order updates, and you can follow it from here.',
  thanksTrack: 'Track order',
  thanksPoints: 'Your points are added once the order is confirmed',
  thanksNotify: 'Turn on notifications for order news',
  thanksNotifyOn: 'Notifications are on',
  thanksDone: 'Keep shopping',
  rxTitle: 'Your prescription is still needed',
  rxBody: 'Send a photo of it on WhatsApp and we will prepare your lenses.',
  rxSend: 'Send prescription on WhatsApp',
  rxMsg: 'Hello, I would like to send my prescription for my order from the app',
  rxSent: 'Already sent',
  refillT: 'Time for your lenses',
  refillB: 'Your lenses are nearly finished. Order again before they run out',
};

export const CS = { ar, en };
export type CSKey = keyof typeof ar;

export const fill = (s: string, v?: Record<string, string | number>) => (v ? s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? '')) : s);

export function useCS() {
  const { lang } = useI18n();
  return useCallback((k: CSKey, v?: Record<string, string | number>) => fill(CS[lang][k], v), [lang]);
}
