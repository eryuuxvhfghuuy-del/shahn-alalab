/* ==========================================================================
   شحن الالعاب — Application Logic (Vanilla JS)
   Includes: Rewarded Ad Simulator, Points Wallet, Daily Streak, Challenge,
   12 Games Catalog, Redemption Flow & Receipts, Persistent LocalStorage
   ========================================================================== */

/**
 * إعدادات ربط الإعلانات وبوابة الشحن الحقيقية (للمطور / صاحب الموقع)
 * استبدل القيم أدناه عند الانتقال من الوضع التجريبي إلى الإنتاج مع خادم خلفي.
 */
window.SHAHN_AD_CONFIG = {
  mode: 'demo', // 'demo' أو 'live'
  adNetwork: 'custom', // مثال: 'adsense', 'admob', 'monetag', 'unity'
  dailyAdLimit: 20,
  challengeTarget: 5,
  challengeReward: 150,
  dailyBonusBase: 100,
  apiEndpoints: {
    verifyAdReward: '/api/ads/verify', // POST: يتحقق من السيرفر ويمنح النقاط
    submitOrder: '/api/orders/redeem', // POST: يخصم النقاط ويرسل الطلب لمزود الشحن
    fetchProfile: '/api/user/wallet'   // GET: يجلب رصيد النقاط وسجل العمليات
  }
};

const STORAGE_KEY = 'shahn_alalab_state_v1';

// Helper for crisp inline SVG game artwork (matches obsidian/amber/teal theme)
function svgArt(bgA, bgB, accent, innerMarkup) {
  return `
    <svg viewBox="0 0 400 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
      <defs>
        <linearGradient id="bg-${accent.replace('#','')}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bgA}"/>
          <stop offset="100%" stop-color="${bgB}"/>
        </linearGradient>
        <radialGradient id="glow-${accent.replace('#','')}" cx="50%" cy="46%" r="52%">
          <stop offset="0%" stop-color="${accent}" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="400" height="300" fill="url(#bg-${accent.replace('#','')})"/>
      <circle cx="200" cy="145" r="130" fill="url(#glow-${accent.replace('#','')})"/>
      <circle cx="200" cy="150" r="88" fill="none" stroke="${accent}" stroke-opacity="0.22" stroke-width="2"/>
      ${innerMarkup}
    </svg>
  `;
}

// Games Catalog (12 popular games & digital cards)
const GAMES = [
  {
    id: 'pubg',
    name: 'ببجي موبايل',
    enName: 'PUBG Mobile',
    category: 'br',
    categoryLabel: 'باتل رويال',
    currency: 'شدات UC',
    image: 'assets/pubg.jpg',
    idLabel: 'معرّف اللاعب (Player ID)',
    idPlaceholder: 'مثال: 5123456789',
    idRegex: /^\d{7,12}$/,
    idError: 'أدخل معرّف ببجي صحيح مكوّن من 7 إلى 12 رقماً.',
    delivery: 'فوري خلال 1–5 دقائق',
    requiresRegion: false,
    packages: [
      { id: 'pubg-60', amount: '60 شدة UC', bonus: 'بداية سريعة', points: 300 },
      { id: 'pubg-325', amount: '325 شدة UC', bonus: '+25 شدة إضافية', points: 1400 },
      { id: 'pubg-660', amount: '660 شدة UC', bonus: 'الأكثر طلباً', points: 2650 },
      { id: 'pubg-1800', amount: '1,800 شدة UC', bonus: 'توفير 20%', points: 6400 }
    ]
  },
  {
    id: 'freefire',
    name: 'فري فاير',
    enName: 'Free Fire',
    category: 'br',
    categoryLabel: 'باتل رويال',
    currency: 'جواهر Diamonds',
    image: 'assets/freefire.jpg',
    idLabel: 'معرّف اللاعب (UID)',
    idPlaceholder: 'مثال: 1987654321',
    idRegex: /^\d{7,12}$/,
    idError: 'أدخل معرّف فري فاير صحيح مكوّن من 7 إلى 12 رقماً.',
    delivery: 'فوري خلال دقائق',
    requiresRegion: false,
    packages: [
      { id: 'ff-100', amount: '100 جوهرة', bonus: '+10 هدية', points: 300 },
      { id: 'ff-310', amount: '310 جوهرة', bonus: '+31 هدية', points: 850 },
      { id: 'ff-520', amount: '520 جوهرة', bonus: 'الأكثر مبيعاً', points: 1350 },
      { id: 'ff-1060', amount: '1,060 جوهرة', bonus: 'توفير 18%', points: 2550 }
    ]
  },
  {
    id: 'roblox',
    name: 'روبلكس',
    enName: 'Roblox',
    category: 'sandbox',
    categoryLabel: 'عالم مفتوح',
    currency: 'روبوكس Robux',
    image: 'assets/roblox.jpg',
    idLabel: 'اسم المستخدم (Username)',
    idPlaceholder: 'مثال: PlayerPro_99',
    idRegex: /^[A-Za-z0-9_]{3,20}$/,
    idError: 'أدخل اسم مستخدم روبلكس صحيح (3 إلى 20 حرفاً أو رقماً).',
    delivery: 'خلال 5–15 دقيقة',
    requiresRegion: false,
    packages: [
      { id: 'rbx-80', amount: '80 روبوكس', bonus: 'باقة سريعة', points: 350 },
      { id: 'rbx-400', amount: '400 روبوكس', bonus: 'شائع', points: 1450 },
      { id: 'rbx-800', amount: '800 روبوكس', bonus: 'الأفضل قيمة', points: 2700 },
      { id: 'rbx-1700', amount: '1,700 روبوكس', bonus: 'باقة المحترفين', points: 5400 }
    ]
  },
  {
    id: 'codm',
    name: 'كول أوف ديوتي موبايل',
    enName: 'Call of Duty Mobile',
    category: 'action',
    categoryLabel: 'أكشن وشوتر',
    currency: 'نقاط CP',
    image: 'assets/codm.jpg',
    idLabel: 'معرّف اللاعب (OpenID / UID)',
    idPlaceholder: 'مثال: 6812345678901234',
    idRegex: /^\d{8,19}$/,
    idError: 'أدخل معرّف كول أوف ديوتي صحيح (أرقام فقط).',
    delivery: 'فوري خلال 1–10 دقائق',
    requiresRegion: false,
    packages: [
      { id: 'cod-80', amount: '80 نقطة CP', bonus: 'بداية سريعة', points: 320 },
      { id: 'cod-420', amount: '420 نقطة CP', bonus: '+20 هدية', points: 1450 },
      { id: 'cod-880', amount: '880 نقطة CP', bonus: 'باتل باس', points: 2800 },
      { id: 'cod-2400', amount: '2,400 نقطة CP', bonus: 'توفير 15%', points: 6900 }
    ]
  },
  {
    id: 'fcmobile',
    name: 'إف سي موبايل',
    enName: 'EA FC Mobile',
    category: 'strategy',
    categoryLabel: 'رياضة',
    currency: 'نقاط FC Points',
    image: 'assets/fcmobile.jpg',
    idLabel: 'معرّف اللاعب (UID)',
    idPlaceholder: 'مثال: 94128374650',
    idRegex: /^\d{8,16}$/,
    idError: 'أدخل معرّف إف سي موبايل صحيح مكوّن من أرقام فقط.',
    delivery: 'فوري خلال دقائق',
    requiresRegion: false,
    packages: [
      { id: 'fc-100', amount: '100 نقطة FC', bonus: 'باقة البداية', points: 350 },
      { id: 'fc-520', amount: '520 نقطة FC', bonus: 'الأكثر طلباً', points: 1600 },
      { id: 'fc-1070', amount: '1,070 نقطة FC', bonus: '+70 إضافية', points: 3100 },
      { id: 'fc-2200', amount: '2,200 نقطة FC', bonus: 'باقة الأبطال', points: 6000 }
    ]
  },
  {
    id: 'mlbb',
    name: 'موبايل ليجندز',
    enName: 'Mobile Legends',
    category: 'action',
    categoryLabel: 'أكشن وMOBA',
    currency: 'جواهر Diamonds',
    svg: svgArt('#101c2c', '#090e14', '#14b8a6', `
      <polygon points="200,56 262,148 200,242 138,148" fill="#14b8a6" fill-opacity="0.22" stroke="#2dd4bf" stroke-width="4"/>
      <polygon points="200,82 238,148 200,214 162,148" fill="#14b8a6" fill-opacity="0.55"/>
      <line x1="126" y1="224" x2="274" y2="76" stroke="#f0b429" stroke-width="8" stroke-linecap="round"/>
      <line x1="158" y1="210" x2="188" y2="180" stroke="#fde68a" stroke-width="5" stroke-linecap="round"/>
      <circle cx="200" cy="148" r="10" fill="#fef08a"/>
    `),
    idLabel: 'معرّف اللاعب (User ID)',
    idPlaceholder: 'مثال: 123456789',
    idRegex: /^\d{6,12}$/,
    idError: 'أدخل معرّف موبايل ليجندز صحيح (6 إلى 12 رقماً).',
    delivery: 'فوري خلال دقائق',
    requiresRegion: true,
    regions: ['السيرفر العالمي', 'الشرق الأوسط', 'أوروبا', 'جنوب شرق آسيا'],
    packages: [
      { id: 'ml-86', amount: '86 جوهرة', bonus: 'بداية سريعة', points: 340 },
      { id: 'ml-172', amount: '172 جوهرة', bonus: 'مناسب للفعاليات', points: 650 },
      { id: 'ml-344', amount: '344 جوهرة', bonus: 'الأكثر مبيعاً', points: 1250 },
      { id: 'ml-706', amount: '706 جوهرة', bonus: 'توفير 16%', points: 2400 }
    ]
  },
  {
    id: 'fortnite',
    name: 'فورتنايت',
    enName: 'Fortnite',
    category: 'br',
    categoryLabel: 'باتل رويال',
    currency: 'عملات V-Bucks',
    svg: svgArt('#121a28', '#0b0e14', '#f0b429', `
      <rect x="132" y="78" width="136" height="136" rx="28" fill="#182230" stroke="#f0b429" stroke-width="4"/>
      <path d="M168 104 L200 192 L232 104" fill="none" stroke="#f0b429" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="200" cy="212" r="7" fill="#14b8a6"/>
      <polygon points="104,102 114,120 104,138 94,120" fill="#f0b429" fill-opacity="0.7"/>
      <polygon points="296,158 308,180 296,202 284,180" fill="#14b8a6" fill-opacity="0.8"/>
    `),
    idLabel: 'معرّف إبيك (Epic ID)',
    idPlaceholder: 'مثال: StormRiderX',
    idRegex: /^[A-Za-z0-9_.\-]{3,20}$/,
    idError: 'أدخل معرّف Epic Games صحيح.',
    delivery: 'كود استرداد فوري',
    requiresRegion: false,
    isCard: true,
    packages: [
      { id: 'fn-1000', amount: '1,000 V-Bucks', bonus: 'يشمل الباتل باس', points: 2500 },
      { id: 'fn-2800', amount: '2,800 V-Bucks', bonus: '+300 إضافية', points: 6200 },
      { id: 'fn-5000', amount: '5,000 V-Bucks', bonus: 'توفير 20%', points: 10500 },
      { id: 'fn-crew', amount: 'اشتراك Fortnite Crew', bonus: 'سكن + 1000 V-Bucks', points: 3400 }
    ]
  },
  {
    id: 'valorant',
    name: 'فالورانت',
    enName: 'Valorant',
    category: 'action',
    categoryLabel: 'أكشن وشوتر',
    currency: 'نقاط VP',
    svg: svgArt('#241216', '#0d0f13', '#f43f5e', `
      <polygon points="118,86 196,192 162,192 118,134" fill="#f43f5e"/>
      <polygon points="282,86 228,158 196,158 282,46" fill="#fb7185" opacity="0.25"/>
      <polygon points="282,92 214,192 184,192 252,92" fill="#f43f5e"/>
      <line x1="128" y1="226" x2="272" y2="226" stroke="#f0b429" stroke-width="5" stroke-linecap="round"/>
    `),
    idLabel: 'Riot ID (الاسم#الوسم)',
    idPlaceholder: 'مثال: Hunter#ME1',
    idRegex: /^.{2,20}#[A-Za-z0-9]{2,6}$/,
    idError: 'أدخل Riot ID بالصيغة الصحيحة مثل: Name#ME1',
    delivery: 'كود رقمي فوري',
    requiresRegion: true,
    regions: ['الشرق الأوسط وشمال أفريقيا', 'أوروبا EU', 'تركيا TR', 'أمريكا NA'],
    isCard: true,
    packages: [
      { id: 'val-475', amount: '475 نقطة VP', bonus: 'باقة سريعة', points: 1450 },
      { id: 'val-1000', amount: '1,000 نقطة VP', bonus: 'باتل باس', points: 2800 },
      { id: 'val-2050', amount: '2,050 نقطة VP', bonus: 'لسكنات الباقات', points: 5400 },
      { id: 'val-3650', amount: '3,650 نقطة VP', bonus: 'توفير 14%', points: 9200 }
    ]
  },
  {
    id: 'genshin',
    name: 'غينشن إمباكت',
    enName: 'Genshin Impact',
    category: 'sandbox',
    categoryLabel: 'RPG وعالم مفتوح',
    currency: 'كريستال Genesis',
    svg: svgArt('#0e1d26', '#0a1017', '#38bdf8', `
      <path d="M200 54 L224 128 L298 152 L224 176 L200 250 L176 176 L102 152 L176 128 Z" fill="#38bdf8" fill-opacity="0.28" stroke="#7dd3fc" stroke-width="3.5"/>
      <path d="M200 92 L214 138 L260 152 L214 166 L200 212 L186 166 L140 152 L186 138 Z" fill="#f0b429"/>
      <circle cx="200" cy="152" r="11" fill="#fffbeb"/>
    `),
    idLabel: 'معرّف اللاعب (UID)',
    idPlaceholder: 'مثال: 712345678',
    idRegex: /^\d{9}$/,
    idError: 'أدخل معرّف غينشن إمباكت مكوّن من 9 أرقام.',
    delivery: 'فوري خلال دقائق',
    requiresRegion: true,
    regions: ['Europe', 'Asia', 'America', 'TW/HK/MO'],
    packages: [
      { id: 'gi-60', amount: '60 كريستال', bonus: 'بداية سريعة', points: 360 },
      { id: 'gi-300', amount: '300+30 كريستال', bonus: 'شائع', points: 1500 },
      { id: 'gi-welkin', amount: 'بطاقة Welkin Moon', bonus: '30 يوم جوائز', points: 1450 },
      { id: 'gi-980', amount: '980+110 كريستال', bonus: 'توفير 18%', points: 4300 }
    ]
  },
  {
    id: 'clash',
    name: 'كلاش رويال / أوف كلانس',
    enName: 'Supercell Gems',
    category: 'strategy',
    categoryLabel: 'استراتيجية',
    currency: 'جواهر Gems',
    svg: svgArt('#182117', '#0b0f0c', '#22c55e', `
      <polygon points="200,66 266,112 246,204 200,236 154,204 134,112" fill="#22c55e" fill-opacity="0.24" stroke="#4ade80" stroke-width="4"/>
      <polygon points="200,90 242,120 228,186 200,208 172,186 158,120" fill="#22c55e"/>
      <polygon points="200,90 242,120 200,148" fill="#86efac" opacity="0.65"/>
      <path d="M160 66 L180 82 L200 58 L220 82 L240 66" fill="none" stroke="#f0b429" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    `),
    idLabel: 'وسم اللاعب (Player Tag)',
    idPlaceholder: 'مثال: #9Y8P2LQ0',
    idRegex: /^#?[A-Za-z0-9]{6,12}$/,
    idError: 'أدخل وسم اللاعب صحيح (مثل #9Y8P2LQ0).',
    delivery: 'فوري خلال دقائق',
    requiresRegion: false,
    packages: [
      { id: 'cl-80', amount: '80 جوهرة', bonus: 'سريع', points: 320 },
      { id: 'cl-500', amount: '500 جوهرة', bonus: 'الأكثر طلباً', points: 1450 },
      { id: 'cl-1200', amount: '1,200 جوهرة', bonus: 'توفير 15%', points: 2900 },
      { id: 'cl-pass', amount: 'التذكرة الذهبية / Pass', bonus: 'موسم كامل', points: 1650 }
    ]
  },
  {
    id: 'brawl',
    name: 'براول ستارز',
    enName: 'Brawl Stars',
    category: 'strategy',
    categoryLabel: 'استراتيجية وأكشن',
    currency: 'جواهر Gems',
    svg: svgArt('#241c0f', '#0d0f13', '#f59e0b', `
      <circle cx="200" cy="150" r="78" fill="#f59e0b" fill-opacity="0.2" stroke="#f0b429" stroke-width="5"/>
      <path d="M158 138 C158 106, 242 106, 242 138 C242 174, 224 196, 200 196 C176 196, 158 174, 158 138 Z" fill="#f0b429"/>
      <circle cx="182" cy="142" r="10" fill="#141005"/>
      <circle cx="218" cy="142" r="10" fill="#141005"/>
      <path d="M182 172 Q200 184 218 172" fill="none" stroke="#141005" stroke-width="6" stroke-linecap="round"/>
    `),
    idLabel: 'وسم اللاعب (Player Tag)',
    idPlaceholder: 'مثال: #2P8JQ9LL',
    idRegex: /^#?[A-Za-z0-9]{6,12}$/,
    idError: 'أدخل وسم اللاعب صحيح (مثل #2P8JQ9LL).',
    delivery: 'فوري خلال دقائق',
    requiresRegion: false,
    packages: [
      { id: 'br-30', amount: '30 جوهرة', bonus: 'بداية سريعة', points: 350 },
      { id: 'br-80', amount: '80 جوهرة', bonus: 'شائع', points: 900 },
      { id: 'br-170', amount: '170 جوهرة', bonus: 'الأكثر مبيعاً', points: 1800 },
      { id: 'br-pass', amount: 'Brawl Pass Plus', bonus: 'مكافآت مضاعفة', points: 2950 }
    ]
  },
  {
    id: 'giftcards',
    name: 'بطاقات جوجل بلاي وبلايستيشن',
    enName: 'Google Play / PSN / Xbox',
    category: 'cards',
    categoryLabel: 'بطاقات رقمية',
    currency: 'كود رصيد فوري',
    svg: svgArt('#131b26', '#0a0e13', '#14b8a6', `
      <rect x="86" y="78" width="228" height="144" rx="20" fill="#182230" stroke="#f0b429" stroke-width="3.5"/>
      <rect x="86" y="108" width="228" height="28" fill="#f0b429" fill-opacity="0.24"/>
      <circle cx="132" cy="176" r="18" fill="#14b8a6" fill-opacity="0.85"/>
      <circle cx="152" cy="176" r="18" fill="#f0b429" fill-opacity="0.72"/>
      <rect x="206" y="168" width="84" height="14" rx="7" fill="rgba(255,255,255,0.22)"/>
      <rect x="234" y="190" width="56" height="9" rx="4.5" fill="rgba(255,255,255,0.14)"/>
    `),
    idLabel: 'البريد الإلكتروني لاستلام الكود',
    idPlaceholder: 'مثال: you@example.com',
    idRegex: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    idError: 'أدخل بريد إلكتروني صحيح لاستلام نسخة الكود.',
    delivery: 'يظهر الكود فوراً في الإيصال',
    requiresRegion: true,
    regions: ['Google Play — أمريكي', 'PlayStation Store — أمريكي/سعودي', 'Xbox / Microsoft', 'iTunes / App Store'],
    isCard: true,
    packages: [
      { id: 'gc-5', amount: 'بطاقة $5', bonus: 'كود رقمي فوري', points: 1400 },
      { id: 'gc-10', amount: 'بطاقة $10', bonus: 'الأكثر طلباً', points: 2700 },
      { id: 'gc-25', amount: 'بطاقة $25', bonus: 'توفير 10%', points: 6300 },
      { id: 'gc-50', amount: 'بطاقة $50', bonus: 'توفير 15%', points: 12000 }
    ]
  }
];

// Ad Slots offered in the Watch & Earn Center
const AD_SLOTS = [
  {
    id: 'standard',
    title: 'إعلان فيديو قياسي',
    desc: 'شاهد إعلان فيديو قصير لمدة 10 ثوانٍ واحصل على نقاطك مباشرة.',
    duration: 10,
    reward: 50,
    tone: 'gold',
    creativeTitle: 'متجر العتاد الاحترافي — سماعات وماوس ألعاب بخصم 30%',
    creativeDesc: 'هذا نموذج إعلان فيديو مكافأ. عند نشر الموقع يتم ربطه تلقائياً بشبكتك الإعلانية لتحقيق أرباح حقيقية.'
  },
  {
    id: 'premium',
    title: 'إعلان مميز عالي المكافأة',
    desc: 'إعلان أطول قليلاً يمنحك أعلى رصيد نقاط لكل مشاهدة.',
    duration: 15,
    reward: 90,
    tone: 'teal',
    creativeTitle: 'بطولة الشرق الأوسط للألعاب — سجّل فريقك الآن مجاناً',
    creativeDesc: 'مكان مخصص لإعلانات الفيديو عالية العائد (High-eCPM Rewarded Ads) لزيادة أرباح الموقع ونقاط اللاعبين.'
  },
  {
    id: 'quick',
    title: 'عرض شريك سريع',
    desc: 'تصفح عرض راعي قصير لمدة 6 ثوانٍ لتحصيل نقاط إضافية بسرعة.',
    duration: 6,
    reward: 35,
    tone: 'slate',
    creativeTitle: 'احصل على حماية VPN مخصصة لتقليل البنق في الألعاب',
    creativeDesc: 'عرض تفاعلي سريع من شركاء الإعلانات. حافظ على تبويب المتصفح نشطاً لإتمام التحقق واستلام النقاط.'
  }
];

// ==========================================================================
// State Persistence
// ==========================================================================
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getDefaultState() {
  const today = todayKey();
  return {
    points: 200,
    totalEarned: 200,
    totalAds: 0,
    totalOrders: 0,
    streak: 1,
    lastDailyBonusDate: null,
    dailyDate: today,
    dailyAdsWatched: 0,
    dailyEarned: 200,
    challengeClaimedDate: null,
    referralCode: 'SHAHN-2026',
    history: [
      {
        id: 'WELCOME-1',
        type: 'earn',
        title: 'هدية ترحيبية للاعب الجديد',
        detail: 'مكافأة التسجيل الأولي',
        points: 200,
        status: 'completed',
        time: new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' })
      }
    ]
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return getDefaultState();
    const parsed = JSON.parse(raw);
    const today = todayKey();
    if (parsed.dailyDate !== today) {
      parsed.dailyDate = today;
      parsed.dailyAdsWatched = 0;
      parsed.dailyEarned = 0;
    }
    return { ...getDefaultState(), ...parsed };
  } catch {
    return getDefaultState();
  }
}

let state = loadState();
let currentCategory = 'all';
let currentSearch = '';
let currentHistoryFilter = 'all';

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota issues
  }
}

// ==========================================================================
// Utilities
// ==========================================================================
const fmt = (n) => Number(n).toLocaleString('en-US');

function nowTime() {
  return new Date().toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
}

function showToast(message, variant = 'teal') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${variant}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 3200);
}

function randomOrderId() {
  return `SHN-${Math.floor(100000 + Math.random() * 900000)}`;
}

function randomGiftCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const seg = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `${seg()}-${seg()}-${seg()}-${seg()}`;
}

function renderGameArtwork(game) {
  if (game.image) {
    return `<img src="${game.image}" alt="${game.name} — ${game.currency}" decoding="async" />`;
  }
  return game.svg;
}

// ==========================================================================
// Renderers
// ==========================================================================
function renderStats() {
  document.getElementById('header-points').textContent = fmt(state.points);
  document.getElementById('stat-balance').textContent = fmt(state.points);
  document.getElementById('stat-earned').textContent = fmt(state.totalEarned);
  document.getElementById('stat-ads').textContent = fmt(state.totalAds);
  document.getElementById('stat-orders').textContent = fmt(state.totalOrders);

  const limit = window.SHAHN_AD_CONFIG.dailyAdLimit;
  const remaining = Math.max(0, limit - state.dailyAdsWatched);
  document.getElementById('remaining-ads-badge').textContent = `متبقي اليوم: ${remaining} / ${limit} إعلان`;
  document.getElementById('today-earned-label').textContent = `مكتسب اليوم: ${fmt(state.dailyEarned)} نقطة`;

  // Daily Bonus
  const bonusBtn = document.getElementById('daily-bonus-btn');
  const today = todayKey();
  const claimedDaily = state.lastDailyBonusDate === today;
  document.getElementById('streak-label').textContent = `سلسلة: ${state.streak} يوم`;
  if (claimedDaily) {
    bonusBtn.disabled = true;
    bonusBtn.textContent = 'تم استلام مكافأة اليوم — عُد غداً';
  } else {
    bonusBtn.disabled = false;
    const reward = window.SHAHN_AD_CONFIG.dailyBonusBase + (state.streak - 1) * 15;
    bonusBtn.textContent = `استلم +${reward} نقطة مجاناً`;
  }

  // Daily Challenge
  const target = window.SHAHN_AD_CONFIG.challengeTarget;
  const progress = Math.min(state.dailyAdsWatched, target);
  const pct = (progress / target) * 100;
  document.getElementById('challenge-progress-fill').style.width = `${pct}%`;
  document.getElementById('challenge-progress-text').textContent = `${progress} / ${target} إعلانات`;
  const challengeClaimed = state.challengeClaimedDate === today;
  const challengeBtn = document.getElementById('claim-challenge-btn');
  const challengeStatus = document.getElementById('challenge-status-text');

  if (challengeClaimed) {
    challengeStatus.textContent = 'تم الاستلام';
    challengeBtn.disabled = true;
    challengeBtn.className = 'btn btn-secondary btn-sm';
    challengeBtn.textContent = 'تم استلام مكافأة التحدي اليوم';
  } else if (progress >= target) {
    challengeStatus.textContent = 'جاهز للاستلام!';
    challengeBtn.disabled = false;
    challengeBtn.className = 'btn btn-gold btn-sm';
    challengeBtn.textContent = `استلم +${window.SHAHN_AD_CONFIG.challengeReward} نقطة الآن`;
  } else {
    challengeStatus.textContent = 'قيد الإنجاز';
    challengeBtn.disabled = true;
    challengeBtn.className = 'btn btn-secondary btn-sm';
    challengeBtn.textContent = `تبقّى ${target - progress} إعلانات لفتح المكافأة`;
  }
}

function renderAds() {
  const grid = document.getElementById('ads-grid');
  const limitReached = state.dailyAdsWatched >= window.SHAHN_AD_CONFIG.dailyAdLimit;
  const icons = {
    gold: '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    teal: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    slate: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>'
  };

  grid.innerHTML = AD_SLOTS.map((slot) => `
    <article class="ad-card">
      <div>
        <div class="ad-card-top">
          <div class="ad-icon ${slot.tone}" aria-hidden="true">${icons[slot.tone]}</div>
          <span class="reward-chip tabular">+${slot.reward} نقطة</span>
        </div>
        <h3 style="margin-top: 14px;">${slot.title}</h3>
        <p>${slot.desc}</p>
      </div>
      <div>
        <div class="ad-meta" style="margin-bottom: 12px;">
          <span>المدة: ${slot.duration} ثوانٍ</span>
          <span>تحقق فوري</span>
        </div>
        <button type="button" class="btn ${slot.tone === 'gold' ? 'btn-gold' : slot.tone === 'teal' ? 'btn-teal' : 'btn-secondary'} btn-sm" style="width:100%;" data-watch-ad="${slot.id}" ${limitReached ? 'disabled' : ''}>
          ${limitReached ? 'اكتمل الحد اليومي' : 'مشاهدة الإعلان'}
        </button>
      </div>
    </article>
  `).join('');

  grid.querySelectorAll('[data-watch-ad]').forEach((btn) => {
    btn.addEventListener('click', () => startAdModal(btn.dataset.watchAd));
  });
}

function renderGames() {
  const grid = document.getElementById('games-grid');
  const q = currentSearch.trim().toLowerCase();

  const filtered = GAMES.filter((g) => {
    const catOk = currentCategory === 'all' || g.category === currentCategory;
    const searchOk = !q ||
      g.name.toLowerCase().includes(q) ||
      g.enName.toLowerCase().includes(q) ||
      g.currency.toLowerCase().includes(q);
    return catOk && searchOk;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `<div class="empty-state">لا توجد ألعاب مطابقة لبحثك «${q}». جرّب البحث عن ببجي أو فري فاير أو روبلكس.</div>`;
    return;
  }

  grid.innerHTML = filtered.map((game) => {
    const minPts = Math.min(...game.packages.map((p) => p.points));
    return `
      <article class="game-card">
        <div class="game-media">
          ${renderGameArtwork(game)}
          <span class="game-tag">${game.categoryLabel}</span>
        </div>
        <div class="game-body">
          <h3 class="game-title">${game.name}</h3>
          <div class="game-currency">${game.currency} • ${game.enName}</div>
          <div class="game-footer">
            <div class="min-cost">
              <span>تبدأ من</span>
              <strong class="tabular">${fmt(minPts)} نقطة</strong>
            </div>
            <button type="button" class="btn btn-gold btn-sm" data-open-game="${game.id}">شحن الآن</button>
          </div>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('[data-open-game]').forEach((btn) => {
    btn.addEventListener('click', () => openRedeemModal(btn.dataset.openGame));
  });
}

function renderHistory() {
  const tbody = document.getElementById('history-tbody');
  const rows = state.history.filter((h) => {
    if (currentHistoryFilter === 'all') return true;
    return h.type === currentHistoryFilter;
  });

  document.getElementById('history-count').textContent = `${rows.length} عملية`;

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; padding: 30px; color: var(--text-muted);">لا توجد عمليات في هذا القسم بعد.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map((item) => {
    const isEarn = item.type === 'earn';
    const extraCode = item.code
      ? `<div><button type="button" class="copy-mini" data-copy="${item.code}">نسخ الكود: ${item.code}</button></div>`
      : '';
    return `
      <tr>
        <td><strong>${item.title}</strong></td>
        <td style="color: var(--text-secondary);">${item.detail}${extraCode}</td>
        <td class="tabular ${isEarn ? 'points-plus' : 'points-minus'}">${isEarn ? '+' : '-'}${fmt(item.points)}</td>
        <td><span class="status-badge ${item.status}">${item.status === 'completed' ? 'مكتمل' : 'قيد المعالجة'}</span></td>
        <td class="tabular" style="color: var(--text-muted); font-size: 0.82rem;">${item.time}</td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => {
      navigator.clipboard?.writeText(btn.dataset.copy).catch(() => {});
      showToast('تم نسخ كود البطاقة إلى الحافظة', 'gold');
    });
  });
}

function renderAll() {
  renderStats();
  renderAds();
  renderGames();
  renderHistory();
}

// ==========================================================================
// Ad Watch Modal & Visibility-Paused Countdown
// ==========================================================================
let adTimerInterval = null;
let activeAdSlot = null;
let adElapsedMs = 0;
let adLastTick = 0;
let adPaused = false;
let adCompleted = false;

const RING_CIRCUMFERENCE = 2 * Math.PI * 36; // 226.19

function openModal(id) {
  const el = document.getElementById(id);
  el.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal(id) {
  const el = document.getElementById(id);
  el.classList.remove('open');
  document.body.style.overflow = '';
}

function clearAdTimer() {
  if (adTimerInterval) {
    clearInterval(adTimerInterval);
    adTimerInterval = null;
  }
}

function startAdModal(slotId) {
  if (state.dailyAdsWatched >= window.SHAHN_AD_CONFIG.dailyAdLimit) {
    showToast('لقد وصلت للحد الأقصى من الإعلانات اليومية — عُد غداً!', 'error');
    return;
  }
  const slot = AD_SLOTS.find((s) => s.id === slotId) || AD_SLOTS[0];
  activeAdSlot = slot;
  adElapsedMs = 0;
  adLastTick = Date.now();
  adPaused = false;
  adCompleted = false;

  document.getElementById('ad-modal-title').textContent = slot.title;
  document.getElementById('ad-modal-sub').textContent = `أكمل المشاهدة لمدة ${slot.duration} ثوانٍ لتربح +${slot.reward} نقطة`;
  document.getElementById('ad-creative-title').textContent = slot.creativeTitle;
  document.getElementById('ad-creative-desc').textContent = slot.creativeDesc;
  document.getElementById('ad-paused-banner').classList.remove('show');

  const claimBtn = document.getElementById('ad-claim-btn');
  claimBtn.disabled = true;
  claimBtn.textContent = `انتظر ${slot.duration} ثانية...`;

  const circle = document.getElementById('ad-ring-circle');
  circle.style.strokeDasharray = `${RING_CIRCUMFERENCE}`;
  circle.style.strokeDashoffset = `${RING_CIRCUMFERENCE}`;
  document.getElementById('ad-timer-num').textContent = slot.duration;
  document.getElementById('ad-progress-inner').style.width = '0%';

  openModal('ad-modal');

  clearAdTimer();
  adTimerInterval = setInterval(() => {
    if (!activeAdSlot || adCompleted) return;
    const now = Date.now();
    if (document.hidden) {
      adPaused = true;
      adLastTick = now;
      document.getElementById('ad-paused-banner').classList.add('show');
      return;
    }
    if (adPaused) {
      adPaused = false;
      document.getElementById('ad-paused-banner').classList.remove('show');
    }
    adElapsedMs += Math.min(now - adLastTick, 350);
    adLastTick = now;

    const totalMs = activeAdSlot.duration * 1000;
    const ratio = Math.min(1, adElapsedMs / totalMs);
    const remainingSec = Math.max(0, Math.ceil((totalMs - adElapsedMs) / 1000));

    document.getElementById('ad-timer-num').textContent = remainingSec;
    document.getElementById('ad-progress-inner').style.width = `${(ratio * 100).toFixed(1)}%`;
    circle.style.strokeDashoffset = `${RING_CIRCUMFERENCE * (1 - ratio)}`;

    if (ratio >= 1) {
      adCompleted = true;
      clearAdTimer();
      document.getElementById('ad-timer-num').textContent = '✓';
      claimBtn.disabled = false;
      claimBtn.textContent = `تحقق واستلم +${activeAdSlot.reward} نقطة الآن`;
    } else {
      claimBtn.textContent = `انتظر ${remainingSec} ثانية...`;
    }
  }, 100);
}

function claimAdReward() {
  if (!activeAdSlot || !adCompleted) return;
  const reward = activeAdSlot.reward;
  const title = activeAdSlot.title;

  state.points += reward;
  state.totalEarned += reward;
  state.totalAds += 1;
  state.dailyAdsWatched += 1;
  state.dailyEarned += reward;
  state.history.unshift({
    id: randomOrderId(),
    type: 'earn',
    title: `مكافأة: ${title}`,
    detail: 'تم التحقق من إتمام المشاهدة',
    points: reward,
    status: 'completed',
    time: nowTime()
  });

  saveState();
  renderAll();
  closeModal('ad-modal');
  activeAdSlot = null;
  adCompleted = false;

  showToast(`تمت إضافة +${reward} نقطة إلى محفظتك!`, 'gold');
}

// ==========================================================================
// Game Redemption Modal
// ==========================================================================
let selectedGame = null;
let selectedPkg = null;

function openRedeemModal(gameId) {
  const game = GAMES.find((g) => g.id === gameId);
  if (!game) return;
  selectedGame = game;
  selectedPkg = game.packages[0];

  document.getElementById('redeem-thumb').innerHTML = renderGameArtwork(game);
  document.getElementById('redeem-modal-title').textContent = `شحن ${game.name}`;
  document.getElementById('redeem-modal-sub').textContent = `${game.currency} • ${game.delivery}`;

  renderRedeemForm();
  openModal('redeem-modal');
}

function renderRedeemForm() {
  const body = document.getElementById('redeem-modal-body');
  const game = selectedGame;
  const canAfford = state.points >= selectedPkg.points;
  const deficit = Math.max(0, selectedPkg.points - state.points);
  const adsNeeded = Math.ceil(deficit / 90);
  const remainingAfter = state.points - selectedPkg.points;

  body.innerHTML = `
    <div>
      <div class="form-label" style="margin-bottom: 10px;">1. اختر باقة الشحن</div>
      <div class="packages-grid">
        ${game.packages.map((pkg) => {
          const affordable = state.points >= pkg.points;
          return `
            <button type="button" class="pkg-card ${pkg.id === selectedPkg.id ? 'selected' : ''}" data-pkg-id="${pkg.id}">
              <span class="pkg-amount">${pkg.amount}</span>
              <span class="pkg-bonus">${pkg.bonus}</span>
              <div class="pkg-cost">
                <strong class="tabular">${fmt(pkg.points)} نقطة</strong>
                <span class="pkg-afford ${affordable ? 'yes' : 'no'}">${affordable ? 'متاح الآن' : 'نقاط غير كافية'}</span>
              </div>
            </button>
          `;
        }).join('')}
      </div>
    </div>

    ${game.requiresRegion ? `
      <div class="form-group">
        <label class="form-label" for="redeem-region">اختر السيرفر / المنطقة</label>
        <select id="redeem-region" class="form-control">
          ${game.regions.map((r) => `<option value="${r}">${r}</option>`).join('')}
        </select>
      </div>
    ` : ''}

    <div class="form-group">
      <label class="form-label" for="redeem-player-id">2. ${game.idLabel}</label>
      <input type="text" id="redeem-player-id" class="form-control" placeholder="${game.idPlaceholder}" autocomplete="off" />
      <div class="form-error" id="redeem-id-error"></div>
    </div>

    <div class="summary-box">
      <div class="summary-row">
        <span>الباقة المختارة</span>
        <strong>${selectedPkg.amount}</strong>
      </div>
      <div class="summary-row">
        <span>رصيدك الحالي</span>
        <strong class="tabular">${fmt(state.points)} نقطة</strong>
      </div>
      <div class="summary-row">
        <span>التكلفة</span>
        <strong class="gold tabular">-${fmt(selectedPkg.points)} نقطة</strong>
      </div>
      <div class="summary-row" style="padding-top: 6px; border-top: 1px solid var(--border-subtle);">
        <span>${canAfford ? 'الرصيد بعد الشحن' : 'النقاط المتبقية لإكمال الباقة'}</span>
        <strong class="${canAfford ? 'ok' : 'danger'} tabular">${canAfford ? `${fmt(remainingAfter)} نقطة` : `${fmt(deficit)} نقطة`}</strong>
      </div>
    </div>

    ${canAfford ? `
      <button type="button" class="btn btn-gold btn-lg" style="width:100%;" id="confirm-redeem-btn">
        تأكيد الشحن الآن (${fmt(selectedPkg.points)} نقطة)
      </button>
    ` : `
      <button type="button" class="btn btn-teal btn-lg" style="width:100%;" id="earn-more-from-modal">
        شاهد ${adsNeeded} إعلان تقريباً لإكمال النقاط
      </button>
    `}
  `;

  body.querySelectorAll('[data-pkg-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const currentInput = document.getElementById('redeem-player-id')?.value || '';
      const currentRegion = document.getElementById('redeem-region')?.value || '';
      selectedPkg = game.packages.find((p) => p.id === btn.dataset.pkgId);
      renderRedeemForm();
      const inputEl = document.getElementById('redeem-player-id');
      if (inputEl) inputEl.value = currentInput;
      const regEl = document.getElementById('redeem-region');
      if (regEl && currentRegion) regEl.value = currentRegion;
    });
  });

  const earnMoreBtn = document.getElementById('earn-more-from-modal');
  if (earnMoreBtn) {
    earnMoreBtn.addEventListener('click', () => {
      closeModal('redeem-modal');
      startAdModal('premium');
    });
  }

  const confirmBtn = document.getElementById('confirm-redeem-btn');
  if (confirmBtn) {
    confirmBtn.addEventListener('click', handleConfirmRedeem);
  }
}

function handleConfirmRedeem() {
  const input = document.getElementById('redeem-player-id');
  const errEl = document.getElementById('redeem-id-error');
  const playerId = input.value.trim();
  const region = document.getElementById('redeem-region')?.value || '';

  if (!playerId) {
    errEl.textContent = `يرجى إدخال ${selectedGame.idLabel}.`;
    input.focus();
    return;
  }
  if (!selectedGame.idRegex.test(playerId)) {
    errEl.textContent = selectedGame.idError;
    input.focus();
    return;
  }
  errEl.textContent = '';

  if (state.points < selectedPkg.points) {
    showToast('رصيدك غير كافٍ لإتمام هذا الطلب.', 'error');
    return;
  }

  const orderId = randomOrderId();
  const giftCode = selectedGame.isCard ? randomGiftCode() : null;

  state.points -= selectedPkg.points;
  state.totalOrders += 1;
  state.history.unshift({
    id: orderId,
    type: 'redeem',
    title: `${selectedGame.name} — ${selectedPkg.amount}`,
    detail: region ? `${playerId} (${region})` : `آيدي: ${playerId}`,
    points: selectedPkg.points,
    status: 'completed',
    code: giftCode,
    time: nowTime()
  });

  saveState();
  renderAll();
  showToast(`تم إنشاء طلب الشحن ${orderId} بنجاح!`, 'teal');

  // Show receipt inside modal
  const body = document.getElementById('redeem-modal-body');
  body.innerHTML = `
    <div class="receipt-box">
      <div class="receipt-check" aria-hidden="true">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="20 6 9 17 4 12"/>
        </svg>
      </div>
      <h4 style="font-size: 1.2rem; font-weight: 900;">تم استلام طلب الشحن بنجاح</h4>
      <p style="font-size: 0.9rem; color: var(--text-secondary);">
        تم خصم <strong>${fmt(selectedPkg.points)} نقطة</strong> لشحن <strong>${selectedPkg.amount}</strong> لحساب <strong>${playerId}</strong>.
      </p>
      <div class="receipt-code">${orderId}</div>
      ${giftCode ? `
        <div style="font-size: 0.82rem; color: var(--text-muted); margin-top: 4px;">كود البطاقة الرقمية (تجريبي):</div>
        <div class="receipt-code">${giftCode}</div>
      ` : ''}
      <div style="display:flex; gap:10px; flex-wrap:wrap; justify-content:center; margin-top:8px; width:100%;">
        <button type="button" class="btn btn-gold" id="copy-receipt-btn">${giftCode ? 'نسخ كود البطاقة' : 'نسخ رقم الطلب'}</button>
        <button type="button" class="btn btn-secondary" id="done-receipt-btn">إغلاق ومتابعة</button>
      </div>
    </div>
  `;

  document.getElementById('copy-receipt-btn').addEventListener('click', () => {
    const val = giftCode || orderId;
    navigator.clipboard?.writeText(val).catch(() => {});
    showToast('تم النسخ بنجاح!', 'gold');
  });
  document.getElementById('done-receipt-btn').addEventListener('click', () => closeModal('redeem-modal'));
}

// ==========================================================================
// Event Wiring
// ==========================================================================
function initEvents() {
  // Hero quick watch CTA
  document.getElementById('hero-watch-btn').addEventListener('click', () => startAdModal('standard'));

  // Mobile drawer toggle
  const menuBtn = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-drawer');
  menuBtn.addEventListener('click', () => {
    const open = drawer.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  drawer.querySelectorAll('a').forEach((a) => {
    a.addEventListener('click', () => {
      drawer.classList.remove('open');
      menuBtn.setAttribute('aria-expanded', 'false');
    });
  });

  // Daily Login Bonus
  document.getElementById('daily-bonus-btn').addEventListener('click', () => {
    const today = todayKey();
    if (state.lastDailyBonusDate === today) return;
    const reward = window.SHAHN_AD_CONFIG.dailyBonusBase + (state.streak - 1) * 15;
    state.lastDailyBonusDate = today;
    state.streak = Math.min(state.streak + 1, 7);
    state.points += reward;
    state.totalEarned += reward;
    state.dailyEarned += reward;
    state.history.unshift({
      id: randomOrderId(),
      type: 'earn',
      title: 'المكافأة اليومية',
      detail: `تسجيل دخول يومي متتالي`,
      points: reward,
      status: 'completed',
      time: nowTime()
    });
    saveState();
    renderAll();
    showToast(`مبروك! حصلت على +${reward} نقطة من المكافأة اليومية`, 'gold');
  });

  // Daily 5-ad Challenge Claim
  document.getElementById('claim-challenge-btn').addEventListener('click', () => {
    const today = todayKey();
    if (state.challengeClaimedDate === today) return;
    if (state.dailyAdsWatched < window.SHAHN_AD_CONFIG.challengeTarget) return;
    const reward = window.SHAHN_AD_CONFIG.challengeReward;
    state.challengeClaimedDate = today;
    state.points += reward;
    state.totalEarned += reward;
    state.dailyEarned += reward;
    state.history.unshift({
      id: randomOrderId(),
      type: 'earn',
      title: 'مكافأة تحدي الإعلانات اليومي',
      detail: `إكمال ${window.SHAHN_AD_CONFIG.challengeTarget} إعلانات`,
      points: reward,
      status: 'completed',
      time: nowTime()
    });
    saveState();
    renderAll();
    showToast(`أحسنت! تم صرف مكافأة التحدي +${reward} نقطة`, 'gold');
  });

  // Copy referral code
  document.getElementById('copy-ref-btn').addEventListener('click', () => {
    navigator.clipboard?.writeText(state.referralCode).catch(() => {});
    showToast(`تم نسخ كود الدعوة: ${state.referralCode}`, 'teal');
  });

  // Catalog filter buttons
  document.getElementById('filter-strip').addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;
    document.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentCategory = btn.dataset.cat;
    renderGames();
  });

  // Search input
  document.getElementById('game-search').addEventListener('input', (e) => {
    currentSearch = e.target.value;
    renderGames();
  });

  // History filter tabs
  document.getElementById('history-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentHistoryFilter = btn.dataset.filter;
    renderHistory();
  });

  // Reset demo data
  document.getElementById('reset-demo-btn').addEventListener('click', () => {
    if (!confirm('هل تريد إعادة ضبط رصيد النقاط وسجل العمليات للوضع التجريبي الافتراضي؟')) return;
    localStorage.removeItem(STORAGE_KEY);
    state = getDefaultState();
    saveState();
    renderAll();
    showToast('تمت إعادة ضبط البيانات التجريبية', 'teal');
  });

  // Footer quick-open game links
  document.querySelectorAll('footer [data-open-game]').forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      openRedeemModal(link.dataset.openGame);
    });
  });

  // FAQ accordion
  document.querySelectorAll('.faq-trigger').forEach((trigger) => {
    trigger.addEventListener('click', () => {
      const item = trigger.closest('.faq-item');
      item.classList.toggle('open');
    });
  });

  // Ad modal controls
  document.getElementById('ad-claim-btn').addEventListener('click', claimAdReward);
  document.getElementById('ad-modal-close').addEventListener('click', () => {
    if (!adCompleted && activeAdSlot) {
      showToast('تم إغلاق الإعلان قبل اكتماله — لم تُضف نقاط.', 'error');
    }
    clearAdTimer();
    activeAdSlot = null;
    closeModal('ad-modal');
  });
  document.getElementById('redeem-modal-close').addEventListener('click', () => closeModal('redeem-modal'));

  // Backdrop click close for redeem modal (prevent accidental ad cancel on backdrop)
  document.getElementById('redeem-modal').addEventListener('click', (e) => {
    if (e.target.id === 'redeem-modal') closeModal('redeem-modal');
  });

  // Escape key closes modals
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (document.getElementById('redeem-modal').classList.contains('open')) {
        closeModal('redeem-modal');
      } else if (document.getElementById('ad-modal').classList.contains('open')) {
        clearAdTimer();
        activeAdSlot = null;
        closeModal('ad-modal');
      }
    }
  });
}

// Boot
document.addEventListener('DOMContentLoaded', () => {
  initEvents();
  renderAll();
});
