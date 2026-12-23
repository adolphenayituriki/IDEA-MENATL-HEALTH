/**
 * Search engine content for every public page, in English and Kinyarwanda.
 * One source of truth: the build writes it into static HTML (for crawlers and link previews)
 * and the app applies the same titles and tags while people move around.
 * Keep this file free of browser APIs: it also runs in Node during the build.
 */

import { GUIDES, GUIDES_INDEX } from './guides';

export type SeoLanguage = 'en' | 'rw';

export interface SeoFaq {
  q: string;
  a: string;
}

export interface SeoCopy {
  /** Shown in search results and the browser tab (the brand is appended unless fullTitle). */
  title: string;
  fullTitle?: boolean;
  /** Search result snippet: about 140 to 160 characters. */
  description: string;
  keywords: string[];
  h1: string;
  intro: string[];
  points?: string[];
  /** Longer content (guides): a heading with a paragraph and/or a list. */
  sections?: Array<{ heading: string; text?: string; items?: string[] }>;
  faq?: SeoFaq[];
}

export interface SeoPage {
  path: string;
  /** Guides are described to search engines as articles, with their sources. */
  kind?: 'guide';
  sources?: Array<{ name: string; url: string }>;
  /** Pages people should find in search. Private tools are kept out of the index. */
  index: boolean;
  priority: number;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  en: SeoCopy;
  rw: SeoCopy;
}

export const SITE_NAME = 'Nzigira Wellness TrustPoint';
export const ORG_NAME = 'Nzigira Wellness TrustPoint';
/** Who runs the site and where: search engines weigh this heavily for health topics. */
export const ORG_DESCRIPTION =
  'Nzigira Wellness TrustPoint (formerly Urumuri), built in Kigali, Rwanda: free, anonymous, bilingual (Kinyarwanda and English) mental health support for young people, with an AI companion, peer groups, written counselling and verified crisis contacts.';
export const DEFAULT_SITE_URL = 'https://nzigira-wellnesstrustpoint.dts-rw.com';

/**
 * The site address from a setting such as VITE_SITE_URL, without a trailing slash. A value that is
 * not a full http(s) address (for example "ttps://..." typed by mistake) falls back to the default,
 * so a typo can never break canonical links, the sitemap or robots.txt.
 */
export function resolveSiteUrl(value?: string, onInvalid?: (value: string) => void): string {
  const clean = (value ?? '').trim().replace(/\/+$/, '');
  if (!clean) return DEFAULT_SITE_URL;
  if (/^https?:\/\/[a-z0-9.-]+(:\d+)?$/i.test(clean)) return clean;
  onInvalid?.(clean);
  return DEFAULT_SITE_URL;
}
// New file name so WhatsApp, Facebook and X fetch the new picture instead of the old cached one.
export const OG_IMAGE_PATH = '/og-nzigira.png';
/** The full wordmark (1200 x 552) for search results; the square bulb icon stays for small spaces. */
export const LOGO_PATH = '/logo-nzigira.png';
export const LOGO_SIZE = { width: 1200, height: 552 };
export const ICON_PATH = '/icon-512.png';
/**
 * Google Search Console ownership codes (public by design), one per property, comma-separated.
 * Keep old ones so those properties stay verified; add the code for each new address.
 * VITE_GOOGLE_SITE_VERIFICATION, when set, replaces this list.
 */
export const GOOGLE_SITE_VERIFICATION = [
  'ZdGp_49YZjNCwscqCu4eXN3QAFt_QsPFjeZUHI4xp3c' // old address (IDEA)
].join(',');

// The former names stay as search words, so people who look for them still find the platform.
const BRAND_KEYWORDS = ['Nzigira Wellness TrustPoint', 'Nzigira', 'Urumuri', 'IDEA Mental Health', 'Rwanda', 'Kigali'];

const EN_CORE = [
  'mental health Rwanda',
  'mental health support Rwanda',
  'anonymous mental health support',
  'mental health app Rwanda',
  'youth mental health Rwanda',
  'student mental health',
  'mental health in Kinyarwanda'
];

const RW_CORE = [
  'ubuzima bwo mu mutwe',
  'ubufasha ku buzima bwo mu mutwe',
  'ubuzima bwo mu mutwe mu Rwanda',
  'urubyiruko',
  'abanyeshuri',
  'Kinyarwanda'
];

export const SEO_PAGES: SeoPage[] = [
  {
    path: '/',
    index: true,
    priority: 1,
    changefreq: 'weekly',
    en: {
      title: 'Nzigira Wellness TrustPoint – Anonymous Mental Health Support in Rwanda',
      fullTitle: true,
      description:
        'Private mental health support for young people in Rwanda, in Kinyarwanda and English: an AI companion, journal, mood tracker, peer groups and counsellors.',
      keywords: [
        ...EN_CORE,
        'mental health Kigali',
        'no account needed',
        'stress',
        'anxiety',
        'depression',
        'counselling Rwanda',
        'peer support Rwanda',
        ...BRAND_KEYWORDS
      ],
      h1: 'Mental health support in Kinyarwanda and English',
      intro: [
        'Nzigira Wellness TrustPoint (formerly Urumuri) is a private and anonymous place for young people in Rwanda to look after their mental health. You do not need a name, an email address or a phone number to start.',
        'Talk things through with an AI companion, write in a guided journal, check in with your mood, join moderated peer support groups, or ask a trained counsellor for help when you are ready to reach a person.'
      ],
      points: [
        'AI companion that listens without judgement, day or night',
        'Guided journal and daily mood tracker to notice patterns',
        'Anonymous, moderated peer support groups',
        'Private requests to verified counsellors',
        'Crisis help with Rwandan emergency numbers: 112 and 114',
        'Everything in Kinyarwanda and English'
      ],
      faq: [
        {
          q: 'Is Nzigira anonymous?',
          a: 'Yes. You can use Nzigira without an account, email or phone number. To keep your history on another device, you can save it with a private key and a PIN.'
        },
        {
          q: 'Can I use Nzigira in Kinyarwanda?',
          a: 'Yes. Every part of Nzigira works in Kinyarwanda and English, and you can switch language at any time.'
        },
        {
          q: 'What can Nzigira help with?',
          a: 'Stress and exams, anxiety and panic, low mood and depression, grief and loss, trauma and PTSD, relationships and family, burnout, and planning your studies or career.'
        },
        {
          q: 'Does Nzigira replace a doctor or an emergency service?',
          a: 'No. Nzigira is a support tool, not a diagnosis or an emergency service. In an emergency in Rwanda, call 112, or 114 for the RBC health call centre.'
        },
        {
          q: 'Can I talk to a real person?',
          a: 'Yes. Besides the AI companion and peer groups, you can send a private request to a verified counsellor.'
        },
        {
          q: 'Where can I get mental health help in Rwanda?',
          a: 'You can visit any health centre or district hospital, call the RBC health call centre on 114, or call 112 in an emergency. On Nzigira you can also talk to the AI companion, join a peer group or write to a counsellor, in Kinyarwanda or English.'
        },
        {
          q: 'Is Nzigira free?',
          a: 'Yes. Nzigira is free to use. It is built in Kigali, Rwanda.'
        }
      ]
    },
    rw: {
      title: 'Nzigira Wellness TrustPoint – Ubufasha ku buzima bwo mu mutwe mu ibanga',
      fullTitle: true,
      description:
        'Ubufasha ku buzima bwo mu mutwe ku rubyiruko rwo mu Rwanda, mu Kinyarwanda n’Icyongereza: umugenzi wa AI, kwandika, ibyiyumvo, amatsinda n’abajyanama.',
      keywords: [
        ...RW_CORE,
        'agahinda gakabije',
        'kwiheba',
        'guhangayika',
        'umunaniro',
        'ihungabana',
        'ubujyanama',
        'umujyanama',
        'ubufasha bw’urungano',
        ...BRAND_KEYWORDS
      ],
      h1: 'Ubufasha ku buzima bwo mu mutwe mu Kinyarwanda no mu Cyongereza',
      intro: [
        'Nzigira Wellness TrustPoint (yahoze yitwa Urumuri) ni ahantu hatekanye kandi h’ibanga urubyiruko rwo mu Rwanda rushobora kwitaho ubuzima bwo mu mutwe. Ntukeneye izina, imeyili cyangwa nimero ya telefoni kugira ngo utangire.',
        'Ganira n’umugenzi wa AI, andika mu buryo buyobowe, suzuma uko wiyumva buri munsi, injira mu matsinda y’urungano agenzurwa, cyangwa usabe ubufasha ku mujyanama wabihuguriwe igihe witeguye kuvugana n’umuntu.'
      ],
      points: [
        'Umugenzi wa AI ukumva nta gucira urubanza, ku manywa na nijoro',
        'Kwandika uyobowe no gukurikirana ibyiyumvo buri munsi',
        'Amatsinda y’urungano agenzurwa kandi y’ibanga',
        'Gusaba ubufasha ku bajyanama bizewe mu ibanga',
        'Ubufasha bwihutirwa: hamagara 112 cyangwa 114',
        'Byose mu Kinyarwanda no mu Cyongereza'
      ],
      faq: [
        {
          q: 'Ese Nzigira ikoreshwa mu ibanga?',
          a: 'Yego. Ushobora gukoresha Nzigira nta konti, nta imeyili, nta nimero ya telefoni. Kugira ngo amateka yawe atabura, ushobora kuyabika ukoresheje urufunguzo rwawe na PIN.'
        },
        {
          q: 'Ese Nzigira iboneka mu Kinyarwanda?',
          a: 'Yego. Ibice byose bya Nzigira bikora mu Kinyarwanda no mu Cyongereza, kandi ushobora guhindura ururimi igihe icyo ari cyo cyose.'
        },
        {
          q: 'Nzigira yamfasha iki?',
          a: 'Umunaniro n’ibizamini, guhangayika n’ubwoba, kwiheba n’agahinda gakabije, agahinda ko kubura uwawe, ihungabana, imibanire n’umuryango, umunaniro w’akazi, no gutegura amasomo cyangwa akazi.'
        },
        {
          q: 'Ese Nzigira isimbura muganga cyangwa ubutabazi bwihutirwa?',
          a: 'Oya. Nzigira ni igikoresho cy’inkunga, ntabwo ari diagnosis cyangwa serivisi y’ubutabazi bwihutirwa. Mu gihe cy’akaga mu Rwanda, hamagara 112, cyangwa 114 (RBC).'
        },
        {
          q: 'Nshobora kuvugana n’umuntu nyawe?',
          a: 'Yego. Uretse umugenzi wa AI n’amatsinda y’urungano, ushobora kohereza ubusabe bwihariye ku mujyanama wizewe.'
        },
        {
          q: 'Nabona he ubufasha ku buzima bwo mu mutwe mu Rwanda?',
          a: 'Ushobora kujya ku kigo nderabuzima cyangwa ku bitaro by’akarere, guhamagara RBC kuri 114, cyangwa 112 mu gihe cy’akaga. Kuri Nzigira ushobora kandi kuganira n’umugenzi wa AI, kwinjira mu itsinda ry’urungano cyangwa kwandikira umujyanama, mu Kinyarwanda cyangwa mu Cyongereza.'
        },
        {
          q: 'Ese Nzigira ni ubuntu?',
          a: 'Yego. Gukoresha Nzigira ni ubuntu. Yubakwa i Kigali, mu Rwanda.'
        }
      ]
    }
  },
  {
    path: '/chat',
    index: true,
    priority: 0.9,
    changefreq: 'monthly',
    en: {
      title: 'AI Mental Health Companion – Talk Anonymously',
      description:
        'Talk about stress, anxiety, low mood or anything on your mind with a caring AI companion, in Kinyarwanda or English. Anonymous, private and available any time.',
      keywords: [
        'AI mental health companion',
        'talk to someone anonymously',
        'mental health chat Rwanda',
        'AI chat for stress and anxiety',
        'someone to talk to',
        ...EN_CORE,
        ...BRAND_KEYWORDS
      ],
      h1: 'Your Nzigira companion',
      intro: [
        'A safe space to slow down, put feelings into words and decide what you need next. The Nzigira companion listens without judgement, in Kinyarwanda or English, at any time of day.',
        'It is a support tool, not a diagnosis. If your words suggest you may be in danger, Nzigira shows emergency contacts in Rwanda and helps you reach a person.'
      ]
    },
    rw: {
      title: 'Umugenzi wa AI – Ganira ku buzima bwo mu mutwe mu ibanga',
      description:
        'Ganira ku munaniro, guhangayika, kwiheba cyangwa icyo ari cyo cyose kikuri ku mutima n’umugenzi wa AI, mu Kinyarwanda cyangwa mu Cyongereza, mu ibanga.',
      keywords: [
        'umugenzi wa AI',
        'kuganira n’umuntu mu ibanga',
        'ubufasha ku munaniro',
        'guhangayika',
        'kwiheba',
        ...RW_CORE,
        ...BRAND_KEYWORDS
      ],
      h1: 'Umugenzi wawe Nzigira',
      intro: [
        'Ahantu hatekanye ho gutuza, kuvuga ibyo wumva no kumenya icyo ukeneye ubu. Umugenzi wa Nzigira akumva nta gucira urubanza, mu Kinyarwanda cyangwa mu Cyongereza, igihe icyo ari cyo cyose.',
        'Ni igikoresho cy’inkunga, ntabwo ari diagnosis. Niba amagambo yawe agaragaza ko ushobora kuba mu kaga, Nzigira ikwereka imirongo y’ubutabazi mu Rwanda ikagufasha kugera ku muntu.'
      ]
    }
  },
  {
    path: '/journal',
    index: true,
    priority: 0.8,
    changefreq: 'monthly',
    en: {
      title: 'Private Guided Journal for Stress and Anxiety',
      description:
        'Write privately with gentle guided prompts to understand stress, anxiety and low mood. Encrypted entries, in Kinyarwanda or English, with no account needed.',
      keywords: [
        'guided journal',
        'mental health journal',
        'journaling prompts for anxiety',
        'private diary online',
        'gratitude journal',
        ...EN_CORE,
        ...BRAND_KEYWORDS
      ],
      h1: 'Guided journal',
      intro: [
        'A few honest sentences can help you notice what you are carrying. Choose a gentle prompt or write freely, tag how you feel, and look back on your entries over time.',
        'Your entries are encrypted and visible only to you.'
      ]
    },
    rw: {
      title: 'Kwandika uyobowe – Igitabo cyawe cy’ibanga',
      description:
        'Andika mu ibanga ukoresheje ibibazo biyobora bigufasha kumva umunaniro, guhangayika n’agahinda. Ibyo wanditse birinzwe, mu Kinyarwanda cyangwa Icyongereza.',
      keywords: [
        'kwandika',
        'igitabo cy’ibanga',
        'kwandika ibyiyumvo',
        'umunaniro',
        'guhangayika',
        ...RW_CORE,
        ...BRAND_KEYWORDS
      ],
      h1: 'Kwandika uyobowe',
      intro: [
        'Interuro nke z’ukuri zishobora kugufasha kubona ibyo witwaza. Hitamo ikibazo kiyobora cyangwa wandike uko ubishaka, werekane uko wiyumva, kandi urebe ibyo wanditse uko igihe kigenda.',
        'Ibyo wanditse birinzwe kandi ni wowe wenyine ubibona.'
      ]
    }
  },
  {
    path: '/mood',
    index: true,
    priority: 0.8,
    changefreq: 'monthly',
    en: {
      title: 'Mood Tracker – Daily Mood Check-in',
      description:
        'Check in with your mood and energy in seconds, notice what affects how you feel, and see your patterns over 7, 30 or 90 days. Private, in Kinyarwanda or English.',
      keywords: [
        'mood tracker',
        'daily mood check-in',
        'mood diary',
        'track anxiety and stress',
        'emotional wellbeing',
        ...EN_CORE,
        ...BRAND_KEYWORDS
      ],
      h1: 'Mood check-in',
      intro: [
        'A quick way to notice how you are, without judgement. Pick a face, rate your energy and note what is affecting you: school, family, friends, sleep, health, money, work or relationships.',
        'Your calendar, trends and mood mix help you notice what lifts you and what weighs you down.'
      ]
    },
    rw: {
      title: 'Ibyiyumvo – Suzuma uko wiyumva buri munsi',
      description:
        'Suzuma uko wiyumva n’imbaraga ufite mu masegonda make, umenye ibikugiraho ingaruka kandi urebe uko wiyumvise mu minsi 7, 30 cyangwa 90. Mu ibanga.',
      keywords: [
        'ibyiyumvo',
        'gukurikirana ibyiyumvo',
        'uko niyumva',
        'umunaniro',
        'guhangayika',
        ...RW_CORE,
        ...BRAND_KEYWORDS
      ],
      h1: 'Kureba uko wiyumva',
      intro: [
        'Uburyo bwihuse bwo kumenya uko uri, nta gucirwaho iteka. Hitamo isura, werekane imbaraga ufite kandi wandike ikikugiraho ingaruka: ishuri, umuryango, inshuti, ibitotsi, ubuzima, amafaranga, akazi cyangwa urukundo.',
        'Kalendari n’imbonerahamwe bigufasha kubona ibigushimisha n’ibikuremerera.'
      ]
    }
  },
  {
    path: '/community',
    index: true,
    priority: 0.8,
    changefreq: 'daily',
    en: {
      title: 'Anonymous Peer Support Groups in Rwanda',
      description:
        'Join moderated, anonymous peer support groups for exams and stress, anxiety, depression, grief, trauma and PTSD, relationships and burnout. In Kinyarwanda or English.',
      keywords: [
        'peer support groups',
        'mental health support group Rwanda',
        'anonymous support group',
        'anxiety support group',
        'depression support group',
        'grief support',
        'PTSD support',
        ...EN_CORE,
        ...BRAND_KEYWORDS
      ],
      h1: 'Anonymous peer communities',
      intro: [
        'Moderated spaces to share experiences with people who understand. Posts use an anonymous alias, and a safety review protects every group.',
        'Groups include School and Exams, Anxiety and Panic, Depression and Low Mood, Grief and Loss, Trauma and Healing, PTSD Support, Relationships and Family, Burnout and Work Stress, Stress and Overwhelm, and Hope and Recovery.'
      ]
    },
    rw: {
      title: 'Amatsinda y’urungano y’ibanga mu Rwanda',
      description:
        'Injira mu matsinda y’urungano agenzurwa kandi y’ibanga: ishuri n’ibizamini, guhangayika, kwiheba, agahinda, ihungabana, imibanire n’umunaniro.',
      keywords: [
        'amatsinda y’urungano',
        'ubufasha bw’urungano',
        'itsinda ry’ubufasha',
        'agahinda',
        'ihungabana',
        'kwiheba',
        ...RW_CORE,
        ...BRAND_KEYWORDS
      ],
      h1: 'Amatsinda y’urungano yihishe',
      intro: [
        'Ahantu hagenzurwa ho gusangiza ibyakubayeho abandi babyumva. Ibyo wanditse bigaragara ku izina ry’irihimbano, kandi isuzuma ry’umutekano ririnda buri tsinda.',
        'Amatsinda arimo: Ishuri n’Ibizamini, Guhangayika n’Ubwoba, Kwiheba, Agahinda n’Igihombo, Ihahamutima no Gukira, Ubufasha kuri PTSD, Imibanire n’Umuryango, Umunaniro w’Akazi, Umunaniro n’Ibyinshi, n’Icyizere n’Gukira.'
      ]
    }
  },
  {
    path: '/counselling',
    index: true,
    priority: 0.9,
    changefreq: 'monthly',
    en: {
      title: 'Talk to a Counsellor Online in Rwanda',
      description:
        'Send a private request to a verified counsellor and get support in Kinyarwanda or English. No clinic visit needed first, and no name or phone number required.',
      keywords: [
        'counsellor Rwanda',
        'online counselling Rwanda',
        'talk to a counsellor',
        'psychologist Rwanda',
        'therapy Rwanda',
        'counselling Kigali',
        ...EN_CORE,
        ...BRAND_KEYWORDS
      ],
      h1: 'Talk to a counsellor',
      intro: [
        'Private, asynchronous support from verified counsellors. Describe what is going on in your own words, choose your language and how urgent it feels, and a counsellor replies in your private thread.',
        'For an emergency, do not wait: call 112, or 114 for the RBC health call centre.'
      ]
    },
    rw: {
      title: 'Vugana n’umujyanama kuri internet mu Rwanda',
      description:
        'Ohereza ubusabe bwihariye ku mujyanama wizewe uhabwe ubufasha mu Kinyarwanda cyangwa Icyongereza. Nta kujya ku kigo nderabuzima mbere, nta zina rikenewe.',
      keywords: [
        'umujyanama',
        'ubujyanama',
        'ubujyanama kuri internet',
        'kuvugana n’umujyanama',
        'umuganga w’indwara zo mu mutwe',
        ...RW_CORE,
        ...BRAND_KEYWORDS
      ],
      h1: 'Vugana n’umujyanama',
      intro: [
        'Ubufasha bwihariye buva ku bajyanama bizewe. Sobanura ibikubayeho mu magambo yawe, uhitemo ururimi n’uburyo byihutirwa, maze umujyanama agusubize mu biganiro byanyu by’ibanga.',
        'Mu gihe cy’akaga, ntutegereze: hamagara 112, cyangwa 114 (RBC).'
      ]
    }
  },
  {
    path: '/crisis',
    index: true,
    priority: 0.9,
    changefreq: 'monthly',
    en: {
      title: 'Mental Health Crisis Help in Rwanda – Call 112 or 114',
      description:
        'If you or someone you know is in danger or thinking about suicide, get help now. Emergency services in Rwanda: 112. RBC health call centre: 114. Verified local contacts.',
      keywords: [
        'mental health crisis Rwanda',
        'suicide prevention Rwanda',
        'emergency number Rwanda',
        'crisis helpline Rwanda',
        '114 Rwanda',
        '112 Rwanda',
        'urgent help',
        ...BRAND_KEYWORDS
      ],
      h1: 'Crisis support',
      intro: [
        'You do not have to explain everything perfectly to ask for help. If you are in danger now, call emergency services on 112, or the RBC health call centre on 114.',
        'Nzigira also lists verified local contacts in Rwanda, including the RBC health call centre, the child help line and gender-based violence support.'
      ]
    },
    rw: {
      title: 'Ubufasha bwihutirwa mu Rwanda – Hamagara 112 cyangwa 114',
      description:
        'Niba wowe cyangwa uwo uzi ari mu kaga cyangwa atekereza kwiyahura, saba ubufasha ubu. Ubutabazi bwihutirwa: 112. Ikigo cy’ubuzima RBC: 114.',
      keywords: [
        'ubufasha bwihutirwa',
        'kwirinda kwiyahura',
        'nimero y’ubutabazi mu Rwanda',
        '114',
        '112',
        'ubutabazi',
        ...BRAND_KEYWORDS
      ],
      h1: 'Ubufasha bwihutirwa',
      intro: [
        'Ntugomba gusobanura byose neza kugira ngo usabe ubufasha. Niba uri mu kaga ubu, hamagara ubutabazi bwihutirwa kuri 112, cyangwa ikigo cy’ubuzima RBC kuri 114.',
        'Nzigira igaragaza kandi indi mirongo yizewe yo mu Rwanda, irimo ikigo cy’ubuzima RBC, umurongo w’abana n’uwo kurwanya ihohoterwa rishingiye ku gitsina.'
      ]
    }
  },
  {
    path: '/career',
    index: true,
    priority: 0.7,
    changefreq: 'monthly',
    en: {
      title: 'Future Paths – Calm Study and Career Guidance',
      description:
        'Unsure what to study or which job fits you? Explore your interests, subjects and work options calmly, with gentle guidance for young people in Rwanda.',
      keywords: [
        'career guidance Rwanda',
        'what to study',
        'university course choice Rwanda',
        'career advice for students',
        'study options Rwanda',
        ...BRAND_KEYWORDS
      ],
      h1: 'Explore your future path',
      intro: [
        'A gentle space to explore your interests, subjects and work. Feeling unsure about the future is normal.',
        'Answer a few questions and get calm, practical ideas for studies and careers to explore next, in Kinyarwanda or English.'
      ]
    },
    rw: {
      title: 'Inzira z’ejo hazaza – Inama ku masomo n’akazi',
      description:
        'Ntuzi icyo wiga cyangwa akazi kakubereye? Tekereza ku byo ukunda, amasomo n’akazi utuje, uhabwe inama zoroheje zigenewe urubyiruko rwo mu Rwanda.',
      keywords: [
        'inama ku kazi',
        'guhitamo amasomo',
        'kaminuza',
        'akazi',
        'urubyiruko',
        'abanyeshuri',
        ...BRAND_KEYWORDS
      ],
      h1: 'Shakisha inzira y’ejo hazaza hawe',
      intro: [
        'Umwanya w’ubushake wo gusuzuma ibyo ukunda, amasomo n’akazi. Kutizera ejo hazaza ni ibisanzwe.',
        'Subiza ibibazo bike maze uhabwe ibitekerezo bituje kandi bifatika ku masomo n’akazi wasuzuma, mu Kinyarwanda cyangwa mu Cyongereza.'
      ]
    }
  },
  {
    path: '/about',
    index: true,
    priority: 0.6,
    changefreq: 'monthly',
    en: {
      title: 'About Nzigira Wellness TrustPoint – Mental Health, Psychosocial Support and Protection in Rwanda',
      description:
        'Nzigira Wellness TrustPoint connects young women, adolescents and vulnerable communities in Rwanda with mental health information, psychosocial support, protection resources and empowerment opportunities, in Kinyarwanda and English.',
      keywords: [
        'about Nzigira',
        'Urumuri',
        'youth mental health Rwanda',
        'bilingual mental health platform',
        'psychosocial support Rwanda',
        'gender-based violence support Rwanda',
        'child protection Rwanda',
        'Kinyarwanda mental health',
        ...BRAND_KEYWORDS
      ],
      h1: 'About Nzigira Wellness TrustPoint',
      intro: [
        'Nzigira Wellness TrustPoint is a free digital support platform built in Kigali, Rwanda. It closes gaps in access to mental health information, psychosocial support, protection resources and empowerment opportunities, particularly for young women, adolescents and other vulnerable communities, in Kinyarwanda and English.',
        'Many people live with mental health challenges, gender-based violence, domestic violence, child abuse, anxiety, depression and other forms of vulnerability. Our goal is to promote healing, resilience, safety, dignity and wellbeing, so that no one has to face these challenges alone.',
        'It brings together an AI companion, a private journal, a mood tracker, moderated peer groups, written counselling and verified crisis contacts. It does not diagnose and does not replace professional or emergency care.'
      ],
      points: [
        'Start without an account. Save your history later with a private key and PIN if you want to.',
        'Messages, journal entries and mood notes are stored encrypted. You can export or delete your data.',
        'Messages that may show serious distress are flagged for a human to review, and crisis contacts are shown right away.',
        'Crisis numbers are checked against official sources, and counsellors are invited and approved by the administrator before anyone can reach them.',
        'The mental health guides are based on World Health Organization information and written for young people in Rwanda.',
        'Nzigira is developed and evaluated as a final-year Bachelor of Information Technology research project.'
      ]
    },
    rw: {
      title: 'Ibyerekeye Nzigira Wellness TrustPoint – Ubuzima bwo mu mutwe, ubufasha n’uburinzi mu Rwanda',
      description:
        'Nzigira Wellness TrustPoint ihuza abakobwa n’abagore bakiri bato, ingimbi n’abangavu n’abandi bari mu bihe by’intege nke n’amakuru ku buzima bwo mu mutwe, ubufasha mu mitekerereze n’imibanire, uburyo bwo kurindwa n’amahirwe yo kwiteza imbere.',
      keywords: [
        'ibyerekeye Nzigira',
        'Urumuri',
        'ubuzima bwo mu mutwe',
        'urubyiruko',
        'ihohoterwa rishingiye ku gitsina',
        'kurengera abana',
        'Kinyarwanda',
        ...BRAND_KEYWORDS
      ],
      h1: 'Ibyerekeye Nzigira Wellness TrustPoint',
      intro: [
        'Nzigira Wellness TrustPoint ni urubuga rw’ikoranabuhanga rw’ubuntu rwubakwa i Kigali, mu Rwanda, rukoresha Ikinyarwanda n’Icyongereza. Rworohereza abantu kubona amakuru ku buzima bwo mu mutwe, ubufasha mu mitekerereze n’imibanire, uburyo bwo kurindwa n’amahirwe yo kwiteza imbere, cyane cyane abakobwa n’abagore bakiri bato, ingimbi n’abangavu n’abandi bari mu bihe by’intege nke.',
        'Intego yacu ni uguteza imbere gukira, ubudaheranwa, umutekano, icyubahiro n’imibereho myiza, kugira ngo hatagira uhura n’ibi bibazo wenyine.',
        'Ruhuriza hamwe umugenzi wa AI, aho kwandika wiherereye, gukurikirana ibyiyumvo, amatsinda agenzurwa, ubujyanama bwanditse n’imirongo y’ubutabazi yizewe. Ntirusuzuma indwara kandi ntirusimbura abaganga cyangwa ubutabazi bwihutirwa.'
      ],
      points: [
        'Tangira nta konti. Niba ubishaka, bika amateka yawe nyuma ukoresheje urufunguzo rwawe n’umubare w’ibanga.',
        'Ubutumwa, ibyo wanditse n’ibyiyumvo bibikwa mu ibanga (byahishwe). Ushobora kubikuraho cyangwa kubisiba.',
        'Ubutumwa bugaragaza agahinda gakomeye bugenzurwa n’umuntu, kandi imirongo y’ubutabazi igahita igaragara.',
        'Nimero z’ubutabazi zigenzurwa ku masoko yemewe, kandi abajyanama batumirwa bakemezwa n’ubuyobozi mbere y’uko hagira ubageraho.',
        'Inyigisho ku buzima bwo mu mutwe zishingiye ku makuru y’Umuryango w’Abibumbye wita ku buzima (OMS/WHO) kandi zandikiwe urubyiruko rwo mu Rwanda.',
        'Nzigira ikorwa kandi igasuzumwa nk’umushinga w’ubushakashatsi wo gusoza amasomo ya Bachelor mu ikoranabuhanga (Information Technology).'
      ]
    }
  },
  // Mental health guides: the index, then one page per topic (see guides.ts).
  {
    path: '/learn',
    index: true,
    priority: 0.8,
    changefreq: 'monthly',
    en: { ...GUIDES_INDEX.en, keywords: [...GUIDES_INDEX.en.keywords, ...BRAND_KEYWORDS], intro: [...GUIDES_INDEX.en.intro], points: GUIDES.map((guide) => `${guide.en.h1}: ${guide.en.summary}`) },
    rw: { ...GUIDES_INDEX.rw, keywords: [...GUIDES_INDEX.rw.keywords, ...BRAND_KEYWORDS], intro: [...GUIDES_INDEX.rw.intro], points: GUIDES.map((guide) => `${guide.rw.h1}: ${guide.rw.summary}`) }
  },
  ...GUIDES.map(
    (guide): SeoPage => ({
      path: `/learn/${guide.slug}`,
      kind: 'guide',
      sources: guide.sources,
      index: true,
      priority: 0.8,
      changefreq: 'monthly',
      en: { ...guide.en, keywords: [...guide.en.keywords, ...BRAND_KEYWORDS] },
      rw: { ...guide.rw, keywords: [...guide.rw.keywords, ...BRAND_KEYWORDS] }
    })
  ),
  // Private or personal tools: reachable, but kept out of search results.
  {
    path: '/settings',
    index: false,
    priority: 0,
    changefreq: 'yearly',
    en: {
      title: 'Privacy and settings',
      description: 'Control your language, your saved history and your data on Nzigira.',
      keywords: [],
      h1: 'Privacy and settings',
      intro: ['Control your language, your saved history and your data.']
    },
    rw: {
      title: 'Ibanga n’igenamiterere',
      description: 'Genzura ururimi, amateka wabitse n’amakuru yawe kuri Nzigira.',
      keywords: [],
      h1: 'Ibanga n’igenamiterere',
      intro: ['Genzura ururimi, amateka wabitse n’amakuru yawe.']
    }
  },
  {
    path: '/feedback',
    index: false,
    priority: 0,
    changefreq: 'yearly',
    en: {
      title: 'Feedback',
      description: 'Tell us how Nzigira works for you.',
      keywords: [],
      h1: 'Feedback',
      intro: ['Tell us how Nzigira works for you.']
    },
    rw: {
      title: 'Ibitekerezo',
      description: 'Tubwire uko Nzigira igufasha.',
      keywords: [],
      h1: 'Ibitekerezo',
      intro: ['Tubwire uko Nzigira igufasha.']
    }
  },
  {
    path: '/dashboard',
    index: false,
    priority: 0,
    changefreq: 'yearly',
    en: {
      title: 'Counsellor desk',
      description: 'Sign-in area for Nzigira counsellors.',
      keywords: [],
      h1: 'Counsellor desk',
      intro: ['Sign-in area for Nzigira counsellors.']
    },
    rw: {
      title: 'Ibiro by’umujyanama',
      description: 'Aho abajyanama ba Nzigira binjirira.',
      keywords: [],
      h1: 'Ibiro by’umujyanama',
      intro: ['Aho abajyanama ba Nzigira binjirira.']
    }
  },
  {
    path: '/admin',
    index: false,
    priority: 0,
    changefreq: 'yearly',
    en: {
      title: 'Admin',
      description: 'Nzigira administration.',
      keywords: [],
      h1: 'Admin',
      intro: ['Nzigira administration.']
    },
    rw: {
      title: 'Ubuyobozi',
      description: 'Ubuyobozi bwa Nzigira.',
      keywords: [],
      h1: 'Ubuyobozi',
      intro: ['Ubuyobozi bwa Nzigira.']
    }
  },
  {
    path: '/staff/join',
    index: false,
    priority: 0,
    changefreq: 'yearly',
    en: {
      title: 'Join as a counsellor',
      description: 'Accept an invitation to counsel on Nzigira.',
      keywords: [],
      h1: 'Join Nzigira as a counsellor',
      intro: ['Accept an invitation to counsel on Nzigira.']
    },
    rw: {
      title: 'Injira nk’umujyanama',
      description: 'Emera ubutumire bwo kuba umujyanama kuri Nzigira.',
      keywords: [],
      h1: 'Injira muri Nzigira nk’umujyanama',
      intro: ['Emera ubutumire bwo kuba umujyanama kuri Nzigira.']
    }
  }
];

/** Links shown in the static navigation, in this order. */
export const NAV_PATHS = ['/', '/chat', '/journal', '/mood', '/community', '/counselling', '/learn', '/career', '/crisis', '/about'];

export const NAV_LABELS: Record<SeoLanguage, Record<string, string>> = {
  en: {
    '/learn': 'Guides',
    '/': 'Home',
    '/chat': 'AI companion',
    '/journal': 'Journal',
    '/mood': 'Mood tracker',
    '/community': 'Peer groups',
    '/counselling': 'Counselling',
    '/career': 'Future paths',
    '/crisis': 'Crisis help',
    '/about': 'About'
  },
  rw: {
    '/learn': 'Inyigisho',
    '/': 'Ahabanza',
    '/chat': 'Umugenzi wa AI',
    '/journal': 'Kwandika',
    '/mood': 'Ibyiyumvo',
    '/community': 'Amatsinda',
    '/counselling': 'Ubujyanama',
    '/career': 'Inzira z’ejo hazaza',
    '/crisis': 'Ubufasha bwihutirwa',
    '/about': 'Ibyerekeye'
  }
};

export const UI_TEXT: Record<SeoLanguage, { switchTo: string; loading: string; emergency: string; tagline: string }> = {
  en: {
    switchTo: 'Soma mu Kinyarwanda',
    loading: 'Loading Nzigira…',
    emergency: 'In danger now? Call 112, or 114 for the RBC health call centre.',
    tagline: 'A little light for the mind'
  },
  rw: {
    switchTo: 'Read in English',
    loading: 'Nzigira irimo gufunguka…',
    emergency: 'Uri mu kaga ubu? Hamagara 112, cyangwa 114 (RBC).',
    tagline: 'Umucyo muto w’ubwenge'
  }
};

/** Path without the /rw prefix ("/rw/mood" -> "/mood", "/rw" -> "/"). */
export function basePath(pathname: string): string {
  if (pathname === '/rw' || pathname === '/rw/') return '/';
  if (pathname.startsWith('/rw/')) return pathname.slice(3) || '/';
  return pathname || '/';
}

/** The address of a page in a language ("/mood", "rw" -> "/rw/mood"). */
export function localizedPath(path: string, language: SeoLanguage): string {
  const clean = basePath(path);
  if (language === 'en') return clean;
  return clean === '/' ? '/rw' : `/rw${clean}`;
}

export function findSeoPage(path: string): SeoPage | undefined {
  const clean = basePath(path).replace(/\/+$/, '') || '/';
  return SEO_PAGES.find((page) => page.path === clean);
}

export function pageTitle(copy: SeoCopy): string {
  return copy.fullTitle ? copy.title : `${copy.title} | ${SITE_NAME}`;
}
