// Texts of the PD step and the size label, the same as on the website (theme assets/bo-tryon-photo.js).
export const PD_TEXT = {
  ar: {
    title: 'جرّبها على وجهك', notice: 'سنفتح الكاميرا. صورتك تبقى على جهازك ولا تُحفظ.', off: 'تلبس نظارة؟ انزعها قبل أن تبدأ.',
    pd: 'المسافة بين الحدقتين (PD)', opt: 'اختياري', why: 'لتظهر النظارة بمقاسها على وجهك.', how: 'كيف أعرف قياسي؟',
    help: 'تجده في وصفة النظر بجانب الرمز PD، وغالباً يكون بين 54 و74. إذا كان مكتوباً برقمين، رقم لكل عين، فاجمعهما. لا تعرفه؟ نقيسه لك مجاناً في أي فرع من فروعنا.',
    bad: 'اكتب رقماً بين 44 و80', go: 'ابدأ التجربة', skip: 'ابدأ بمقاس تقريبي', done: 'تم', eg: 'مثال: 62', mm: 'ملم',
    add: 'أضف PD لمقاس أدق', edit: 'تعديل', kept: 'يُحفظ على جوالك فقط.', use: (n: number) => `استخدم PD من وصفتك: ${n} ملم`,
    approx: 'مقاس تقريبي', frame: 'الإطار', good: 'مناسب لوجهك', wide: 'قد يكون واسعاً', narrow: 'قد يكون ضيقاً',
  },
  en: {
    title: 'Try them on', notice: 'We’ll open your camera. The picture stays on your phone and isn’t saved.', off: 'Wearing glasses? Take them off first.',
    pd: 'Pupillary distance (PD)', opt: 'Optional', why: 'Shows the glasses at their real size on your face.', how: 'How to find your PD',
    help: 'It’s on your eye prescription next to “PD”, usually between 54 and 74. If there are two numbers, one for each eye, add them together. Don’t know it? It’s measured free at any of our branches.',
    bad: 'Enter a number between 44 and 80', go: 'Start', skip: 'Start with approximate size', done: 'Done', eg: 'e.g. 62', mm: 'mm',
    add: 'Add your PD for a closer size', edit: 'Edit', kept: 'Kept on your phone only.', use: (n: number) => `Use the PD from your prescription: ${n} mm`,
    approx: 'Approximate size', frame: 'Frame', good: 'Good fit', wide: 'May be wide', narrow: 'May be narrow',
  },
};
