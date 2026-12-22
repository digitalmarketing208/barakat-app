// Bundled legal texts (Arabic + English, same structure). Written in the first person ("we" = Barakat Optical, KSA).
// Bump LEGAL_VERSION whenever any text changes materially: the consent screen then asks again.
// NOTE: owner / legal counsel must review these texts before store submission.
export type LegalDocId = 'privacy' | 'terms' | 'spin-terms' | 'rewards-terms';
export type LegalSection = { h: string; p: string[] };
export type LegalText = { title: string; updated: string; intro: string; sections: LegalSection[] };

export const LEGAL_VERSION = '2026-11-19';
export const LEGAL_HOTLINE = '800 124 8882';
export const LEGAL_HOTLINE_LINK = 'https://wa.me/9668001248882';

export const LEGAL_DOCS: Record<LegalDocId, { ar: LegalText; en: LegalText }> = {
  privacy: {
    ar: {
      title: 'سياسة الخصوصية',
      updated: 'آخر تحديث: 19 نوفمبر 2026',
      intro: 'نحن البركات للنظارات في المملكة العربية السعودية. نحترم خصوصيتك ونعالج بياناتك الشخصية وفق نظام حماية البيانات الشخصية (PDPL). توضح هذه السياسة ما نجمعه ولماذا وكيف نحميه وما هي حقوقك.',
      sections: [
        { h: 'البيانات التي نجمعها', p: [
          'بيانات الحساب والطلبات: الاسم ورقم الجوال والبريد الإلكتروني والعناوين وتفاصيل الطلبات، وتُدار عبر متجرنا على Shopify.',
          'برنامج مكافآت البركات: رقم الجوال والاسم وشهر الميلاد (اختياري) وسجل النقاط والمشتريات المرتبطة بالبرنامج.',
          'وصفتك الطبية وبيانات صحة العين التي تحفظها في التطبيق: تُحفظ بأمان على جوالك، ولا نطّلع عليها إلا إذا أرسلتها لنا بنفسك.',
          'الموقع: نستخدم موقعك التقريبي فقط لعرض أقرب فرع، وبعد موافقتك.',
          'الكاميرا: تُستخدم لتجربة النظارة على وجهك داخل جوالك، ولا نرفع صور التجربة إلا إذا شاركتها بنفسك.',
          'بيانات الجهاز والأداء: معرّف جهاز تقني ونسخة التطبيق وتقارير الأخطاء، لحماية الخدمة ومنع إساءة الاستخدام (مثل لعبة العجلة) وتحسين التطبيق.',
        ] },
        { h: 'لماذا نستخدم بياناتك', p: [
          'لتنفيذ طلباتك وتوصيلها وخدمتك بعد البيع وحجز فحص النظر.',
          'لتشغيل برنامج المكافآت وإرسال رموز التحقق عبر واتساب.',
          'للتواصل معك بشأن طلبك أو موعدك.',
          'لإرسال العروض والرسائل التسويقية فقط إذا وافقت على ذلك بشكل منفصل، ويمكنك سحب موافقتك في أي وقت.',
        ] },
        { h: 'المشاركة مع جهات أخرى', p: [
          'لا نبيع بياناتك الشخصية.',
          'نشاركها فقط مع مزوّدي الخدمة الذين يشغّلون خدماتنا، مثل Shopify للمتجر والدفع، ومزوّدي الاستضافة والرسائل (مثل واتساب) وشركات الشحن، وبالقدر اللازم لتنفيذ الخدمة.',
          'إذا انتقلت بياناتك خارج المملكة فنلتزم بضوابط النظام في ذلك.',
        ] },
        { h: 'الاحتفاظ بالبيانات وحمايتها', p: [
          'نحتفظ ببياناتك للمدة اللازمة لتقديم الخدمة والوفاء بالالتزامات النظامية والمحاسبية، ثم نحذفها أو نجعلها مجهولة الهوية.',
          'نستخدم إجراءات تقنية وتنظيمية لحمايتها، ولا نحفظ كلمة مرورك لأن الدخول يتم عبر صفحة Shopify الآمنة.',
        ] },
        { h: 'حقوقك وفق نظام حماية البيانات الشخصية', p: [
          'حق الاطلاع: أن تعرف البيانات التي نحتفظ بها عنك وتحصل على نسخة منها.',
          'حق التصحيح: أن نصحح أي بيانات غير دقيقة أو ناقصة.',
          'حق الحذف: أن نحذف بياناتك متى لم يعد لدينا مبرر نظامي للاحتفاظ بها.',
          'حق سحب الموافقة: أن تسحب موافقتك على التسويق أو على أي معالجة قائمة على الموافقة، دون أن يؤثر ذلك على ما سبق.',
          'لممارسة أي حق، اتصل بنا على الخط الساخن \u2066800 124 8882\u2069 أو عبر واتساب، وسنرد خلال المدة النظامية. كما يمكنك طلب حذف حسابك من داخل التطبيق.',
          'يحق لك أيضاً تقديم شكوى إلى الهيئة السعودية للبيانات والذكاء الاصطناعي (سدايا).',
        ] },
        { h: 'الأطفال', p: ['خدماتنا موجهة للبالغين. إذا كانت النظارة لطفل فيتولى ولي الأمر الطلب وإدارة بيانات الطفل.'] },
        { h: 'التحديثات والتواصل', p: [
          'قد نحدّث هذه السياسة، وسنعرض لك النسخة الجديدة في التطبيق ونطلب موافقتك عند أي تغيير جوهري.',
          'للاستفسار: الخط الساخن \u2066800 124 8882\u2069.',
        ] },
      ],
    },
    en: {
      title: 'Privacy policy',
      updated: 'Last updated: 19 November 2026',
      intro: 'We are Barakat Optical in the Kingdom of Saudi Arabia. We respect your privacy and process your personal data under the Personal Data Protection Law (PDPL). This policy explains what we collect, why, how we protect it and what rights you have.',
      sections: [
        { h: 'What we collect', p: [
          'Account and order data: name, mobile number, email, addresses and order details, managed through our Shopify store.',
          'Barakat Rewards: mobile number, name, birth month (optional), and the points and purchase history linked to the program.',
          'Your prescription and eye-health records that you save in the app: they are stored securely on your phone, and we only see them if you send them to us yourself.',
          'Location: we use your approximate location only to show the nearest branch, and only after you allow it.',
          'Camera: used to try frames on your face inside your phone; we do not upload try-on photos unless you share them yourself.',
          'Device and performance data: a technical device identifier, app version and error reports, to protect the service, prevent abuse (such as the spin game) and improve the app.',
        ] },
        { h: 'Why we use your data', p: [
          'To fulfil and deliver your orders, support you after the sale and book your eye test.',
          'To run the rewards program and send verification codes on WhatsApp.',
          'To contact you about your order or appointment.',
          'To send offers and marketing messages only if you agree separately, and you can withdraw that consent at any time.',
        ] },
        { h: 'Who we share it with', p: [
          'We do not sell your personal data.',
          'We share it only with service providers that run our services, such as Shopify for the store and payments, hosting and messaging providers (such as WhatsApp) and delivery companies, and only as needed to provide the service.',
          'If your data leaves the Kingdom, we follow the rules of the law for that transfer.',
        ] },
        { h: 'Retention and security', p: [
          'We keep your data for as long as needed to provide the service and meet legal and accounting duties, then delete it or make it anonymous.',
          'We use technical and organisational measures to protect it. We never store your password because sign-in happens on the secure Shopify page.',
        ] },
        { h: 'Your rights under the PDPL', p: [
          'Right of access: to know what data we hold about you and get a copy.',
          'Right to correction: to have inaccurate or incomplete data corrected.',
          'Right to deletion: to have your data deleted when we no longer have a legal reason to keep it.',
          'Right to withdraw consent: to withdraw your consent to marketing or to any processing based on consent, without affecting what happened before.',
          'To use any right, call our hotline 800 124 8882 or message us on WhatsApp and we will reply within the legal period. You can also request deletion of your account from inside the app.',
          'You may also file a complaint with the Saudi Data and AI Authority (SDAIA).',
        ] },
        { h: 'Children', p: ['Our services are for adults. If the glasses are for a child, the parent or guardian places the order and manages the child\'s data.'] },
        { h: 'Updates and contact', p: [
          'We may update this policy. We will show the new version in the app and ask for your agreement again after any material change.',
          'Questions: hotline 800 124 8882.',
        ] },
      ],
    },
  },
  terms: {
    ar: {
      title: 'الشروط والأحكام',
      updated: 'آخر تحديث: 19 نوفمبر 2026',
      intro: 'باستخدامك تطبيق البركات للنظارات فإنك توافق على هذه الشروط. نحن البركات للنظارات في المملكة العربية السعودية ونبيع داخل المملكة فقط.',
      sections: [
        { h: 'استخدام التطبيق', p: [
          'تستخدم التطبيق للتصفح والشراء وحجز فحص النظر وبرنامج المكافآت لأغراضك الشخصية.',
          'لا يجوز لك إساءة استخدام التطبيق أو محاولة التلاعب بالعروض أو برنامج المكافآت أو اللعبة أو الوصول إلى بيانات غيرك.',
        ] },
        { h: 'الطلبات والأسعار', p: [
          'الأسعار بالريال السعودي وتشمل ضريبة القيمة المضافة حيثما انطبق، وقد تتغير العروض دون إشعار.',
          'نخدم عناوين التوصيل داخل المملكة فقط. يتم الدفع في صفحة إتمام الشراء الآمنة من Shopify، وتتوفر طرق الدفع المعروضة هناك.',
          'قد نرفض أو نلغي طلباً عند وجود خطأ ظاهر في السعر أو عدم توفر المنتج، ونعيد لك ما دفعته.',
          'عرض اشترِ واحدة واحصل على الثانية (الجمعة البيضاء) ينطبق على النظارات الشمسية فقط.',
        ] },
        { h: 'الوصفات الطبية والعدسات', p: [
          'أنت مسؤول عن صحة الوصفة الطبية التي تدخلها أو ترسلها. قد نتواصل معك للتأكد منها قبل تجهيز العدسات.',
          'تجربة النظارة الافتراضية ودليل اختيار الإطار للاسترشاد فقط ولا تغني عن فحص النظر.',
        ] },
        { h: 'الإرجاع والضمان', p: ['تُطبّق سياسة الإرجاع والاستبدال والضمان المعلنة في متجرنا وقت الشراء. للمساعدة اتصل بالخط الساخن \u2066800 124 8882\u2069.'] },
        { h: 'برنامج المكافآت واللعبة', p: ['تحكمهما شروط مستقلة في التطبيق: شروط برنامج المكافآت وشروط لعبة العجلة.'] },
        { h: 'حدود المسؤولية', p: [
          'نبذل جهدنا لتكون المعلومات دقيقة، ولا نضمن خلو التطبيق من الأخطاء أو انقطاع الخدمة.',
          'لا يؤثر ذلك على حقوقك النظامية كمستهلك.',
        ] },
        { h: 'القانون المطبق', p: ['تخضع هذه الشروط لأنظمة المملكة العربية السعودية، وتختص جهاتها المختصة بالنظر في أي نزاع.'] },
        { h: 'التواصل', p: ['الخط الساخن \u2066800 124 8882\u2069 أو واتساب.'] },
      ],
    },
    en: {
      title: 'Terms & conditions',
      updated: 'Last updated: 19 November 2026',
      intro: 'By using the Barakat Optical app you agree to these terms. We are Barakat Optical in the Kingdom of Saudi Arabia and we sell within the Kingdom only.',
      sections: [
        { h: 'Using the app', p: [
          'You use the app to browse, buy, book an eye test and use the rewards program for your own personal purposes.',
          'You must not misuse the app, try to manipulate offers, the rewards program or the game, or access other people\'s data.',
        ] },
        { h: 'Orders and prices', p: [
          'Prices are in Saudi riyals and include VAT where it applies. Offers may change without notice.',
          'We deliver to addresses inside the Kingdom only. Payment is taken on the secure Shopify checkout page, with the payment methods shown there.',
          'We may refuse or cancel an order when there is an obvious pricing error or the item is unavailable, and we refund what you paid.',
          'The Buy 1 Get 1 offer (White Friday) applies to sunglasses only.',
        ] },
        { h: 'Prescriptions and lenses', p: [
          'You are responsible for the accuracy of the prescription you enter or send. We may contact you to confirm it before preparing your lenses.',
          'Virtual try-on and the frame finder are guidance only and do not replace an eye examination.',
        ] },
        { h: 'Returns and warranty', p: ['The return, exchange and warranty policy published in our store at the time of purchase applies. For help call the hotline 800 124 8882.'] },
        { h: 'Rewards and the game', p: ['They are governed by separate terms in the app: the Rewards terms and the Spin the wheel terms.'] },
        { h: 'Limits of liability', p: [
          'We work to keep the information accurate, but we do not guarantee that the app is error-free or always available.',
          'This does not affect your legal rights as a consumer.',
        ] },
        { h: 'Governing law', p: ['These terms are governed by the laws of the Kingdom of Saudi Arabia, and its competent authorities decide any dispute.'] },
        { h: 'Contact', p: ['Hotline 800 124 8882 or WhatsApp.'] },
      ],
    },
  },
  'spin-terms': {
    ar: {
      title: 'شروط لعبة العجلة',
      updated: 'آخر تحديث: 19 نوفمبر 2026',
      intro: 'لعبة العجلة لعبة ترويجية مجانية من البركات للنظارات، وليست مقامرة ولا يتطلب الدخول فيها أي دفع.',
      sections: [
        { h: 'المشاركة', p: [
          'اللعبة مجانية تماماً، ولا يلزم شراء أي منتج أو دفع أي مبلغ للمشاركة.',
          'يُسمح بدورة واحدة لكل أسرة في الأسبوع، ونتحقق من ذلك على خوادمنا. محاولة تجاوز الحد بحسابات أو أجهزة متعددة تُلغي المشاركة والجوائز.',
        ] },
        { h: 'الجوائز', p: [
          'تُحدَّد الجائزة على خوادمنا وليس على جوالك، وتظهر الجوائز وفترة صلاحيتها داخل التطبيق قبل الدوران وبعده.',
          'قد تكون الجائزة نقاطاً أو رمز خصم لمرة واحدة أو مزية فحص نظر، وليست قابلة للتحويل أو الاستبدال بالنقد.',
          'رمز الخصم لمرة واحدة ويسري حتى انتهاء صلاحيته المعروضة، وقد يتطلب حداً أدنى للطلب.',
        ] },
        { h: 'النقاط وقطاف', p: ['لا يجوز الجمع بين نقاط البركات وقطاف في الفاتورة نفسها. تُستخدم إحداهما فقط في كل فاتورة.'] },
        { h: 'التعديل والإيقاف', p: ['يحق لنا تغيير اللعبة أو جوائزها أو شروطها أو إيقافها مؤقتاً أو نهائياً في أي وقت، وسنعلن ذلك في التطبيق.'] },
        { h: 'الخصوصية والتواصل', p: ['نستخدم معرّف الجهاز ورقم الجوال لتطبيق حد الدورات ومنع إساءة الاستخدام، وفق سياسة الخصوصية. للاستفسار: الخط الساخن \u2066800 124 8882\u2069.'] },
      ],
    },
    en: {
      title: 'Spin the wheel terms',
      updated: 'Last updated: 19 November 2026',
      intro: 'Spin the wheel is a free promotional game by Barakat Optical. It is not gambling and no payment is needed to play.',
      sections: [
        { h: 'Taking part', p: [
          'The game is completely free. You do not need to buy anything or pay anything to play.',
          'One spin per household per week is allowed, and we check this on our servers. Trying to get around the limit with several accounts or devices cancels the entry and any prize.',
        ] },
        { h: 'Prizes', p: [
          'The prize is decided on our servers, not on your phone. The prizes and how long they stay valid are shown in the app before and after you spin.',
          'A prize may be points, a single-use discount code or an eye-test perk. Prizes cannot be transferred or exchanged for cash.',
          'A discount code can be used once and is valid until the expiry shown, and it may need a minimum order.',
        ] },
        { h: 'Points and Qitaf', p: ['Barakat points and Qitaf can never be combined on one invoice. Only one of them can be used on each invoice.'] },
        { h: 'Changes and stopping', p: ['We may change the game, its prizes or these terms, or pause or stop it, at any time. We will announce this in the app.'] },
        { h: 'Privacy and contact', p: ['We use a device identifier and your mobile number to apply the spin limit and prevent abuse, as set out in the privacy policy. Questions: hotline 800 124 8882.'] },
      ],
    },
  },
  'rewards-terms': {
    ar: {
      title: 'شروط برنامج مكافآت البركات',
      updated: 'آخر تحديث: 19 نوفمبر 2026',
      intro: 'ملخص لقواعد برنامج مكافآت البركات للنظارات. تُطبَّق القيم الحالية المعروضة في التطبيق، وهذه هي القواعد الأساسية.',
      sections: [
        { h: 'اكتساب النقاط', p: [
          'تكتسب نقاطاً عن كل ريال تدفعه بنفسك (دون الجزء الذي يغطيه التأمين): 3 نقاط للعضو و5 للفضي و7 للذهبي لكل ريال.',
          'تُحسب الفئة حسب إنفاق الأسرة خلال آخر 24 شهراً: الفضي من 1,500 ريال والذهبي من 4,000 ريال.',
          'النقاط المكتسبة تكون قيد الانتظار 14 يوماً ثم تصبح قابلة للاستخدام، وتنتهي صلاحيتها بعد 24 شهراً من اكتسابها.',
          'كل 100 نقطة تساوي ريالاً واحداً.',
        ] },
        { h: 'المكافآت الإضافية', p: [
          'مكافأة الانضمام 2,000 نقطة.',
          'فحص النظر 500 نقطة مرة كل 12 شهراً.',
          'الإحالة 5,000 نقطة لكل طرف بعد أول عملية شراء للعضو الجديد بقيمة 300 ريال فأكثر.',
          'كل علبة سادسة من العدسات اللاصقة خلال 12 شهراً تمنحك 2,000 نقطة.',
          'نقاط مضاعفة في شهر ميلادك.',
        ] },
        { h: 'استبدال النقاط', p: [
          'الحد الأدنى للاستبدال 1,000 نقطة وبخطوات 500 نقطة، وبحد أقصى 50% من قيمة الفاتورة.',
          'يتطلب كل استبدال رمز تحقق من 6 أرقام يصل إلى واتساب مالك الحساب، وتبلغ مدة صلاحيته 5 دقائق وتسمح بـ 3 محاولات.',
          'رمز الخصم الذي تحصل عليه للمتجر الإلكتروني يُستخدم مرة واحدة ويسري 24 ساعة، وتعود النقاط تلقائياً إذا لم يُستخدم.',
        ] },
        { h: 'حساب العائلة والخطط المدفوعة', p: [
          'يمكن لما يصل إلى 5 أرقام جوال مشاركة رصيد واحد وفئة واحدة، ويوافق مالك الحساب على الاستبدال.',
          'خطط بركات بلس وبركات ماكس سنوية ومدفوعة مسبقاً، وتظهر مزاياها وسعرها في التطبيق وقد تتغير.',
        ] },
        { h: 'قطاف', p: ['قطاف منفصل عن نقاط البركات. تستخدم الفاتورة الواحدة إحداهما فقط ولا يجوز الجمع بينهما.'] },
        { h: 'التعديل والإيقاف', p: [
          'يحق لنا تعديل قواعد البرنامج أو تجميده أو إيقافه، وسنعلن ذلك في التطبيق. في حال الاحتيال أو إساءة الاستخدام يمكننا إلغاء النقاط وإغلاق الحساب.',
          'للاستفسار: الخط الساخن \u2066800 124 8882\u2069.',
        ] },
        { h: 'البيانات', p: ['ننفذ البرنامج بالبيانات الواردة في سياسة الخصوصية. تتلقى الرسائل التسويقية فقط إذا وافقت عليها بشكل منفصل.'] },
      ],
    },
    en: {
      title: 'Barakat Rewards terms',
      updated: 'Last updated: 19 November 2026',
      intro: 'A summary of the Barakat Rewards program rules. The current values shown in the app apply; these are the core rules.',
      sections: [
        { h: 'Earning points', p: [
          'You earn points on every riyal you pay yourself (not the part covered by insurance): 3 points per riyal for Member, 5 for Silver and 7 for Gold.',
          'Your tier follows your household spend over the last 24 months: Silver from SAR 1,500 and Gold from SAR 4,000.',
          'Earned points are pending for 14 days and then become usable. They expire 24 months after they are earned.',
          'Every 100 points equal SAR 1.',
        ] },
        { h: 'Bonuses', p: [
          'Joining bonus: 2,000 points.',
          'Eye test: 500 points once every 12 months.',
          'Referral: 5,000 points for each side after the new member\'s first purchase of SAR 300 or more.',
          'Every 6th contact-lens box within 12 months earns 2,000 points.',
          'Double points in your birthday month.',
        ] },
        { h: 'Redeeming points', p: [
          'The minimum is 1,000 points, in steps of 500, and at most 50% of the invoice.',
          'Every redemption needs a 6-digit code sent to the account owner\'s WhatsApp, valid for 5 minutes with 3 tries.',
          'The discount code you get for the online store is single-use and valid for 24 hours, and the points return automatically if it is not used.',
        ] },
        { h: 'Family and paid plans', p: [
          'Up to 5 mobile numbers can share one balance and one tier, and the account owner approves redemptions.',
          'Barakat Plus and Barakat Max are annual, prepaid plans. Their benefits and price are shown in the app and may change.',
        ] },
        { h: 'Qitaf', p: ['Qitaf is separate from Barakat points. One invoice uses one of them only, never both.'] },
        { h: 'Changes and stopping', p: [
          'We may change, freeze or stop the program, and we will announce it in the app. In case of fraud or misuse we may cancel points and close the account.',
          'Questions: hotline 800 124 8882.',
        ] },
        { h: 'Data', p: ['We run the program with the data described in the privacy policy. You receive marketing messages only if you agreed to them separately.'] },
      ],
    },
  },
};
