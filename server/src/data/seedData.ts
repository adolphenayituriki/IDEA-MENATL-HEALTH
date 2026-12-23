export const crisisContactsSeed = [
  {
    name: 'Rwanda Emergency Services',
    phone: '112',
    description: {
      en: 'Police and emergency response. Call if you or someone else is in immediate danger.',
      rw: 'Polisi n’ubutabazi bwihutirwa. Hamagara niba wowe cyangwa undi ari mu kaga gahita.'
    },
    category: 'emergency',
    sourceUrl: 'https://www.gov.rw/emergency',
    verifiedAt: new Date('2026-12-04T00:00:00.000Z'),
    priority: 1
  },
  {
    name: 'Ambulance',
    phone: '912',
    description: {
      en: 'National ambulance service for urgent medical help.',
      rw: 'Serivisi y’ambulansi y’igihugu ku bufasha bw’ubuvuzi bwihutirwa.'
    },
    category: 'emergency',
    sourceUrl: 'https://www.gov.rw/emergency',
    verifiedAt: new Date('2026-12-04T00:00:00.000Z'),
    priority: 2
  },
  {
    name: 'RBC Health Call Centre',
    phone: '114',
    description: {
      en: 'Toll-free Rwanda Biomedical Centre health line. The Rwanda Psychological Society directs people in a mental health crisis to 114.',
      rw: 'Nimero y’ubuntu y’Ikigo gishinzwe ubuzima RBC. Umuryango w’abanyamwuga mu by’ubuzima bwo mu mutwe werekeza abantu bari mu kaga kuri 114.'
    },
    category: 'health',
    sourceUrl: 'https://rbc.gov.rw/locate-our-services',
    verifiedAt: new Date('2026-12-04T00:00:00.000Z'),
    priority: 3
  },
  {
    name: 'Child Help Line',
    phone: '116',
    description: {
      en: 'Toll-free line for children and young people who need help or protection.',
      rw: 'Nimero y’ubuntu ku bana n’urubyiruko rukeneye ubufasha cyangwa kurindwa.'
    },
    category: 'child',
    sourceUrl: 'https://www.gov.rw/emergency',
    verifiedAt: new Date('2026-12-04T00:00:00.000Z'),
    priority: 4
  },
  {
    name: 'Gender-Based Violence Helpline',
    phone: '3512',
    description: {
      en: 'Toll-free support line for gender-based violence and abuse.',
      rw: 'Nimero y’ubuntu y’ubufasha ku ihohoterwa rishingiye ku gitsina n’ihohoterwa.'
    },
    category: 'gbv',
    sourceUrl: 'https://www.gov.rw/emergency',
    verifiedAt: new Date('2026-12-04T00:00:00.000Z'),
    priority: 5
  },
  {
    name: 'Mental Health First',
    phone: '8015',
    description: {
      en: 'Counselling helpline in Kigali. Hours published as Monday to Friday 08:00-17:00 and Saturday 08:00-12:30.',
      rw: 'Nimero y’ubujyanama i Kigali. Amasaha yatangajwe ni Kuwa mbere–Kuwa gatanu 08:00–17:00 na Kuwa gatandatu 08:00–12:30.'
    },
    category: 'counselling',
    sourceUrl: 'https://mentalhealth-first.org/contact-us/',
    verifiedAt: new Date('2026-12-04T00:00:00.000Z'),
    priority: 6
  }
];

export const communitiesSeed = [
  {
    slug: 'school-and-exams',
    name: { en: 'School and Exams', rw: 'Ishuri n’Ibizamini' },
    description: {
      en: 'A calm space for study pressure, exams, and campus life.',
      rw: 'Ahantu hatuje ho kuganira ku munaniro w’ishuri, ibizamini n’ubuzima bwa kaminuza.'
    },
    rules: [
      { en: 'Share support, not diagnosis or medication advice.', rw: 'Tanga inkunga, ntabwo ari diagnosis cyangwa inama z’imiti.' },
      { en: 'Respect anonymity and never share someone’s story outside the group.', rw: 'Heshima ubwigenge kandi ntukwirakire inkuru y’undi hanze y’itsinda.' },
      { en: 'If someone is in danger, encourage them to call 112 or 114.', rw: 'Niba umuntu ari mu kaga, mumusabe guhamagara 112 cyangwa 114.' }
    ],
    displayColor: '#2f6f62'
  },
  {
    slug: 'gender-based-violence',
    name: { en: 'Gender-Based Violence Support', rw: 'Ubufasha ku Ihohoterwa Rishingiye ku Gitsina' },
    description: {
      en: 'A safe space where anyone affected by gender-based violence is believed, heard and helped to find protection and support.',
      rw: 'Ahantu hizewe aho buri wese wagizweho ingaruka n’ihohoterwa rishingiye ku gitsina yemerwa, yumvwa kandi agafashwa kubona uburinzi n’ubufasha.'
    },
    rules: [
      { en: 'Believe and respect each person. Never blame anyone for what was done to them.', rw: 'Emera kandi wubahe buri muntu. Ntukagire uwo ushinja ibyo yakorewe.' },
      { en: 'Do not share names, places or photos that could identify anyone.', rw: 'Ntugashyireho amazina, ahantu cyangwa amafoto byatuma hagira umenyekana.' },
      { en: 'In danger? Call 112, or 3512 for gender-based violence help (116 for a child).', rw: 'Uri mu kaga? Hamagara 112, cyangwa 3512 ku bufasha ku ihohoterwa rishingiye ku gitsina (116 ku mwana).' }
    ],
    displayColor: '#6d4c9f'
  },
  {
    slug: 'grief-and-loss',
    name: { en: 'Grief and Loss', rw: 'Agahinda n’Igihombo' },
    description: {
      en: 'For losses, mourning, and the days that feel heavy.',
      rw: 'Ku byerekeye igihombo, kwibuka, n’iminsi iremereye.'
    },
    rules: [
      { en: 'Not everyone grieves in the same way.', rw: 'Abantu ntibicuza ku buryo bumwe.' },
      { en: 'Do not pressure anyone to share details.', rw: 'Ntukakure umuntu ku ngufu kugira ngo abone amakuru.' },
      { en: 'Use the crisis contacts when someone may be unsafe.', rw: 'Koresha nimero z’ubufasha bwihutirwa iyo umuntu ashobora kuba atatekanye.' }
    ],
    displayColor: '#7c5c8f'
  },
  {
    slug: 'relationships-and-family',
    name: { en: 'Relationships and Family', rw: 'Imibanire n’Umuryango' },
    description: {
      en: 'Talk about friendship, family, love, and boundaries.',
      rw: 'Ganira ku busabane, umuryango, urukundo n’imipaka.'
    },
    rules: [
      { en: 'No naming or identifying other people.', rw: 'Ntuvuge amazina cyangwa ibimenyetso by’abandi.' },
      { en: 'Challenge ideas gently; avoid shaming.', rw: 'Tanura ibitekerezo mu bugwaneza; ntukosore umuntu nk’umunyagihano.' },
      { en: 'Counsellors review reported posts.', rw: 'Abajyanama basuzuma ibyasabwe ko birebwa.' }
    ],
    displayColor: '#b26a4b'
  },
  {
    slug: 'hope-and-recovery',
    name: { en: 'Hope and Recovery', rw: 'Icyizere n’Gukira' },
    description: {
      en: 'Small wins, coping ideas, and stories of moving forward.',
      rw: 'Intsinzi nto, uburyo bwo kwihangana n’inkuru zo gutera imbere.'
    },
    rules: [
      { en: 'Celebrate small steps without comparing journeys.', rw: 'Shimira intambwe nto utagereranya ingendo.' },
      { en: 'Do not promise a cure or tell people to stop treatment.', rw: 'Ntuvuge ko hari umuti wuzuye cyangwa ngo ubwire umuntu guhagarika ubuvuzi.' },
      { en: 'Moderators may hide unsafe advice.', rw: 'Abagenzuzi bashobora guhisha inama ziteye akaga.' }
    ],
    displayColor: '#4b7f9e'
  },
  {
    slug: 'anxiety-and-panic',
    name: { en: 'Anxiety and Panic', rw: 'Guhangayika n’Ubwoba' },
    description: {
      en: 'For worry, racing thoughts, panic, and grounding together.',
      rw: 'Ku mpungenge, ibitekerezo byihuse, ubwoba n’uburyo bwo kwituza hamwe.'
    },
    rules: [
      { en: 'No diagnosis or medication advice.', rw: 'Nta diagnosis cyangwa inama z’imiti.' },
      { en: 'Share what helps you feel grounded.', rw: 'Sangiza ibikufasha kwiyumva uri mu mutekano.' },
      { en: 'Encourage professional help when panic keeps returning.', rw: 'Shishikariza ubufasha bw’umwuga iyo ubwoba buguma busubira.' }
    ],
    displayColor: '#c49a45'
  },
  {
    slug: 'depression-and-low-mood',
    name: { en: 'Depression and Low Mood', rw: 'Kwiheba n’Ibyiyumvo Bito' },
    description: {
      en: 'A gentle place for low energy, sadness, and days when getting up is hard.',
      rw: 'Ahantu hatuje ku mbaraga nke, agahinda n’iminsi igoye guhaguruka.'
    },
    rules: [
      { en: 'Do not tell people to simply be positive.', rw: 'Ntukabwire umuntu kugira ngo yumve neza gusa.' },
      { en: 'No cure promises or advice to stop treatment.', rw: 'Nta kwemeranya ko hari umuti wuzuye cyangwa guhagarika ubuvuzi.' },
      { en: 'Encourage a counsellor or health worker when support is needed.', rw: 'Shishikariza umujyanama cyangwa umukozi w’ubuzima iyo inkunga ikenewe.' }
    ],
    displayColor: '#5b6f9e'
  },
  {
    slug: 'ptsd-support',
    name: { en: 'PTSD Support', rw: 'Ubufasha kuri PTSD' },
    description: {
      en: 'Support after frightening experiences, at your own pace and without pressure.',
      rw: 'Inkunga nyuma y’ibyabaye biteye ubwoba, ku buryo bwawe nta gahato.'
    },
    rules: [
      { en: 'Do not pressure anyone to describe painful details.', rw: 'Ntukakure umuntu ku ngufu kuvuga ibintu bibabaza.' },
      { en: 'Use a content note before difficult descriptions.', rw: 'Koresha ikimenyetso cy’ibirimo mbere y’ibisobanuro bikomeye.' },
      { en: 'Encourage trauma-informed professional support.', rw: 'Shishikariza ubufasha bw’umwuga buzingira ihahamutima.' }
    ],
    displayColor: '#8f3d4b'
  },
  {
    slug: 'trauma-and-healing',
    name: { en: 'Trauma and Healing', rw: 'Ihahamutima no Gukira' },
    description: {
      en: 'A slow, respectful space for healing after painful events.',
      rw: 'Ahantu buhoro kandi hubahana ho gukura nyuma y’ibyabaye bibabaza.'
    },
    rules: [
      { en: 'Respect each person’s pace and privacy.', rw: 'Heshima urugendo n’ubwigenge bya buri muntu.' },
      { en: 'Do not compare trauma or rank pain.', rw: 'Ntugereranye ihahamutima cyangwa ngo upime ububabare.' },
      { en: 'Share coping ideas, not graphic details.', rw: 'Sangiza uburyo bwo kwihangana, ntabwo ari amakuru ababaza.' }
    ],
    displayColor: '#7a4f6f'
  },
  {
    slug: 'burnout-and-work-stress',
    name: { en: 'Burnout and Work Stress', rw: 'Umunaniro w’Akazi' },
    description: {
      en: 'For exhaustion, pressure, and finding sustainable ways to keep going.',
      rw: 'Ku munaniro, umuvuduko n’uburyo burambye bwo gukomeza.'
    },
    rules: [
      { en: 'Do not glorify overwork or sleeplessness.', rw: 'Ntushimire gukora cyane cyangwa kudarya.' },
      { en: 'Share rest and boundary ideas.', rw: 'Sangiza uburyo bwo kuruhuka n’imipaka.' },
      { en: 'Encourage support when stress affects health.', rw: 'Shishikariza inkunga iyo umunaniro ugira ingaruka ku buzima.' }
    ],
    displayColor: '#b26a4b'
  },
  {
    slug: 'stress-and-overwhelm',
    name: { en: 'Stress and Overwhelm', rw: 'Umunaniro n’Ibyinshi' },
    description: {
      en: 'For the days when everything feels like too much at once.',
      rw: 'Ku minsi ibintu byose byumvikana nk’ibirenze imbaraga.'
    },
    rules: [
      { en: 'Break things down without minimizing them.', rw: 'Tandukanya ibintu utabikuraho agaciro.' },
      { en: 'Share one next step, not a list of demands.', rw: 'Sangiza intambwe imwe ikurikira, ntabwo ari urutonde rw’ibisabwa.' },
      { en: 'Use crisis contacts if stress becomes unsafe.', rw: 'Koresha nimero z’ubufasha bwihutirwa iyo umunaniro utekanye.' }
    ],
    displayColor: '#4b7f9e'
  }
];

/**
 * Groups added after launch: put into an existing database once (see SeedMarker), never again.
 * `after` places the group straight after that one in the list (groups are listed oldest first).
 */
export const communitiesAddedLater: Array<{ slug: string; after?: string }> = [
  { slug: 'gender-based-violence', after: 'school-and-exams' }
];

export const journalPrompts = [
  {
    id: 'check-in',
    prompt: {
      en: 'What feeling has been closest to you today, and where do you notice it in your body?',
      rw: 'Ni ayahe marangamutima wumvise cyane uyu munsi, kandi uyumva he mu mubiri wawe?'
    }
  },
  {
    id: 'small-win',
    prompt: {
      en: 'What is one small thing you did today that took effort or courage?',
      rw: 'Ni iki kimwe gito wakoze uyu munsi cyasabye imbaraga cyangwa ubutwari?'
    }
  },
  {
    id: 'worry',
    prompt: {
      en: 'What is one worry on your mind, and what part of it can you control?',
      rw: 'Ni iyihe mpungenge iri ku mutima wawe, kandi ni ikihe gice cyayo ushobora kugenzura?'
    }
  },
  {
    id: 'gratitude',
    prompt: {
      en: 'What is one moment today, however small, that felt okay?',
      rw: 'Ni akahe kanya k’uyu munsi, n’ubwo kaba gato, wumvise umeze neza?'
    }
  },
  {
    id: 'next-step',
    prompt: {
      en: 'What is one kind next step you can take for yourself tomorrow?',
      rw: 'Ni ikihe kintu cyiza ushobora kwikorera ejo?'
    }
  },
  {
    // Not a question: lets people write about anything without answering a prompt.
    id: 'free-write',
    prompt: {
      en: 'Free writing',
      rw: 'Kwandika ku bushake'
    }
  }
];

export const moodLabels = [
  { score: 1, en: 'Very low', rw: 'Biteye impungenge cyane', color: '#8f3d4b' },
  { score: 2, en: 'Low', rw: 'Biteye impungenge', color: '#b26a4b' },
  { score: 3, en: 'Okay', rw: 'Biteye neza gato', color: '#c49a45' },
  { score: 4, en: 'Good', rw: 'Byiza', color: '#4b7f9e' },
  { score: 5, en: 'Very good', rw: 'Byiza cyane', color: '#2f6f62' }
];
