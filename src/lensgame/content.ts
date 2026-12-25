// «وش عدسته؟» / Lens Rush – lenses and customers. Claims: docs/LENS-GAME.md and the Triano knowledge base only.
// `close` = every lens that could also be defended for what the customer said. When unsure, a lens goes in `close`.
import type { Customer, Lens } from './types';

export const LENSES: Lens[] = [
  // single vision
  { id: 'viva', group: 'single', ar: 'فيفا', en: 'VIVA',
    does: { ar: 'عدسة أحادية بسيطة لكل يوم', en: 'Simple single vision for every day' },
    tip: { ar: 'مشكلته مسافة وحدة، وفيفا تكفي وتوفي', en: 'One distance to fix, so everyday VIVA does the job' } },
  { id: 'comfort', group: 'single', ar: 'سيغنيا كومفورت', en: 'Signia Comfort',
    does: { ar: 'للي عيونه تتعب من الشاشات، بدعم خفيف أسفل العدسة', en: 'For screen-tired eyes, with a light boost low in the lens' },
    tip: { ar: 'تعب شاشات بدون نظارة قراءة؟ هذي شغلة كومفورت', en: 'Screen-tired but no reading glasses? That is Comfort' } },
  { id: 'signia-drive', group: 'single', ar: 'سيغنيا درايف', en: 'Signia Drive',
    does: { ar: 'لقيادة الليل والنهار، للي ما يحتاج نظارة قراءة', en: 'Day and night driving, if you need no reading glasses' },
    tip: { ar: 'يسوق وما يحتاج قراءة: سيغنيا درايف، مو بلس درايف', en: 'Drives and sees fine up close: Signia, not Plus Drive' } },
  // progressives
  { id: 'prisma', group: 'progressive', ar: 'بريزما', en: 'Prisma',
    does: { ar: 'قريب ومتوسط وبعيد بتوازن في نظارة وحدة', en: 'Near, middle and far, balanced in one pair' },
    tip: { ar: 'كل المسافات في يوم عادي؟ بريزما هي المتوازنة', en: 'Every distance on a normal day? Prisma is the balanced one' } },
  { id: 'prisma-id', group: 'progressive', ar: 'بريزما آي دي', en: 'Prisma ID',
    does: { ar: 'متعددة بؤر تقلل الإحساس بتموّج الصورة مع الحركة', en: 'Progressive that reduces the swaying feel as you move' },
    tip: { ar: 'الصورة تتموّج وهو يتحرك؟ تذكّر آي دي', en: 'Things sway when they move? Think Prisma ID' } },
  { id: 'camber', group: 'progressive', ar: 'كامبر', en: 'Camber',
    does: { ar: 'أعلى فئة: على مقاسك وبمجالات رؤية أوسع', en: 'Top tier: personalized, with wider fields of view' },
    tip: { ar: 'يبغاها على قياساته وبمجال أوسع: كامبر', en: 'Wants it personalized and wider: Camber' } },
  // task lenses (Prisma Plus = progressives by activity; Office = desk only)
  { id: 'plus-mobile', group: 'task', ar: 'بريزما بلس موبايل', en: 'Prisma Plus Mobile',
    does: { ar: 'متعددة بؤر للجوال والتابلت والقراءة الطويلة', en: 'Progressive for phones, tablets and long reading' },
    tip: { ar: 'يحتاج قراءة والجوال ما يفارقه: بلس موبايل', en: 'Needs readers and lives on a phone: Plus Mobile' } },
  { id: 'plus-sport', group: 'task', ar: 'بريزما بلس سبورت', en: 'Prisma Plus Sport',
    does: { ar: 'متعددة بؤر للحركة برا، ببعيد أوسع', en: 'Progressive for active days out, with a wider far zone' },
    tip: { ar: 'حركة وبعيد واسع ومعها قراءة: بلس سبورت', en: 'Moving, looking far, still needs readers: Plus Sport' } },
  { id: 'plus-drive', group: 'task', ar: 'بريزما بلس درايف', en: 'Prisma Plus Drive',
    does: { ar: 'متعددة بؤر للطريق والطبلون والمرايات', en: 'Progressive for the road, dashboard and mirrors' },
    tip: { ar: 'يسوق ويحتاج قراءة: بلس درايف، مو سيغنيا', en: 'Drives and needs readers: Plus Drive, not Signia' } },
  { id: 'plus-pilot', group: 'task', ar: 'بريزما بلس بايلوت', en: 'Prisma Plus Pilot',
    does: { ar: 'للي يقرا أشياء قريبة فوق مستوى نظره', en: 'For reading close things above eye level' },
    tip: { ar: 'القريب فوق راسه مو تحت؟ هذا مكان بايلوت', en: 'Close work overhead, not below? That is Pilot' } },
  { id: 'office', group: 'task', ar: 'سيغنيا أوفيس', en: 'Signia Office',
    does: { ar: 'للمكتب بعد الأربعين تقريبا، وما تصلح للقيادة', en: 'Desk lens for about 40 and up, not for driving' },
    tip: { ar: 'ورق وشاشة واللي قدامه: أوفيس، بس ما يسوق فيها', en: 'Papers, screen, desk visitor: Office. Not for driving' } },
  { id: 'gamers', group: 'task', ar: 'عدسات جيمرز', en: 'Gamers lens',
    does: { ar: 'عدسة برتقالية تفلتر الضوء الأزرق في جلسات اللعب', en: 'Orange lens that filters blue light in gaming sessions' },
    tip: { ar: 'سهرة لعب قدام الشاشة؟ البرتقالية جاهزة', en: 'Long gaming night? The orange lens is ready' } },
  // coatings
  { id: 'hmc', group: 'coating', ar: 'طبقة HMC', en: 'HMC coating',
    does: { ar: 'طبقة يومية تقوّي السطح وتخفف الانعكاس', en: 'Everyday hard coat that cuts reflections' },
    tip: { ar: 'اللمبات تلمع على العدسة؟ HMC تخفف الانعكاس', en: 'Lights shining off the lens? HMC cuts reflections' } },
  { id: 'bluewall', group: 'coating', ar: 'طبقة BlueWall', en: 'BlueWall coating',
    does: { ar: 'طبقة بفلتر يخفف الضوء الأزرق من الشاشات', en: 'Coating with a filter that reduces blue light' },
    tip: { ar: 'طلب فلتر للضوء الأزرق؟ اسمها BlueWall', en: 'Asked for a blue-light filter? It is called BlueWall' } },
  { id: 'uvprotect', group: 'coating', ar: 'طبقة UVProtect', en: 'UVProtect coating',
    does: { ar: 'طبقة بفلتر للأشعة فوق البنفسجية', en: 'Coating with a UV filter layer' },
    tip: { ar: 'شمس وفلتر UV على نفس النظارة: UVProtect', en: 'Sun, and a UV filter on the same pair: UVProtect' } },
  { id: 'lifelong', group: 'coating', ar: 'طبقة LifeLong', en: 'LifeLong coating',
    does: { ar: 'أعلى طبقة عندنا ضد البصمات والغبار والخدوش', en: 'Our top coating against prints, dust and scratches' },
    tip: { ar: 'بصمات وغبار ومسح كل شوي؟ LifeLong', en: 'Prints, dust and endless wiping? LifeLong' } },
  // material, sun, kids
  { id: 'thin', group: 'material', ar: 'عدسات أنحف 1.67 / 1.74', en: 'High-index 1.67 / 1.74',
    does: { ar: 'أنحف وأخف للمقاسات العالية', en: 'Thinner and lighter for strong prescriptions' },
    tip: { ar: 'كل ما زاد الرقم صارت العدسة أنحف وأخف', en: 'The higher the number, the thinner and lighter the lens' } },
  { id: 'transitions', group: 'sun', ar: 'ترانزيشنز', en: 'Transitions',
    does: { ar: 'شفافة داخل وتغمق برا', en: 'Clear indoors, darker outdoors' },
    tip: { ar: 'داخل وبرا بنظارة وحدة: ترانزيشنز', en: 'Indoors and out with one pair: Transitions' } },
  { id: 'triomyocare', group: 'kids', ar: 'ترايو ماي كير', en: 'TrioMyoCare',
    does: { ar: 'لقصر نظر الأطفال، ويحددها الأخصائي بعد الفحص', en: 'For kids with myopia, chosen by a specialist after an exam' },
    tip: { ar: 'طفل وقصر نظر والأخصائي فحصه: ترايو ماي كير', en: 'A child, myopia, a specialist exam: TrioMyoCare' } },
];

// Groups of lenses that can stand in for each other
const AR = ['hmc', 'bluewall', 'uvprotect', 'lifelong'];           // every coating system includes anti-reflection
const ALL_DAY = ['prisma', 'prisma-id', 'camber'];                 // general progressives
const PROGRESSIVES = [...ALL_DAY, 'plus-mobile', 'plus-sport', 'plus-drive'];
const DISTANCE = ['viva', 'comfort', 'signia-drive'];              // single vision that corrects far
const SCREEN = ['comfort', 'office', 'plus-mobile', 'bluewall', 'gamers'];
const but = (id: string, ...lists: string[][]) => [...new Set(lists.flat())].filter((x) => x !== id);

export const CUSTOMERS: Customer[] = [
  // VIVA: far is blurry, near is stated clear
  { id: 'signs', level: 1, bg: 'day_road', fx: 'far_blur', answer: 'viva', close: but('viva', DISTANCE, ['thin', 'transitions']),
    says: { ar: 'اللوحات ما أقراها إلا وأنا تحتها، والجوال أشوفه تمام', en: 'I read road signs only from right below. My phone is clear' } },
  { id: 'back-row', level: 2, bg: 'kids_class', fx: 'far_blur', answer: 'viva', close: but('viva', DISTANCE, ['thin', 'transitions', 'triomyocare']),
    says: { ar: 'أجلس آخر الصف والسبورة ضباب، بس دفتري واضح', en: 'Back row: the board is fog, but my notebook is clear' } },
  { id: 'wave', level: 3, bg: 'market_walk', fx: 'far_blur', answer: 'viva', close: but('viva', DISTANCE, ['thin', 'transitions']),
    says: { ar: 'أسلّم على ناس من بعيد ويطلعون غيرهم! بس القريب واضح', en: 'I wave at the wrong people from afar! Up close I see fine' } },

  // Signia Comfort: tired by screens
  { id: 'laptop-day', level: 1, bg: 'laptop', fx: 'screen_fatigue', answer: 'comfort', close: but('comfort', SCREEN, AR, ALL_DAY),
    says: { ar: 'طول اليوم لابتوب، والعصر عيوني تقول لي خلاص', en: 'Laptop all day. By afternoon my eyes clock out' } },
  { id: 'exam-week', level: 2, bg: 'laptop', fx: 'screen_fatigue', answer: 'comfort', close: but('comfort', SCREEN, AR, ALL_DAY),
    says: { ar: 'أسبوع اختبارات: ملخصات على الشاشة وعيوني تعبت', en: 'Exam week: notes on a screen and my eyes are worn out' } },
  { id: 'twenty-five', level: 3, bg: 'office_desk', fx: 'screen_fatigue', answer: 'comfort', close: but('comfort', AR, ['gamers']),
    says: { ar: 'عمري 25، الشاشة تتعب عيوني وما أحتاج نظارة قراءة', en: "I'm 25, no reading glasses, but screens tire my eyes" } },

  // Signia Drive: night driving; level 3 states that near vision is fine
  { id: 'dammam', level: 1, bg: 'night_road', fx: 'night_glare', answer: 'signia-drive', close: but('signia-drive', DISTANCE, AR, ALL_DAY, ['plus-drive', 'plus-sport']),
    says: { ar: 'خط الدمام بالليل، وكل نور قدامي صاير نجمة', en: 'Night drive to Dammam: every headlight turns into a star' } },
  { id: 'signs-night', level: 2, bg: 'night_road', fx: 'night_glare', answer: 'signia-drive', close: but('signia-drive', DISTANCE, AR, ALL_DAY, ['plus-drive', 'plus-sport']),
    says: { ar: 'بالنهار أسوق مرتاح، وبالليل اللوحات تختفي مني', en: 'Driving by day is easy. At night the signs disappear' } },
  { id: 'night-driver', level: 3, bg: 'night_road', fx: 'night_glare', answer: 'signia-drive', close: but('signia-drive', DISTANCE, AR),
    says: { ar: 'مشاوير الليل كلها عليّ، وعمري ما احتجت نظارة قراءة', en: "I do all the night drives. Never needed reading glasses" } },
  { id: 'night-shift', level: 3, bg: 'night_road', fx: 'night_glare', answer: 'signia-drive', close: but('signia-drive', DISTANCE, AR),
    says: { ar: 'عمري 30 وأسوق لدوام الليل، والقريب عندي واضح', en: "I'm 30, I drive to night shifts, and near is clear" } },

  // Prisma Plus Drive: driving + stated need for reading help
  { id: 'dash-readers', level: 1, bg: 'day_road', fx: 'multi_distance', answer: 'plus-drive', close: but('plus-drive', ALL_DAY, ['plus-sport']),
    says: { ar: 'أسوق طول اليوم، والطبلون ما أقراه إلا بنظارة القراءة', en: 'I drive all day, but need readers to see the dashboard' } },
  { id: 'two-pairs-road', level: 2, bg: 'day_road', fx: 'multi_distance', answer: 'plus-drive', close: but('plus-drive', ALL_DAY, ['plus-sport']),
    says: { ar: 'من الرياض لجدة أبدّل نظارتين: وحدة للطريق ووحدة للخريطة', en: 'Riyadh to Jeddah on two pairs: one for road, one for maps' } },
  { id: 'mirrors', level: 3, bg: 'day_road', fx: 'multi_distance', answer: 'plus-drive', close: but('plus-drive', ALL_DAY, ['plus-sport']),
    says: { ar: 'عندي نظارة قراءة، وأبغى وحدة للطريق والمرايات والطبلون', en: 'I use readers. I want road, mirrors and dash in one pair' } },
  { id: 'fifty-night', level: 3, bg: 'night_road', fx: 'night_glare', answer: 'plus-drive', close: but('plus-drive', ALL_DAY, AR, ['plus-sport']),
    says: { ar: 'أسوق بالليل، وبعد الخمسين صار الطبلون يبغى له قراءة', en: 'I drive at night. Past 50, the dashboard needs readers' } },

  // Signia Office: desk distances after 40
  { id: 'accordion', level: 1, bg: 'office_desk', fx: 'desk_mid_blur', answer: 'office', close: but('office', SCREEN, ALL_DAY),
    says: { ar: 'بمكتبي أقرّب الورقة وأبعّد الشاشة كأني أعزف أكورديون', en: 'At my desk I move paper and screen like an accordion' } },
  { id: 'readers-paper', level: 2, bg: 'meeting_room', fx: 'desk_mid_blur', answer: 'office', close: but('office', SCREEN, ALL_DAY),
    says: { ar: 'نظارة القراءة للورق بس، والشاشة واللي قبالي ضباب', en: 'Readers do paper only. Screen and colleague are a blur' } },
  { id: 'desk-forty', level: 3, bg: 'office_desk', fx: 'desk_mid_blur', answer: 'office', close: but('office', SCREEN, ALL_DAY),
    says: { ar: 'بعد الأربعين: ورق وشاشة وزبون قدامي، ومو للسواقة', en: 'Past 40: papers, screen, a client across. Not for driving' } },

  // Prisma: all distances, ordinary day
  { id: 'majlis-pairs', level: 1, bg: 'majlis_menu', fx: 'multi_distance', answer: 'prisma', close: but('prisma', PROGRESSIVES),
    says: { ar: 'نظارة للتلفزيون ونظارة للقراءة، وثنتينهم ضايعات بالمجلس', en: 'One pair for TV, one to read, both lost in the majlis' } },
  { id: 'label', level: 2, bg: 'market_walk', fx: 'multi_distance', answer: 'prisma', close: but('prisma', PROGRESSIVES),
    says: { ar: 'أشوف آخر السوق، بس المكتوب على العلبة أبعّده لين يوضح', en: "I see across the souq but hold labels at arm's length" } },
  { id: 'first-progressive', level: 3, bg: 'meeting_room', fx: 'multi_distance', answer: 'prisma', close: but('prisma', PROGRESSIVES),
    says: { ar: 'أول مرة آخذ متعددة البؤر، وأبغاها متوازنة ليومي كله', en: 'My first progressives. I want balance for my whole day' } },

  // Prisma ID: already in progressives, sways in motion
  { id: 'floor-waves', level: 2, bg: 'market_walk', fx: 'swim_motion', answer: 'prisma-id', close: but('prisma-id', PROGRESSIVES),
    says: { ar: 'نظارتي متعددة البؤر، وإذا مشيت أحس الأرض موج', en: 'In my progressives, the floor turns to waves as I walk' } },
  { id: 'room-moves', level: 3, bg: 'meeting_room', fx: 'swim_motion', answer: 'prisma-id', close: but('prisma-id', PROGRESSIVES),
    says: { ar: 'متعددة البؤر تمام وأنا جالس، أقوم ويقوم المكان معي', en: 'Progressives are fine sitting. I get up, the room follows' } },
  { id: 'guest-turn', level: 3, bg: 'majlis_menu', fx: 'swim_motion', answer: 'prisma-id', close: but('prisma-id', PROGRESSIVES),
    says: { ar: 'أشوف قريب وبعيد، بس ألتفت للضيف وتتموّج الصورة', en: 'Near and far are fine, but I turn to a guest and it ripples' } },

  // Camber: personalized, widest
  { id: 'my-measure', level: 2, bg: 'mirror_face', fx: 'multi_distance', answer: 'camber', close: but('camber', PROGRESSIVES),
    says: { ar: 'أبغى متعددة بؤر على قياساتي، وبأوسع مجال عندكم', en: 'Progressives to my measurements, with your widest view' } },
  { id: 'tailored', level: 3, bg: 'mirror_face', fx: 'multi_distance', answer: 'camber', close: but('camber', PROGRESSIVES),
    says: { ar: 'ثوبي تفصيل، وأبغى عدستي للقريب والبعيد تفصيل بعد', en: 'My thobe is tailored. I want my near-and-far lens tailored' } },
  { id: 'narrow-sides', level: 3, bg: 'majlis_menu', fx: 'multi_distance', answer: 'camber', close: but('camber', PROGRESSIVES),
    says: { ar: 'متعددة البؤر حقتي ضيقة من الأطراف، وأبغى الفئة الأعلى', en: 'My progressives feel narrow at the sides. Top tier, please' } },

  // Prisma Plus Mobile: phone and reading heavy, needs readers
  { id: 'family-group', level: 1, bg: 'phone', fx: 'near_blur', answer: 'plus-mobile', close: but('plus-mobile', SCREEN, ALL_DAY),
    says: { ar: 'قروب العائلة ما يسكت، وبدون نظارة القراءة ما أقرا شي', en: "The family chat never rests, and I need readers to join in" } },
  { id: 'short-arm', level: 2, bg: 'phone', fx: 'near_blur', answer: 'plus-mobile', close: but('plus-mobile', SCREEN, ALL_DAY),
    says: { ar: 'بعد الخمسين والجوال ما يفارقني، أبعّده لين خلصت يدي', en: 'Past 50, always on my phone, and I have run out of arm' } },
  { id: 'tablet-books', level: 3, bg: 'phone', fx: 'near_blur', answer: 'plus-mobile', close: but('plus-mobile', SCREEN, ALL_DAY),
    says: { ar: 'تابلت وكتب بالساعات بنظارة القراءة، وأبغى البعيد معها', en: 'Tablet and books for hours in readers. I want far vision too' } },

  // Prisma Plus Sport: moving outdoors, needs readers
  { id: 'padel', level: 1, bg: 'sport_field', fx: 'sport_wide', answer: 'plus-sport', close: but('plus-sport', ALL_DAY, ['plus-drive']),
    says: { ar: 'بالبادل ألقط الكورة، بس ساعتي ما أقراها بدون نظارة قراءة', en: 'I catch every padel ball, but need readers for my watch' } },
  { id: 'hike', level: 2, bg: 'sport_field', fx: 'sport_wide', answer: 'plus-sport', close: but('plus-sport', ALL_DAY, ['plus-drive', 'transitions', 'uvprotect']),
    says: { ar: 'أمشي بالجبال: الدرب بعيد، والخريطة يبغى لها نظارة قراءة', en: 'Hiking: the trail is far, and the map needs my readers' } },
  { id: 'fishing', level: 3, bg: 'beach', fx: 'sport_wide', answer: 'plus-sport', close: but('plus-sport', ALL_DAY, ['plus-drive', 'transitions', 'uvprotect']),
    says: { ar: 'صيد وحركة وعيني على البحر، وأربط الخيط بنظارة القراءة', en: 'Fishing, moving, eyes on the sea. Knots need my readers' } },

  // Prisma Plus Pilot: near work above eye level
  { id: 'captain', level: 1, bg: 'cockpit', fx: 'near_blur', answer: 'plus-pilot', close: but('plus-pilot', ALL_DAY, ['office']),
    says: { ar: 'أنا طيار، والأزرار اللي فوق راسي يبغى لها نظارة قراءة', en: "I'm a pilot, and I need readers for the switches overhead" } },
  { id: 'panel-up', level: 2, bg: 'cockpit', fx: 'near_blur', answer: 'plus-pilot', close: but('plus-pilot', ALL_DAY, ['office']),
    says: { ar: 'عشان أقرا اللوحة القريبة فوقي، أرجّع راسي كله ورا', en: 'To read the panel just above me, I tip my whole head back' } },
  { id: 'top-shelf', level: 3, bg: 'market_walk', fx: 'near_blur', answer: 'plus-pilot', close: but('plus-pilot', ALL_DAY, ['office']),
    says: { ar: 'عندي محل، وكراتين الرف اللي فوقي أقراها وراسي ورا', en: 'I run a shop. To read boxes above me, my head goes way back' } },

  // HMC: reflections only
  { id: 'ceiling-lights', level: 1, bg: 'meeting_room', fx: 'reflections', answer: 'hmc', close: but('hmc', AR),
    says: { ar: 'بالاجتماع يشوفون لمبات السقف بنظارتي، مو عيوني', en: 'In meetings they see ceiling lights in my glasses, not me' } },
  { id: 'flash', level: 2, bg: 'photo_selfie', fx: 'reflections', answer: 'hmc', close: but('hmc', AR),
    says: { ar: 'كل صورة لي: لمعة على العدسة، وعيوني مفقودة', en: 'Every photo of me: a shine on the lens, eyes missing' } },
  { id: 'clean-mirror', level: 3, bg: 'mirror_face', fx: 'reflections', answer: 'hmc', close: but('hmc', AR),
    says: { ar: 'نظارتي نظيفة وبدون خدش، بس تعكس كأنها مراية', en: 'My glasses are clean, no scratches, yet shine like a mirror' } },

  // BlueWall: asks for a blue-light filter on daily glasses
  { id: 'daily-filter', level: 1, bg: 'laptop', fx: 'screen_blue', answer: 'bluewall', close: but('bluewall', SCREEN),
    says: { ar: 'شغلي شاشات، وأبغى فلتر ضوء أزرق على نظارتي اليومية', en: 'I work on screens. A blue-light filter on my daily pair?' } },
  { id: 'screen-to-screen', level: 2, bg: 'phone', fx: 'screen_blue', answer: 'bluewall', close: but('bluewall', SCREEN),
    says: { ar: 'من شاشة الدوام لشاشة الجوال، أبغى فلتر للضوء الأزرق', en: 'From work screen to phone screen. I want a blue filter' } },
  { id: 'just-coating', level: 3, bg: 'office_desk', fx: 'screen_blue', answer: 'bluewall', close: but('bluewall', ['gamers']),
    says: { ar: 'عدستي مناسبة لي، بس أبغى عليها طبقة تفلتر الضوء الأزرق', en: 'My lens suits me. I just want a blue-light filter coating' } },

  // UVProtect: UV filter; level 3 rules out darkening
  { id: 'riyadh-sun', level: 1, bg: 'street_sun', fx: 'sun_uv', answer: 'uvprotect', close: but('uvprotect', ['transitions', 'thin', 'bluewall']),
    says: { ar: 'شمس الرياض ما تمزح، أبغى فلتر UV على نظارتي', en: 'Riyadh sun is no joke. I want a UV filter on my glasses' } },
  { id: 'beach-day', level: 2, bg: 'beach', fx: 'sun_uv', answer: 'uvprotect', close: but('uvprotect', ['transitions', 'thin', 'bluewall']),
    says: { ar: 'رايحين البحر، وأبغى فلتر UV على نظارتي الطبية', en: 'Beach day! I want a UV filter on my prescription pair' } },
  { id: 'no-tint', level: 3, bg: 'market_walk', fx: 'sun_uv', answer: 'uvprotect', close: but('uvprotect', ['thin', 'bluewall']),
    says: { ar: 'أمشي بالشمس كثير، أبغى فلتر UV بس ما أبغاها تغمق', en: 'I walk in the sun a lot. UV filter yes, darkening no' } },

  // LifeLong: prints, dust, scratches
  { id: 'fries', level: 1, bg: 'mirror_face', fx: 'smudge_scratch', answer: 'lifelong', close: but('lifelong', AR),
    says: { ar: 'ولدي يمسك نظارتي بعد البطاطس، وكلها بصمات', en: 'My son grabs my glasses after fries. Prints everywhere' } },
  { id: 'dust', level: 2, bg: 'street_sun', fx: 'smudge_scratch', answer: 'lifelong', close: but('lifelong', AR),
    says: { ar: 'غبار الرياض: أمسح النظارة بطرف الشماغ ويرجع الغبار', en: 'Riyadh dust: one wipe with my shemagh and it is back' } },
  { id: 'ten-wipes', level: 3, bg: 'majlis_menu', fx: 'smudge_scratch', answer: 'lifelong', close: but('lifelong', AR),
    says: { ar: 'كل فنجال قهوة ومعه مسحة نظارة، البصمات ما تخلص', en: 'Every coffee comes with a lens wipe. The prints never end' } },

  // Thinner lenses: strong prescription, thick or heavy
  { id: 'cup-base', level: 1, bg: 'mirror_face', fx: 'thick_edges', answer: 'thin', close: [],
    says: { ar: 'عدستي من الجنب سميكة كأنها قاعدة فنجال', en: 'From the side, my lens is as thick as a coffee cup base' } },
  { id: 'sticks-out', level: 2, bg: 'photo_selfie', fx: 'thick_edges', answer: 'thin', close: [],
    says: { ar: 'مقاسي عالي، والعدسة طالعة من الإطار بالصور', en: 'Strong prescription, and the lens bulges out in photos' } },
  { id: 'heavy-nose', level: 3, bg: 'office_desk', fx: 'thick_edges', answer: 'thin', close: [],
    says: { ar: 'مقاسي عالي، وآخر الدوام أحس نظارتي ثقيلة على خشمي', en: 'Strong prescription. By evening my glasses feel heavy' } },

  // Transitions: in and out with one pair
  { id: 'one-pair', level: 1, bg: 'street_sun', fx: 'sun_dark_change', answer: 'transitions', close: ['uvprotect'],
    says: { ar: 'أبغى نظارة وحدة: شفافة داخل البيت وتغمق بالشمس', en: 'One pair, please: clear at home, darker in the sun' } },
  { id: 'mall-exit', level: 2, bg: 'market_walk', fx: 'sun_dark_change', answer: 'transitions', close: ['uvprotect'],
    says: { ar: 'أطلع من المول للشمس، وأقعد أدوّر نظارتي الشمسية', en: 'Out of the mall, into the sun, hunting for my sunglasses' } },
  { id: 'swap', level: 3, bg: 'beach', fx: 'sun_dark_change', answer: 'transitions', close: ['uvprotect'],
    says: { ar: 'كل ما دخلت وطلعت بدّلت نظارة، تعبت من التبديل', en: 'In, out, swap glasses. In, out, swap. I am done swapping' } },

  // Gamers lens: long gaming sessions
  { id: 'ranked', level: 1, bg: 'gaming', fx: 'screen_blue', answer: 'gamers', close: but('gamers', SCREEN),
    says: { ar: 'رانك للفجر، والشاشة قدامي كأنها كشاف ملعب', en: 'Ranked till dawn, and my screen is a stadium floodlight' } },
  { id: 'squad', level: 2, bg: 'gaming', fx: 'screen_blue', answer: 'gamers', close: but('gamers', SCREEN),
    says: { ar: 'الشلة كلها أونلاين الليلة، وأبغى عدسة لسهرات اللعب', en: 'The whole squad is online tonight. I want a gaming lens' } },
  { id: 'stream', level: 3, bg: 'gaming', fx: 'screen_blue', answer: 'gamers', close: but('gamers', SCREEN),
    says: { ar: 'أبث وألعب لنص الليل، وأبغى عدسة ملونة لضوء الشاشة', en: 'I stream games till midnight and want a tinted screen lens' } },

  // TrioMyoCare: a child, after a specialist's assessment
  { id: 'daughter', level: 1, bg: 'kids_class', fx: 'kid_myopia', answer: 'triomyocare', close: ['viva', 'comfort', 'thin'],
    says: { ar: 'بنتي قصر نظرها يزيد كل فحص، والأخصائي فحصها اليوم', en: "My daughter's myopia keeps rising. A specialist saw her" } },
  { id: 'primary', level: 2, bg: 'kids_class', fx: 'kid_myopia', answer: 'triomyocare', close: ['viva', 'comfort', 'thin'],
    says: { ar: 'ولدي بالابتدائي، مقاسه يتغير كل سنة والأخصائي يتابعه', en: "My son's prescription shifts yearly. A specialist follows him" } },
  { id: 'more-than-board', level: 3, bg: 'kids_class', fx: 'kid_myopia', answer: 'triomyocare', close: ['viva', 'comfort', 'thin'],
    says: { ar: 'السبورة نص الموضوع، الأخصائي يبغى عدسة تناسب قصر نظره', en: 'Not just the board: his specialist wants a kids myopia lens' } },
];
