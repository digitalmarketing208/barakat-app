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

// Shared `close` lists for the 26 Dec 2026 customers. Plain readers can be made in VIVA, so it is never "wrong" for a near-only complaint.
const FAR = but('viva', DISTANCE, ['thin', 'transitions']);
const TIRED = but('comfort', SCREEN, AR, ALL_DAY);
const TIRED_NO_READERS = but('comfort', AR, ['gamers']);
const NIGHT = but('signia-drive', DISTANCE, AR, ALL_DAY, ['plus-drive', 'plus-sport']);
const NIGHT_NEAR_OK = but('signia-drive', DISTANCE, AR);
const DRIVE_FAR = but('signia-drive', DISTANCE, AR, ['thin', 'transitions']);
const DRIVE_READ = but('plus-drive', ALL_DAY, ['plus-sport']);
const DRIVE_READ_NIGHT = but('plus-drive', ALL_DAY, AR, ['plus-sport']);
const DESK = but('office', SCREEN, ALL_DAY, ['viva']);
const EVERY_DISTANCE = but('prisma', PROGRESSIVES, ['office', 'viva']);
const SWAY = but('prisma-id', PROGRESSIVES);
const WIDEST = but('camber', PROGRESSIVES);
const LONG_NEAR = but('plus-mobile', SCREEN, ALL_DAY, ['viva']);
const ACTIVE = but('plus-sport', ALL_DAY, ['plus-drive', 'plus-mobile', 'transitions', 'uvprotect']);
const OVERHEAD = but('plus-pilot', ALL_DAY, ['office', 'viva']);
const COATINGS = but('hmc', AR);
const COATINGS_L = but('lifelong', AR);
const BLUE = but('bluewall', SCREEN);
const UV = but('uvprotect', ['transitions', 'thin', 'bluewall']);
const UV_NO_TINT = but('uvprotect', ['thin', 'bluewall']);
const IN_OUT = ['uvprotect'];
const PLAY = but('gamers', SCREEN);
const KID = ['viva', 'comfort', 'thin'];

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

  // ---- Added 26 Dec 2026. Append only: the server replays rounds by index ----
  // VIVA: far is blurry, near is stated clear
  { id: 'flight-board', level: 1, bg: 'airport', fx: 'far_blur', answer: 'viva', close: FAR,
    says: { ar: 'بالمطار أصوّر لوحة الرحلات وأكبّرها، مع إن تذكرتي واضحة', en: 'At the airport I zoom in on the board. My ticket reads fine' } },
  { id: 'crowd-goal', level: 1, bg: 'stadium', fx: 'far_blur', answer: 'viva', close: FAR,
    says: { ar: 'بالملعب أعرف الهدف من صراخ الجمهور، بس جوالي واضح', en: 'At the match, the crowd tells me we scored. My phone is clear' } },
  { id: 'ask-score', level: 2, bg: 'tv_majlis', fx: 'far_blur', answer: 'viva', close: FAR,
    says: { ar: 'نتيجة المباراة بالتلفزيون أسأل عنها أخوي، والكتاب أقراه عادي', en: 'I ask my brother the score on TV, yet I read books just fine' } },
  { id: 'uni-notes', level: 2, bg: 'teacher_board', fx: 'far_blur', answer: 'viva', close: FAR,
    says: { ar: 'بالجامعة أنسخ من دفتر خويي، السبورة ضباب ودفتره واضح', en: "At uni the board is fog, so I copy my friend's clear notes" } },
  { id: 'wrong-aisle', level: 3, bg: 'supermarket', fx: 'far_blur', answer: 'viva', close: FAR,
    says: { ar: 'أدخل الممر الغلط كل مرة، اللوحات ضباب بس العلب بيدي واضحة', en: "Wrong aisle every time: far signs blur, labels in hand don't" } },
  { id: 'coach-signal', level: 3, bg: 'gym', fx: 'far_blur', answer: 'viva', close: FAR,
    says: { ar: 'المدرب يأشر من آخر النادي وأنا أخمّن، وساعتي أقراها زين', en: 'My coach signals across the gym and I guess. My watch is clear' } },
  // Signia Comfort: level 3 rules out reading glasses
  { id: 'cafe-study', level: 1, bg: 'coffee_shop', fx: 'screen_fatigue', answer: 'comfort', close: TIRED,
    says: { ar: 'أذاكر بالكوفي على اللابتوب، وعيوني تتعب قبل ما تبرد القهوة', en: 'Laptop study at a cafe: my eyes tire before my coffee cools' } },
  { id: 'dm-orders', level: 1, bg: 'phone', fx: 'screen_fatigue', answer: 'comfort', close: TIRED,
    says: { ar: 'أرد على زبايني من الجوال طول اليوم، وعيوني تعبت قبلي', en: 'I answer customers on my phone all day. My eyes tire first' } },
  { id: 'video-edit', level: 2, bg: 'laptop', fx: 'screen_fatigue', answer: 'comfort', close: TIRED,
    says: { ar: 'مونتاج فيديو من الصبح، وعيوني خلصت قبل المقطع', en: 'Editing video since morning. My eyes finished before the clip' } },
  { id: 'excel', level: 2, bg: 'office_desk', fx: 'screen_fatigue', answer: 'comfort', close: TIRED,
    says: { ar: 'جداول إكسل لين المغرب، وعيوني تطلب استئذان', en: 'Spreadsheets until sunset, and my eyes are asking to go home' } },
  { id: 'twenty-one', level: 3, bg: 'phone', fx: 'screen_fatigue', answer: 'comfort', close: TIRED_NO_READERS,
    says: { ar: 'عمري 21، الجوال يتعب عيوني وما أحتاج نظارة قراءة أبد', en: "I'm 21. My phone tires my eyes, and I don't need readers" } },
  { id: 'coder', level: 3, bg: 'coffee_shop', fx: 'screen_fatigue', answer: 'comfort', close: TIRED_NO_READERS,
    says: { ar: 'مبرمج بالثلاثين، الشاشة تتعب عيوني ونظارة القراءة ما احتجتها', en: "Coder, 30. Screens tire my eyes, but I've never needed readers" } },
  // Signia Drive: level 3 states that near vision is fine
  { id: 'jeddah-rain', level: 1, bg: 'night_rain', fx: 'night_glare', answer: 'signia-drive', close: NIGHT,
    says: { ar: 'مطر جدة بالليل، والشارع كله أنوار تسبح قدامي وأنا أسوق', en: "Driving in Jeddah's night rain, the street swims in lights" } },
  { id: 'night-orders', level: 1, bg: 'night_road', fx: 'night_glare', answer: 'signia-drive', close: NIGHT,
    says: { ar: 'أوصّل الطلبات بعد العشاء، ونور السيارات يغطي اللوحات', en: 'I deliver orders at night, and headlights drown out the signs' } },
  { id: 'whiskers', level: 2, bg: 'night_rain', fx: 'night_glare', answer: 'signia-drive', close: NIGHT,
    says: { ar: 'راجع من الكشتة وأنا اللي أسوق، مطر وكل لمبة طلع لها شوارب', en: "I'm driving home from camp in rain, and every light has whiskers" } },
  { id: 'makkah-road', level: 2, bg: 'night_road', fx: 'night_glare', answer: 'signia-drive', close: NIGHT,
    says: { ar: 'أسوق بأهلي لمكة بالليل، والنور اللي يقابلني يغلبني', en: 'Driving the family to Makkah at night, oncoming lights beat me' } },
  { id: 'rain-no-readers', level: 3, bg: 'night_rain', fx: 'night_glare', answer: 'signia-drive', close: NIGHT_NEAR_OK,
    says: { ar: 'أسوق بمطر الليل والأنوار تلمع، وأقرا كتبي بدون نظارة قراءة', en: 'I drive in night rain and glare, and read books without readers' } },
  { id: 'bus', level: 3, bg: 'day_road', fx: 'far_blur', answer: 'signia-drive', close: DRIVE_FAR,
    says: { ar: 'أسوق باص ليل ونهار، البعيد يبغى له عدسة والقريب عندي واضح', en: 'I drive a bus day and night. Far needs a lens, near is clear' } },
  // Prisma Plus Drive: driving + reading glasses
  { id: 'truck', level: 1, bg: 'day_road', fx: 'multi_distance', answer: 'plus-drive', close: DRIVE_READ,
    says: { ar: 'سوّاق شاحنة: الطريق واضح، والعداد يبغى له نظارة قراءة', en: 'Truck driver: the road is clear, the gauges need my readers' } },
  { id: 'wiper-switch', level: 1, bg: 'night_rain', fx: 'night_glare', answer: 'plus-drive', close: DRIVE_READ_NIGHT,
    says: { ar: 'مطر وأنا أسوق، وزر المسّاحات ما ألقاه بدون نظارة القراءة', en: 'Raining as I drive, and I need readers to find the wiper switch' } },
  { id: 'school-run', level: 2, bg: 'day_road', fx: 'multi_distance', answer: 'plus-drive', close: DRIVE_READ,
    says: { ar: 'أودّي العيال للمدرسة، ونظارة القراءة على خشمي عشان الملاحة', en: 'School run, with readers on my nose just to see the sat nav' } },
  { id: 'passengers', level: 2, bg: 'night_rain', fx: 'night_glare', answer: 'plus-drive', close: DRIVE_READ_NIGHT,
    says: { ar: 'أوصّل ركاب بليالي المطر، والخريطة ما تنقرا بدون نظارة قراءة', en: 'Driving passengers on rainy nights, I need readers for the map' } },
  { id: 'hospital-night', level: 3, bg: 'night_road', fx: 'night_glare', answer: 'plus-drive', close: DRIVE_READ_NIGHT,
    says: { ar: 'أسوق لدوام المستشفى بالليل، وعمري 47 والعداد له نظارة قراءة', en: "I'm a nurse, 47, driving to night shifts. Gauges need my readers" } },
  { id: 'site-to-site', level: 3, bg: 'day_road', fx: 'multi_distance', answer: 'plus-drive', close: DRIVE_READ,
    says: { ar: 'من موقع لموقع وأنا أسوق، وكل تنبيه بالطبلون له نظارة قراءة', en: 'I drive site to site, and each dashboard alert means readers on' } },
  // Signia Office: seated work, near and middle
  { id: 'tailor', level: 1, bg: 'workshop', fx: 'desk_mid_blur', answer: 'office', close: DESK,
    says: { ar: 'أنا خياط: نظارتي للإبرة بس، والباترون على الطاولة ضباب', en: "I'm a tailor: my readers do the needle, the pattern is a blur" } },
  { id: 'accountant', level: 1, bg: 'office_desk', fx: 'desk_mid_blur', answer: 'office', close: DESK,
    says: { ar: 'محاسب: نظارة للفاتورة ونظارة للشاشة، والمدير قدامي ضباب', en: 'Accountant: one pair for bills, one for screen, boss is a blur' } },
  { id: 'blueprints', level: 2, bg: 'workshop', fx: 'desk_mid_blur', answer: 'office', close: DESK,
    says: { ar: 'مخططات على طاولتي وشاشة قدامي، وأبدّل النظارات بينهم', en: 'Plans on my bench, a screen ahead, and glasses swapped between' } },
  { id: 'pharmacy-desk', level: 2, bg: 'office_desk', fx: 'desk_mid_blur', answer: 'office', close: DESK,
    says: { ar: 'بمكتب الصيدلية: وصفة وشاشة وعميل، ونظارتي للوصفة بس', en: 'Pharmacy desk: note, screen, customer. My readers do only one' } },
  { id: 'manager-50', level: 3, bg: 'meeting_room', fx: 'desk_mid_blur', answer: 'office', close: DESK,
    says: { ar: 'بالخمسين: أوراقي وشاشتي واللي قبالي، والسواقة لها نظارة ثانية', en: 'At 50: papers, screen, visitor. I have another pair for driving' } },
  { id: 'watch-repair', level: 3, bg: 'workshop', fx: 'desk_mid_blur', answer: 'office', close: DESK,
    says: { ar: 'أصلّح ساعات وعمري 48: قطعة بيدي وشاشة جنبي، وشغلي كله جالس', en: 'Watch repair at 48: part in hand, screen near, always seated' } },
  // Prisma: all distances, ordinary day
  { id: 'fish-bones', level: 1, bg: 'tv_majlis', fx: 'multi_distance', answer: 'prisma', close: EVERY_DISTANCE,
    says: { ar: 'غداء الجمعة: أشوف الأخبار بالتلفزيون، وما أشوف شوك السمك!', en: 'Friday lunch: I see the TV news, but not the bones in my fish!' } },
  { id: 'umrah-gate', level: 1, bg: 'airport', fx: 'multi_distance', answer: 'prisma', close: EVERY_DISTANCE,
    says: { ar: 'رايح عمرة: بوابة الرحلة أشوفها، والجواز أبعّده عشان أقراه', en: 'Off to Umrah: I see the gate, but hold my passport far to read' } },
  { id: 'expiry', level: 2, bg: 'supermarket', fx: 'multi_distance', answer: 'prisma', close: EVERY_DISTANCE,
    says: { ar: 'أشوف آخر الممر، وتاريخ الصلاحية أنادي له أحد يقراه', en: 'I see down the aisle, but call for help to read expiry dates' } },
  { id: 'cake-recipe', level: 2, bg: 'kitchen', fx: 'multi_distance', answer: 'prisma', close: EVERY_DISTANCE,
    says: { ar: 'وصفة الكيكة ضباب، بس شقاوة العيال بآخر الصالة أشوفها!', en: 'The cake recipe is fog, but mischief across the room? I see it' } },
  { id: 'wall-menu', level: 3, bg: 'coffee_shop', fx: 'multi_distance', answer: 'prisma', close: EVERY_DISTANCE,
    says: { ar: 'منيو الجدار واضح والفاتورة ضباب، وأبغى نظارة متوازنة ليومي', en: 'Wall menu clear, bill a blur. I want one balanced everyday pair' } },
  { id: 'sugar-tea', level: 3, bg: 'desert_camp', fx: 'multi_distance', answer: 'prisma', close: EVERY_DISTANCE,
    says: { ar: 'أشوف نار المخيم الثاني، وكتابة علبة الشاي لا! أبغى وحدة للكل', en: "I see the next camp's fire, not the tea label. One pair for all" } },
  // Prisma ID: already in progressives, sways in motion
  { id: 'trolley', level: 1, bg: 'supermarket', fx: 'swim_motion', answer: 'prisma-id', close: SWAY,
    says: { ar: 'بنظارتي متعددة البؤر، أدف العربة والرفوف تتمايل معي', en: 'In my progressives, I push the trolley and the shelves sway' } },
  { id: 'late-flight', level: 1, bg: 'airport', fx: 'swim_motion', answer: 'prisma-id', close: SWAY,
    says: { ar: 'متأخر على الرحلة، أركض بمتعددة البؤر والمطار يتموّج حولي', en: 'Late for my flight in progressives: I run, the airport ripples' } },
  { id: 'turn-to-class', level: 2, bg: 'teacher_board', fx: 'swim_motion', answer: 'prisma-id', close: SWAY,
    says: { ar: 'أدرّس بمتعددة البؤر، ألتفت من السبورة والفصل يتموّج', en: 'I teach in progressives. I turn from the board, the class sways' } },
  { id: 'treadmill', level: 2, bg: 'gym', fx: 'swim_motion', answer: 'prisma-id', close: SWAY,
    says: { ar: 'على سير المشي بمتعددة البؤر، كأني أمشي على قارب', en: 'On the treadmill in my progressives, I could be on a boat' } },
  { id: 'between-rows', level: 3, bg: 'teacher_board', fx: 'swim_motion', answer: 'prisma-id', close: SWAY,
    says: { ar: 'متعددة البؤر واضحة، بس إذا مشيت بين الطلاب تمايل كل شي', en: 'My progressives are sharp, but as I walk the rows, things sway' } },
  { id: 'trolley-turn', level: 3, bg: 'supermarket', fx: 'swim_motion', answer: 'prisma-id', close: SWAY,
    says: { ar: 'القريب والبعيد واضحين بنظارتي، بس ألف بالعربة وتلف الرفوف', en: 'My pair does near and far, but I turn my trolley and shelves sway' } },
  // Camber: personalized, widest
  { id: 'top-tv', level: 1, bg: 'tv_majlis', fx: 'multi_distance', answer: 'camber', close: WIDEST,
    says: { ar: 'أبغى أعلى فئة متعددة بؤر، للتلفزيون والضيوف بمجال أوسع', en: 'Your top progressives, please: a wider view for TV and guests' } },
  { id: 'my-face', level: 1, bg: 'mirror_face', fx: 'multi_distance', answer: 'camber', close: WIDEST,
    says: { ar: 'أبغى متعددة بؤر مفصّلة على وجهي، مو مقاس واحد للكل', en: 'Progressives made for my face, please, not one size for all' } },
  { id: 'wide-class', level: 2, bg: 'teacher_board', fx: 'multi_distance', answer: 'camber', close: WIDEST,
    says: { ar: 'السبورة والطلاب والدفتر: أبغى متعددة بؤر بأوسع مجال', en: 'Board, students, notebook: I want your widest progressives' } },
  { id: 'line-ends', level: 2, bg: 'book_reading', fx: 'multi_distance', answer: 'camber', close: WIDEST,
    says: { ar: 'متعددة البؤر حقتي تضيّق السطر من الجنب، وأبغى مجال أوسع', en: 'My progressives cut off the ends of lines. I want a wider view' } },
  { id: 'second-pair', level: 3, bg: 'coffee_shop', fx: 'multi_distance', answer: 'camber', close: WIDEST,
    says: { ar: 'لبست متعددة بؤر عادية، والحين أبغى وحدة بقياساتي أنا', en: "I've worn standard progressives. Now I want my own measurements" } },
  { id: 'frequent-flyer', level: 3, bg: 'airport', fx: 'multi_distance', answer: 'camber', close: WIDEST,
    says: { ar: 'سفر كل أسبوع، وأبغى متعددة بؤر من فئتكم الأعلى وعلى قياساتي', en: 'Flying weekly, I want top-tier progressives measured for me' } },
  // Prisma Plus Mobile: phone, tablet or long reading, needs readers
  { id: 'novels', level: 1, bg: 'book_reading', fx: 'near_blur', answer: 'plus-mobile', close: LONG_NEAR,
    says: { ar: 'أقرا روايات بالساعات، وإذا ضاعت نظارة القراءة ضاعت القصة', en: 'I read novels for hours. Lose my readers and I lose the plot' } },
  { id: 'dough', level: 1, bg: 'kitchen', fx: 'near_blur', answer: 'plus-mobile', close: LONG_NEAR,
    says: { ar: 'وصفاتي كلها بالجوال، يدي عجين ونظارة القراءة مدري وينها', en: 'All my recipes are on my phone. Hands in dough, readers missing' } },
  { id: 'grandkids', level: 2, bg: 'phone', fx: 'near_blur', answer: 'plus-mobile', close: LONG_NEAR,
    says: { ar: 'أحفادي يرسلون صور طول اليوم، وكل صورة لها نظارة القراءة', en: 'My grandkids send photos all day. Each one needs my readers' } },
  { id: 'news-tablet', level: 2, bg: 'book_reading', fx: 'near_blur', answer: 'plus-mobile', close: LONG_NEAR,
    says: { ar: 'الصبح تابلت والعصر كتاب، ونظارة القراءة ما تنزل من وجهي', en: 'Tablet mornings, book afternoons, and my readers never come off' } },
  { id: 'phone-shop', level: 3, bg: 'phone', fx: 'near_blur', answer: 'plus-mobile', close: LONG_NEAR,
    says: { ar: 'متجري بالجوال: ألبس نظارة القراءة للطلب وأفصخها للزبون', en: 'I run my shop by phone: readers on for orders, off for people' } },
  { id: 'who-came-in', level: 3, bg: 'book_reading', fx: 'near_blur', answer: 'plus-mobile', close: LONG_NEAR,
    says: { ar: 'أقرا بالساعات بنظارة القراءة، وأرفع راسي وما أعرف مين دخل', en: "Hours in my readers, then I look up and can't tell who came in" } },
  // Prisma Plus Sport: moving outdoors, needs readers
  { id: 'referee', level: 1, bg: 'stadium', fx: 'sport_wide', answer: 'plus-sport', close: ACTIVE,
    says: { ar: 'أحكّم مباريات الحي: الملعب واضح، والساعة لها نظارة قراءة', en: 'I referee local games: the pitch is clear, my watch needs readers' } },
  { id: 'juniors', level: 1, bg: 'sport_field', fx: 'sport_wide', answer: 'plus-sport', close: ACTIVE,
    says: { ar: 'أدرّب أشبال وأركض معهم، وورقة الخطة تبغى نظارة قراءة', en: 'I coach juniors and run along, but the game plan needs readers' } },
  { id: 'dawn-steps', level: 2, bg: 'beach', fx: 'sport_wide', answer: 'plus-sport', close: ACTIVE,
    says: { ar: 'كل فجر أمشي ع البحر، وعداد الخطوات يبغى له نظارة قراءة', en: 'Beach walk every dawn, but my step counter needs my readers' } },
  { id: 'aseer-bike', level: 2, bg: 'sport_field', fx: 'sport_wide', answer: 'plus-sport', close: ACTIVE,
    says: { ar: 'بالدراجة بين جبال عسير، وعداد السرعة ما يبان بدون قراءة', en: 'Cycling the Aseer mountains, I need readers for my bike computer' } },
  { id: 'pitchside', level: 3, bg: 'stadium', fx: 'sport_wide', answer: 'plus-sport', close: ACTIVE,
    says: { ar: 'أصوّر المباريات وأنا أركض، وإعدادات الكاميرا بنظارة القراءة', en: 'I shoot matches on the run, then need readers for camera settings' } },
  { id: 'soudah', level: 3, bg: 'sport_field', fx: 'sport_wide', answer: 'plus-sport', close: ACTIVE,
    says: { ar: 'هايكنق بالسودة: أبغى البعيد واسع وأنا أتحرك، ومعه القراءة', en: 'Hiking Al Soudah: I want a wide far view on the move, plus reading' } },
  // Prisma Plus Pilot: near work above eye level
  { id: 'spices', level: 1, bg: 'kitchen', fx: 'near_blur', answer: 'plus-pilot', close: OVERHEAD,
    says: { ar: 'البهارات برف فوق راسي، وعشان أقراها ترجع رقبتي ورا', en: 'My spices sit just overhead. To read them, I tip my head back' } },
  { id: 'car-lift', level: 1, bg: 'workshop', fx: 'near_blur', answer: 'plus-pilot', close: OVERHEAD,
    says: { ar: 'ميكانيكي تحت الرافعة، والقطع اللي فوقي يبغى لها نظارة قراءة', en: 'Mechanic under the lift: I need readers for the parts overhead' } },
  { id: 'top-stock', level: 2, bg: 'supermarket', fx: 'near_blur', answer: 'plus-pilot', close: OVERHEAD,
    says: { ar: 'أرتّب الرفوف العالية، وكل ملصق فوقي أميّل له راسي كله', en: 'I stock top shelves and tip my head back for each label above' } },
  { id: 'co-pilot', level: 2, bg: 'cockpit', fx: 'near_blur', answer: 'plus-pilot', close: OVERHEAD,
    says: { ar: 'مساعد طيار: مفاتيح السقف قريبة، وما تنقرا إلا وراسي ورا', en: 'Co-pilot: ceiling switches are close, but I lean back to read' } },
  { id: 'electrician', level: 3, bg: 'workshop', fx: 'near_blur', answer: 'plus-pilot', close: OVERHEAD,
    says: { ar: 'كهربائي: الأسلاك فوق راسي، ومتعددة البؤر حقتي تقرا تحت بس', en: 'Electrician: wires are overhead, but my progressives read low' } },
  { id: 'pharmacy-shelf', level: 3, bg: 'supermarket', fx: 'near_blur', answer: 'plus-pilot', close: OVERHEAD,
    says: { ar: 'بالصيدلية العلب فوق مستوى نظري، ومكان القراءة بعدستي تحت', en: 'Pharmacy boxes sit above my eyes, my reading zone sits below' } },
  // HMC: reflections only
  { id: 'match-in-lens', level: 1, bg: 'tv_majlis', fx: 'reflections', answer: 'hmc', close: COATINGS,
    says: { ar: 'العيال يتابعون المباراة من انعكاسها على نظارتي!', en: 'The kids can follow the match in the reflection on my glasses!' } },
  { id: 'wedding', level: 1, bg: 'photo_selfie', fx: 'reflections', answer: 'hmc', close: COATINGS,
    says: { ar: 'صور زواجي حلوة، بس لمعة الإضاءة على نظارتي غطت عيوني', en: 'Lovely wedding photos, but light shining on my lenses hid my eyes' } },
  { id: 'campfire', level: 2, bg: 'desert_camp', fx: 'reflections', answer: 'hmc', close: COATINGS,
    says: { ar: 'حول شبّة النار، ولمعتها على عدستي أقوى من النار نفسها', en: 'Round the campfire, the shine on my lenses outdoes the fire' } },
  { id: 'class-light', level: 2, bg: 'teacher_board', fx: 'reflections', answer: 'hmc', close: COATINGS,
    says: { ar: 'كل ما لفيت على السبورة، لمبة الفصل تلمع على عدستي', en: 'Each time I face the board, the class light shines on my lens' } },
  { id: 'reading-lamp', level: 3, bg: 'book_reading', fx: 'reflections', answer: 'hmc', close: COATINGS,
    says: { ar: 'الأبجورة تنعكس على عدستي وأنا أقرا، مع إنها نظيفة وجديدة', en: 'My lamp reflects on my lenses as I read, though they are clean' } },
  { id: 'ring-light', level: 3, bg: 'photo_selfie', fx: 'reflections', answer: 'hmc', close: COATINGS,
    says: { ar: 'أصوّر محتوى، والرنق لايت دائرتين على نظارتي وهي نظيفة', en: 'I film content: my ring light is two circles on spotless lenses' } },
  // BlueWall: asks for a blue-light filter on daily glasses
  { id: 'cafe-office', level: 1, bg: 'coffee_shop', fx: 'screen_blue', answer: 'bluewall', close: BLUE,
    says: { ar: 'دوامي من الكوفي، وأبغى نظارتي اليومية بفلتر ضوء أزرق', en: 'I work from cafes. A blue-light filter on my daily glasses?' } },
  { id: 'two-monitors', level: 1, bg: 'office_desk', fx: 'screen_blue', answer: 'bluewall', close: BLUE,
    says: { ar: 'على مكتبي شاشتين، وأبغى طبقة تخفف الضوء الأزرق', en: 'Two monitors on my desk. I want a coating to reduce blue light' } },
  { id: 'online-class', level: 2, bg: 'laptop', fx: 'screen_blue', answer: 'bluewall', close: BLUE,
    says: { ar: 'محاضراتي أونلاين، وأبغى فلتر ضوء أزرق بدون عدسة برتقالية', en: 'Online lectures. I want a blue-light filter, not an orange lens' } },
  { id: 'designer', level: 2, bg: 'phone', fx: 'screen_blue', answer: 'bluewall', close: BLUE,
    says: { ar: 'أصمّم من الجوال والتابلت، وودي بطبقة للضوء الأزرق', en: 'I design on phone and tablet. A blue-light coating would be nice' } },
  { id: 'only-missing', level: 3, bg: 'coffee_shop', fx: 'screen_blue', answer: 'bluewall', close: BLUE,
    says: { ar: 'نظارتي مقاسها تمام، ناقصها طبقة للضوء الأزرق وقت اللابتوب', en: 'My prescription is fine. It just lacks a blue-light coating' } },
  { id: 'same-lens', level: 3, bg: 'phone', fx: 'screen_blue', answer: 'bluewall', close: BLUE,
    says: { ar: 'لا تغيّر نوع عدستي، بس زد طبقة تخفف الضوء الأزرق من الجوال', en: 'Keep my lens type. Just add a coating for blue light from my phone' } },
  // UVProtect: UV filter; level 3 rules out darkening
  { id: 'afternoon-match', level: 1, bg: 'stadium', fx: 'sun_uv', answer: 'uvprotect', close: UV,
    says: { ar: 'مباراة العصر والشمس بوجهي، أبغى فلتر UV على نظارتي', en: 'Afternoon match, sun in my face. A UV filter on my glasses?' } },
  { id: 'site-engineer', level: 1, bg: 'street_sun', fx: 'sun_uv', answer: 'uvprotect', close: UV,
    says: { ar: 'مهندس وموقعي كله شمس، ودي نظارتي الطبية بفلتر UV', en: "Engineer on a sunny site. I'd like a UV filter on my own pair" } },
  { id: 'morning-track', level: 2, bg: 'sport_field', fx: 'sun_uv', answer: 'uvprotect', close: UV,
    says: { ar: 'كل ضحى أمشي بمضمار الحي، وودي بفلتر UV على العدسة', en: 'I walk the local track in the sun and want a UV filter on my lens' } },
  { id: 'umrah-noon', level: 2, bg: 'street_sun', fx: 'sun_uv', answer: 'uvprotect', close: UV,
    says: { ar: 'عمرتنا بعز الظهر، وأبغى فلتر UV على نظارتي قبل السفر', en: 'Umrah in the midday sun. Can I get a UV filter before we go?' } },
  { id: 'coach-clear', level: 3, bg: 'sport_field', fx: 'sun_uv', answer: 'uvprotect', close: UV_NO_TINT,
    says: { ar: 'أدرّب بالشمس، أبغى فلتر UV وعدسة تبقى شفافة ما تغمق', en: 'I coach in the sun. UV filter, please, but the lens stays clear' } },
  { id: 'stands-clear', level: 3, bg: 'stadium', fx: 'sun_uv', answer: 'uvprotect', close: UV_NO_TINT,
    says: { ar: 'للمدرجات أبغى فلتر UV، بس ما أبغاها تغمق وتخرب صوري', en: 'UV filter for the stands, but no darkening. I want clear photos' } },
  // LifeLong: prints, dust, scratches
  { id: 'home-baker', level: 1, bg: 'kitchen', fx: 'smudge_scratch', answer: 'lifelong', close: COATINGS_L,
    says: { ar: 'حلويات البيت شغلي، ونظارتي نصها طحين ونصها بصمات', en: 'Home baker: my glasses are half flour, half fingerprints' } },
  { id: 'camp-wind', level: 1, bg: 'desert_camp', fx: 'smudge_scratch', answer: 'lifelong', close: COATINGS_L,
    says: { ar: 'هبّت علينا بالبر، ونظارتي صارت كلها غبار', en: 'The wind hit our desert camp, and my glasses are all dust' } },
  { id: 'carpenter', level: 2, bg: 'workshop', fx: 'smudge_scratch', answer: 'lifelong', close: COATINGS_L,
    says: { ar: 'نجّار، والغبار على نظارتي أكثر من اللي على الخشب', en: 'Carpenter: there is more dust on my glasses than on the wood' } },
  { id: 'between-sets', level: 2, bg: 'gym', fx: 'smudge_scratch', answer: 'lifelong', close: COATINGS_L,
    says: { ar: 'بين كل تمرين وتمرين أمسح بصمات نظارتي، صار تمرين ثاني', en: "I wipe prints off my glasses between sets. That's a workout too" } },
  { id: 'keys-pocket', level: 3, bg: 'workshop', fx: 'smudge_scratch', answer: 'lifelong', close: COATINGS_L,
    says: { ar: 'نظارتي بالجيب مع المفاتيح والعدة، وكل أسبوع خدش جديد', en: 'My glasses share a pocket with keys and tools. Scratches weekly' } },
  { id: 'sandstorm', level: 3, bg: 'street_sun', fx: 'smudge_scratch', answer: 'lifelong', close: COATINGS_L,
    says: { ar: 'عاصفة غبار: تلثمت بالشماغ، والعدسة هي اللي أكلت الغبار', en: 'Dust storm: shemagh over my face, and my lenses took it all' } },
  { id: 'ash', level: 3, bg: 'desert_camp', fx: 'smudge_scratch', answer: 'lifelong', close: COATINGS_L,
    says: { ar: 'أنا مسؤول القهوة بالكشتة، ونظارتي رماد وبصمات طول الليل', en: 'I make the camp coffee, so my glasses are ash and prints all night' } },
  // Thinner lenses: strong prescription, thick or heavy
  { id: 'gym-mirror', level: 1, bg: 'gym', fx: 'thick_edges', answer: 'thin', close: [],
    says: { ar: 'بمراية النادي تبان سماكة عدستي قبل عضلاتي', en: 'In the gym mirror, my thick lenses show up before my muscles' } },
  { id: 'bride', level: 1, bg: 'photo_selfie', fx: 'thick_edges', answer: 'thin', close: [],
    says: { ar: 'زواجي قريب، وعدستي السميكة طالعة بكل صورة تجربة', en: 'My wedding is near, and thick lenses show in every test photo' } },
  { id: 'slim-frame', level: 2, bg: 'mirror_face', fx: 'thick_edges', answer: 'thin', close: [],
    says: { ar: 'اخترت إطار ناعم، وطلعت العدسة أسمك منه بمرتين', en: 'I picked a slim frame, and the lenses came out twice as thick' } },
  { id: 'jump', level: 2, bg: 'gym', fx: 'thick_edges', answer: 'thin', close: [],
    says: { ar: 'مع كل نطة تنزل نظارتي، مقاسي عالي والعدسة ثقيلة', en: 'Each jump, my glasses slide: strong prescription, heavy lenses' } },
  { id: 'over-six', level: 3, bg: 'office_desk', fx: 'thick_edges', answer: 'thin', close: [],
    says: { ar: 'مقاسي فوق الست، وثقل النظارة يترك علامة على خشمي', en: 'My prescription is over 6, and the weight marks my nose' } },
  { id: 'same-frame', level: 3, bg: 'mirror_face', fx: 'thick_edges', answer: 'thin', close: [],
    says: { ar: 'نفس مقاسي العالي ونفس الإطار، بس بدون هالحواف السميكة', en: 'Same strong prescription, same frame, minus these thick edges' } },
  // Transitions: in and out with one pair
  { id: 'terrace', level: 1, bg: 'coffee_shop', fx: 'sun_dark_change', answer: 'transitions', close: IN_OUT,
    says: { ar: 'داخل الكوفي أبغاها شفافة، وبالجلسة الخارجية تغمق لحالها', en: 'Clear inside the cafe, darker by itself on the terrace, please' } },
  { id: 'arrivals', level: 1, bg: 'airport', fx: 'sun_dark_change', answer: 'transitions', close: IN_OUT,
    says: { ar: 'من صالة المطار للشمس برا، وأبغى نظارة وحدة للثنتين', en: 'From the terminal into bright sun, I want one pair for both' } },
  { id: 'door-to-door', level: 2, bg: 'street_sun', fx: 'sun_dark_change', answer: 'transitions', close: IN_OUT,
    says: { ar: 'أوصّل الطلبات مشي: مدخل عمارة ثم شمس، وكل مرة أبدّل نظارة', en: 'Courier on foot: lobby, sun, lobby, sun, swapping pairs each time' } },
  { id: 'forgot-shades', level: 2, bg: 'airport', fx: 'sun_dark_change', answer: 'transitions', close: IN_OUT,
    says: { ar: 'أنسى الشمسية بكل سفرة، ودي الطبية تغمق لحالها بالشمس', en: 'I forget my shades every trip. Can my own pair darken in the sun?' } },
  { id: 'cold-coffee', level: 3, bg: 'coffee_shop', fx: 'sun_dark_change', answer: 'transitions', close: IN_OUT,
    says: { ar: 'بين الطاولة والجلسة برا أبدّل نظارتين، والقهوة بردت', en: 'Indoor table, sunny terrace: two pairs to swap, one cold coffee' } },
  { id: 'shop-door', level: 3, bg: 'market_walk', fx: 'sun_dark_change', answer: 'transitions', close: IN_OUT,
    says: { ar: 'محلي على الشارع: ظل داخل وشمس برا، وأبغى عدسة تتغير معي', en: 'My shop: shade inside, sun outside. I want a lens that adapts' } },
  // Gamers lens: long gaming sessions
  { id: 'majlis-cup', level: 1, bg: 'tv_majlis', fx: 'screen_blue', answer: 'gamers', close: PLAY,
    says: { ar: 'بطولة ألعاب بالمجلس على الشاشة الكبيرة، ونلعب للفجر', en: 'Console cup in the majlis: big screen, and we play until dawn' } },
  { id: 'last-game', level: 1, bg: 'gaming', fx: 'screen_blue', answer: 'gamers', close: PLAY,
    says: { ar: 'قلت آخر قيم قبل ساعتين، والشاشة للحين تسطع بوجهي', en: 'I said last game two hours ago, and the screen still glares' } },
  { id: 'laptop-game', level: 2, bg: 'laptop', fx: 'screen_blue', answer: 'gamers', close: PLAY,
    says: { ar: 'لعبي كله على اللابتوب بالليل، وأبغى نظارة مخصصة للألعاب', en: 'I game on my laptop every night and want glasses made for it' } },
  { id: 'mobile-game', level: 2, bg: 'phone', fx: 'screen_blue', answer: 'gamers', close: PLAY,
    says: { ar: 'ألعاب الجوال تسهّرني، أبغى عدسة لجلسات اللعب الطويلة', en: 'Mobile games keep me up. I want a lens for long gaming sessions' } },
  { id: 'tournament', level: 3, bg: 'gaming', fx: 'screen_blue', answer: 'gamers', close: PLAY,
    says: { ar: 'أتدرب لبطولة، وأبغى العدسة البرتقالية لساعات اللعب', en: 'Training for a tournament. I want the orange lens for long play' } },
  { id: 'dad-player', level: 3, bg: 'tv_majlis', fx: 'screen_blue', answer: 'gamers', close: PLAY,
    says: { ar: 'ألعب مع عيالي على التلفزيون بالساعات، والعدسة الملونة عادي', en: 'Hours of console games with my kids. A tinted lens is fine by me' } },
  // TrioMyoCare: a child, after a specialist's assessment
  { id: 'near-tv', level: 1, bg: 'tv_majlis', fx: 'kid_myopia', answer: 'triomyocare', close: KID,
    says: { ar: 'بنتي تلصق بالتلفزيون، والأخصائي فحصها وقال قصر نظر', en: 'My girl sits right by the TV. A specialist found myopia' } },
  { id: 'front-row', level: 1, bg: 'kids_class', fx: 'kid_myopia', answer: 'triomyocare', close: KID,
    says: { ar: 'المعلمة نقلت ولدي لأول صف، والأخصائي أكد قصر نظره', en: 'Teacher moved my son up front. A specialist confirmed myopia' } },
  { id: 'missed-ball', level: 2, bg: 'sport_field', fx: 'kid_myopia', answer: 'triomyocare', close: KID,
    says: { ar: 'ولدي تفوته الكورة من بعيد، والأخصائي يتابع قصر نظره', en: 'My boy misses far balls. A specialist is following his myopia' } },
  { id: 'granddaughter', level: 2, bg: 'tv_majlis', fx: 'kid_myopia', answer: 'triomyocare', close: KID,
    says: { ar: 'حفيدتي قصر نظرها يزيد، والأخصائي وصّى بعدسة للأطفال', en: "My granddaughter's myopia is rising. Her specialist said kids lens" } },
  { id: 'twins', level: 3, bg: 'kids_class', fx: 'kid_myopia', answer: 'triomyocare', close: KID,
    says: { ar: 'عندي توأم: واحد نظره تمام، والثاني الأخصائي يتابع قصر نظره', en: "My twins: one sees fine, a specialist follows the other's myopia" } },
  { id: 'goalkeeper', level: 3, bg: 'sport_field', fx: 'kid_myopia', answer: 'triomyocare', close: KID,
    says: { ar: 'ولدي حارس البراعم، والأخصائي يبغى له عدسة لقصر نظر الأطفال', en: "My little goalkeeper's specialist wants a kids myopia lens" } },
];
