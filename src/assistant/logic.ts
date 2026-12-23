// Barakat assistant (in-app, 2.5.0): pure rules, tested in logic.test.ts.
// There is no deployed HTTP endpoint for the WhatsApp bot (the Apps Script bot only takes Gupshup callbacks and the new
// gateway is not deployed and needs a secret key), so the in-app assistant answers from fixed copy and live Storefront
// data, and hands everything else to WhatsApp 800 124 8882, where the bot and the team reply.
// "No promises" (owner, 22 Dec): never a price, a stock promise, a reply time, a delivery date, a reservation or compensation.
import { SUPPORT_HOURS } from '../config';

export type Intent = 'handover' | 'booking' | 'insurance' | 'track' | 'branches' | 'lens' | 'photo' | 'search';

const RX: [Intent, RegExp][] = [
  ['handover', /موظف|انسان|إنسان|بشري|أكلم|اكلم|خدمة العملاء|agent|human|person|staff|representative/i],
  ['insurance', /تأمين|تامين|insurance/i],
  ['booking', /فحص|موعد|حجز فحص|eye ?test|appointment|exam/i],
  ['track', /طلبي|تتبع|تتبّع|وين طلب|order|track|delivery status|شحنتي/i],
  ['branches', /فرع|فروع|توفر|متوفر|branch|stock|available/i],
  ['lens', /عدس|lens/i],
  ['photo', /صورة|صوره|photo|picture|camera/i],
];
/** First matching intent; anything else is a product search. */
export function intentOf(text: string): Intent {
  const t = text.trim();
  for (const [k, r] of RX) if (r.test(t)) return k;
  return 'search';
}

/** Search words for the Storefront query (quotes and operators stripped, at most 6 words). */
export function searchQuery(text: string): string {
  const stop = /^(ابغى|أبغى|ابي|أبي|ابحث|عن|نظارة|نظارات|لو|سمحت|عندكم|هل|في|i|want|need|a|the|please|looking|for|glasses)$/i;
  const words = text.replace(/["'\\():*]/g, ' ').split(/\s+/).filter((w) => w && !stop.test(w)).slice(0, 6);
  return words.join(' ');
}

/** Riyadh time parts (UTC+3, no DST). */
export function riyadh(now: number) {
  const d = new Date(now + 3 * 3600 * 1000);
  return { day: d.getUTCDay(), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
}
/** Customer service is open Sat–Thu 9am–6pm Riyadh time. */
export function teamOpen(now = Date.now()): boolean {
  const { day, hour } = riyadh(now);
  return SUPPORT_HOURS.days.includes(day) && hour >= SUPPORT_HOURS.open && hour < SUPPORT_HOURS.close;
}
export const hoursText = (lang: 'ar' | 'en') => (lang === 'ar' ? 'السبت إلى الخميس، 9 ص – 6 م' : 'Saturday to Thursday, 9 am – 6 pm');

type Two = { ar: string; en: string };
/** Every fixed line the assistant can say (so the no-promise test can read them all). */
export const COPY = {
  welcome: { ar: 'أهلاً بك في نظارات البركات. أنا مساعد البركات، مساعد آلي أجيبك في أي وقت', en: 'Welcome to Barakat Optical. I am the Barakat assistant, an automated helper that answers any time' },
  ask: { ar: 'بماذا أساعدك؟', en: 'How can I help?' },
  hint: { ar: 'عندك صورة نظارة؟ أرسلها من زر الكاميرا. ولمحادثة موظف اكتب «موظف»', en: 'Have a photo of a frame? Send it with the camera button. To talk to a person, type "agent"' },
  footer: { ar: 'مساعد آلي وقد يخطئ. السعر والتوفر النهائيان على صفحة المنتج وفي الفرع', en: 'Automated assistant, it can make mistakes. Final price and availability are on the product page and in the branch' },
  found: { ar: 'هذه أقرب نظارة في متجرنا لوصفك. السعر الحالي والمقاسات في صفحة المنتج', en: 'This is the closest frame in our store to what you described. The current price and sizes are on the product page' },
  notFound: { ar: 'ما وجدت نظارة واضحة بهذا الوصف. جرّب كلمات أخرى، أو أحوّلك لفريق خدمة العملاء على واتساب', en: 'I could not find a clear match. Try other words, or I can pass you to our team on WhatsApp' },
  priceOnPage: { ar: 'السعر والتفاصيل في صفحة المنتج', en: 'Price and details on the product page' },
  onlineOk: { ar: 'متوفرة للطلب أونلاين', en: 'Available to order online' },
  checkedAt: { ar: 'تم التحقق من المتجر الآن · {t}', en: 'Checked in the store just now · {t}' },
  stockIntro: { ar: 'حسب آخر تحديث للمخزون ({d}) هي مسجّلة في {n} فرعاً. هذه فروع منها:', en: 'At the last stock update ({d}) it is listed at {n} branches. Some of them:' },
  stockNo: { ar: 'لا تتوفر عندي بيانات حديثة لمخزون الفروع لهذا المنتج. الفرع يؤكد لك التوفر عبر واتساب', en: 'I have no recent branch stock data for this item. The branch confirms availability on WhatsApp' },
  stockWarn: { ar: 'لا أستطيع تأكيد التوفر الآن، فالمخزون يتغير خلال اليوم. التأكيد يكون من الفرع نفسه', en: 'I cannot confirm availability right now; stock changes during the day. The branch itself confirms' },
  pickProduct: { ar: 'اكتب اسم النظارة أو الماركة التي تسأل عنها، وأعرض لك الفروع المسجّلة فيها', en: 'Type the frame or brand you are asking about and I will show the branches it is listed at' },
  handover: { ar: 'أكيد. أحوّلك لفريق خدمة العملاء على واتساب، ومعك ملخص المحادثة حتى لا تعيد الشرح', en: 'Sure. I will pass you to our customer service team on WhatsApp with a summary, so you do not have to repeat yourself' },
  teamHours: { ar: 'ساعات الفريق: {h}. لا أستطيع تحديد وقت الرد، والموظف هو من يؤكد أي سعر أو حجز', en: 'Team hours: {h}. I cannot tell when they will reply; a team member confirms any price or reservation' },
  offhours: { ar: 'فريق خدمة العملاء خارج الدوام الآن. ساعاته: {h}', en: 'Our customer service team is off right now. Hours: {h}' },
  offCan: { ar: 'أنا مساعد آلي، وأستطيع الآن أن:\n• أعرض حالة طلبك برقم الجوال أو رقم الطلب\n• أسجّل طلبك ليصل للفريق مع بداية الدوام\n• أعرض الفروع القريبة وأرقامها', en: 'I am an automated assistant. Right now I can:\n• show your order status by mobile or order number\n• log your request so it reaches the team when they start\n• show nearby branches and their numbers' },
  offNo: { ar: 'لا أستطيع أن أعدك بموعد توصيل أو تعويض. هذا يحدده الفريق', en: 'I cannot promise a delivery date or compensation. The team decides that' },
  lens: { ar: 'نصيحة العدسات تحتاج تفاصيل وصفتك واستخدامك. أفتح لك دليل العدسات، أو أكمل معك على واتساب', en: 'Lens advice depends on your prescription and how you use your glasses. I can open the lens guide, or continue on WhatsApp' },
  photo: { ar: 'أرسل صورة النظارة على واتساب، ومساعد البركات هناك يقرأ الصورة ويقترح لك الأقرب', en: 'Send the frame photo on WhatsApp; the Barakat assistant there reads photos and suggests the closest frames' },
  openScreen: { ar: 'أفتح لك الصفحة الآن', en: 'Opening it for you' },
} satisfies Record<string, Two>;
export type CopyKey = keyof typeof COPY;
export const say = (k: CopyKey, lang: 'ar' | 'en', vars: Record<string, string | number> = {}) =>
  COPY[k][lang].replace(/\{(\w+)\}/g, (_m, v) => String(vars[v] ?? ''));

/** Phrases the assistant must never produce (prices, stock promises, reply times, delivery dates, reservations, compensation). */
export const FORBIDDEN = [
  /\d+(\.\d+)?\s*(ر\.?\s?س|ريال|SAR|SR)(?![A-Za-z])/i, /SAR\s*\d/i, /(خلال|within)\s*\d+\s*(دقيق|ساع|minute|hour)/i,
  /(يصلك|arrives?|deliver(ed)? (by|on|tomorrow|today))/i, /(تم|confirmed?)\s*(الحجز|reserv)/i, /(مضمون|guaranteed|نضمن)/i, /(تعويض لك|we will compensate)/i,
  /(متوفر(ة)? أكيد|definitely (in stock|available))/i,
];
export const isSafe = (text: string) => !FORBIDDEN.some((r) => r.test(text));

/** WhatsApp handover text: topic and what was last shown. Never photos or payment details. */
export function handoverText(i: { lang: 'ar' | 'en'; topic: string; lastShown?: string; history: string[] }): string {
  const ar = i.lang === 'ar';
  return [
    ar ? 'تحويل من مساعد البركات في التطبيق' : 'Handover from the Barakat assistant in the app',
    `${ar ? 'الموضوع' : 'Topic'}: ${i.topic}`,
    i.lastShown ? `${ar ? 'آخر ما عُرض' : 'Last shown'}: ${i.lastShown}` : '',
    i.history.length ? `${ar ? 'رسائلي' : 'My messages'}: ${i.history.slice(-3).join(' / ')}` : '',
  ].filter(Boolean).join('\n').slice(0, 900);
}

/** Prefilled WhatsApp texts for the quick replies that have no in-app screen. */
export const WA_TEXT: Record<'lens' | 'photo' | 'log' | 'stock', Two> = {
  lens: { ar: 'أبغى نصيحة في العدسات', en: 'I would like advice on lenses' },
  photo: { ar: 'عندي صورة نظارة وأبغى الأقرب لها', en: 'I have a photo of a frame and would like the closest match' },
  log: { ar: 'أبغى أسجّل طلبي ليصل للفريق مع بداية الدوام', en: 'Please log my request for the team when they start' },
  stock: { ar: 'أبغى أتأكد من توفر منتج في فرع', en: 'I would like to check if an item is available in a branch' },
};
