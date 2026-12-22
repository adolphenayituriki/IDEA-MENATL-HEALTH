/**
 * Mental health guides: plain-language pages that answer what young people in Rwanda search for,
 * in English and Kinyarwanda. They are general information, never a diagnosis, and each one
 * points to the companion, a counsellor and crisis help.
 * Pure data (no browser APIs): the build turns it into static pages and the app renders it too.
 */

export interface GuideSection {
  heading: string;
  text?: string;
  items?: string[];
}

export interface GuideCopy {
  /** Search result title (the brand is appended). */
  title: string;
  /** About 140 to 160 characters. */
  description: string;
  keywords: string[];
  h1: string;
  /** One line shown on guide cards. */
  summary: string;
  intro: string[];
  sections: GuideSection[];
  faq: Array<{ q: string; a: string }>;
}

export interface Guide {
  slug: string;
  /** Which part of the app the guide leads to first. */
  next: '/chat' | '/counselling' | '/crisis' | '/community' | '/journal';
  sources: Array<{ name: string; url: string }>;
  en: GuideCopy;
  rw: GuideCopy;
}

const WHO_ADOLESCENTS = { name: 'WHO – Mental health of adolescents', url: 'https://www.who.int/news-room/fact-sheets/detail/adolescent-mental-health' };

export const GUIDES: Guide[] = [
  {
    slug: 'stress',
    next: '/chat',
    sources: [{ name: 'WHO – Stress', url: 'https://www.who.int/news-room/questions-and-answers/item/stress' }, WHO_ADOLESCENTS],
    en: {
      title: 'Stress: Signs and What Helps – A Guide for Young People in Rwanda',
      description:
        'Feeling stressed by exams, family, money or work? Learn the common signs of stress, simple things that help, and when to talk to someone. In English and Kinyarwanda.',
      keywords: ['stress', 'exam stress', 'how to manage stress', 'stress symptoms', 'stress Rwanda', 'student stress Rwanda'],
      h1: 'Stress: signs and what helps',
      summary: 'Exams, family, money, work: how to notice stress and ease it.',
      intro: [
        'Stress is the body and mind reacting to pressure. A little stress can help you focus before an exam. Too much, for too long, can affect your sleep, your mood and your health.',
        'Many young people in Rwanda carry pressure from school, family expectations, money and the search for work. You are not weak for feeling it, and there are simple ways to ease it.'
      ],
      sections: [
        {
          heading: 'Common signs of stress',
          items: [
            'Trouble falling asleep, or waking up tired',
            'Headaches, a tight chest or stomach problems',
            'Feeling irritable, worried or easily overwhelmed',
            'Finding it hard to concentrate or make decisions',
            'Eating much more or much less than usual',
            'Pulling away from friends or things you enjoy'
          ]
        },
        {
          heading: 'What can help',
          items: [
            'Slow breathing: in for 4 seconds, hold for 4, out for 6. Repeat a few times.',
            'Break big tasks into small steps and do the first small one today.',
            'Move your body: a walk, sport or dancing helps release tension.',
            'Keep a regular sleep time and limit your phone before bed.',
            'Talk to someone you trust, or write down what is on your mind.',
            'Notice what you can control, and let go of what you cannot for now.'
          ]
        },
        {
          heading: 'When to get more help',
          text: 'Talk to a counsellor if stress lasts for weeks, stops you from studying or working, or if you use alcohol or drugs to cope. If you ever feel you cannot keep yourself safe, call 112 or 114 right away.'
        }
      ],
      faq: [
        { q: 'Is stress the same as anxiety?', a: 'Not exactly. Stress usually comes from a clear pressure, like exams, and eases when the pressure ends. Anxiety is worry that stays even without a clear cause. They often come together.' },
        { q: 'How can I manage exam stress?', a: 'Plan short study blocks with breaks, sleep well before the exam, eat regular meals and use slow breathing when you feel panic rising. Asking teachers or friends for help is a strength.' }
      ]
    },
    rw: {
      title: 'Umunaniro (stress): Ibimenyetso n’icyagufasha – Ku rubyiruko rwo mu Rwanda',
      description:
        'Wumva unaniwe kubera ibizamini, umuryango, amafaranga cyangwa akazi? Menya ibimenyetso by’umunaniro, ibyagufasha n’igihe cyo kuvugana n’umuntu.',
      keywords: ['umunaniro', 'stress', 'umunaniro w’ibizamini', 'kurwanya umunaniro', 'ibimenyetso by’umunaniro', 'ubuzima bwo mu mutwe'],
      h1: 'Umunaniro (stress): ibimenyetso n’icyagufasha',
      summary: 'Ibizamini, umuryango, amafaranga, akazi: uko wamenya umunaniro n’uko wawugabanya.',
      intro: [
        'Umunaniro (stress) ni uko umubiri n’ubwenge byitwara iyo uhuye n’igitutu. Umunaniro muke ushobora kugufasha kwitegura ikizamini. Iyo ubaye mwinshi kandi ukamara igihe kirekire, ushobora kugira ingaruka ku bitotsi, ku byiyumvo no ku buzima bwawe.',
        'Urubyiruko rwinshi mu Rwanda rufite igitutu gituruka ku ishuri, ku byo umuryango ubategerejeho, ku mafaranga no gushaka akazi. Kubyumva ntibisobanura ko uri umunyantege nke, kandi hari uburyo bworoshye bwo kubigabanya.'
      ],
      sections: [
        {
          heading: 'Ibimenyetso bikunze kugaragara',
          items: [
            'Kubura ibitotsi, cyangwa kubyuka ukinaniwe',
            'Kurwara umutwe, kumva igituza gifunganye cyangwa kurwara mu nda',
            'Kurakara vuba, guhangayika cyangwa kumva ibintu bikurenze',
            'Kunanirwa kwibanda ku kintu cyangwa gufata ibyemezo',
            'Kurya cyane cyangwa kurya bike kurusha uko bisanzwe',
            'Kwitarura inshuti cyangwa ibintu wakundaga'
          ]
        },
        {
          heading: 'Icyagufasha',
          items: [
            'Guhumeka buhoro: injiza umwuka amasegonda 4, uwufate 4, uwusohore 6. Subiramo inshuro nke.',
            'Gabanya imirimo minini mo intambwe nto, ukore iya mbere uyu munsi.',
            'Koresha umubiri: kugenda n’amaguru, siporo cyangwa kubyina bigabanya umunaniro.',
            'Ryama ku isaha imwe buri munsi kandi ugabanye telefone mbere yo kuryama.',
            'Ganira n’umuntu wizeye, cyangwa wandike ibikuri ku mutima.',
            'Menya ibyo ushobora guhindura, ureke ibyo udashoboye ubu.'
          ]
        },
        {
          heading: 'Igihe cyo gushaka ubundi bufasha',
          text: 'Vugana n’umujyanama niba umunaniro umara ibyumweru, ukakubuza kwiga cyangwa gukora, cyangwa niba ukoresha inzoga cyangwa ibiyobyabwenge kugira ngo wihangane. Niba wumva udashobora kwirinda, hamagara 112 cyangwa 114 ako kanya.'
        }
      ],
      faq: [
        { q: 'Ese umunaniro ni kimwe no guhangayika?', a: 'Si kimwe neza. Umunaniro akenshi uterwa n’igitutu kizwi, nk’ibizamini, ukagabanuka iyo icyo gitutu kirangiye. Guhangayika ni impungenge zikomeza n’iyo nta mpamvu igaragara. Akenshi biza hamwe.' },
        { q: 'Nakwirinda nte umunaniro w’ibizamini?', a: 'Tegura igihe gito cyo kwiga n’ikiruhuko, ryama neza mbere y’ikizamini, urye ku gihe kandi uhumeke buhoro igihe wumva ubwoba buje. Gusaba abarimu cyangwa inshuti ubufasha ni imbaraga.' }
      ]
    }
  },
  {
    slug: 'anxiety',
    next: '/chat',
    sources: [{ name: 'WHO – Anxiety disorders', url: 'https://www.who.int/news-room/fact-sheets/detail/anxiety-disorders' }, WHO_ADOLESCENTS],
    en: {
      title: 'Anxiety and Panic Attacks: Signs and What Helps',
      description:
        'Constant worry, a racing heart, panic attacks? Learn the signs of anxiety, a grounding exercise that works in the moment, and where to get support in Rwanda.',
      keywords: ['anxiety', 'panic attack', 'anxiety symptoms', 'how to stop a panic attack', 'anxiety Rwanda', 'worry'],
      h1: 'Anxiety and panic: signs and what helps',
      summary: 'Worry that will not stop, a racing heart, panic: how to calm it.',
      intro: [
        'Anxiety is a feeling of fear or worry that is stronger or lasts longer than the situation needs. Everyone feels anxious sometimes. It becomes a problem when it is hard to control and gets in the way of daily life.',
        'Anxiety is one of the most common mental health problems among young people, and it can be treated. Talking about it is often the first step.'
      ],
      sections: [
        {
          heading: 'Common signs of anxiety',
          items: [
            'Worrying most days, about many things, and finding it hard to stop',
            'A racing heart, fast breathing, sweating or shaking',
            'Feeling restless, tense or on edge',
            'Avoiding places, people or tasks because of fear',
            'Sudden waves of intense fear (panic attacks) that peak within minutes'
          ]
        },
        {
          heading: 'In the moment: the 5-4-3-2-1 exercise',
          text: 'Name 5 things you can see, 4 you can touch, 3 you can hear, 2 you can smell and 1 you can taste. Breathe out slowly. A panic attack feels frightening, but it passes and is not dangerous in itself.'
        },
        {
          heading: 'What can help over time',
          items: [
            'Slow breathing every day, not only when you feel panic',
            'Less caffeine and energy drinks, more regular sleep',
            'Facing feared situations in small, gentle steps',
            'Writing worries down and setting a short "worry time" each day',
            'Talking to a counsellor: talking therapies work well for anxiety'
          ]
        },
        {
          heading: 'When to get more help',
          text: 'Reach out to a counsellor or health centre if anxiety stops you from going to school or work, or if panic attacks keep coming. If you have chest pain or trouble breathing for the first time, see a health worker to rule out a physical cause.'
        }
      ],
      faq: [
        { q: 'Can anxiety be cured?', a: 'Anxiety can be treated, and most people feel much better with support. Talking therapies, self-help skills and, for some people, medicine from a doctor all help.' },
        { q: 'Am I going crazy if I have panic attacks?', a: 'No. Panic attacks are a common body alarm reaction. They feel very strong but they pass, and they can be treated.' }
      ]
    },
    rw: {
      title: 'Guhangayika n’ubwoba bukabije (panic): Ibimenyetso n’icyagufasha',
      description:
        'Impungenge zidashira, umutima utera cyane, ubwoba bukabije? Menya ibimenyetso byo guhangayika, imyitozo igutuza ako kanya n’aho wabona ubufasha mu Rwanda.',
      keywords: ['guhangayika', 'ubwoba bukabije', 'impungenge', 'panic attack', 'anxiety', 'ubuzima bwo mu mutwe'],
      h1: 'Guhangayika n’ubwoba bukabije: ibimenyetso n’icyagufasha',
      summary: 'Impungenge zidashira, umutima utera cyane: uko wakwitunganya.',
      intro: [
        'Guhangayika ni ukumva ubwoba cyangwa impungenge zirenze ibyo ikibazo gikwiye, cyangwa zimara igihe kirekire. Buri wese ajya ahangayika. Biba ikibazo iyo bigoye kubigenzura bikakubuza gukora ibya buri munsi.',
        'Guhangayika ni kimwe mu bibazo by’ubuzima bwo mu mutwe bikunze kugaragara mu rubyiruko, kandi kirivurwa. Kubivuga akenshi ni intambwe ya mbere.'
      ],
      sections: [
        {
          heading: 'Ibimenyetso bikunze kugaragara',
          items: [
            'Guhangayika hafi buri munsi, ku bintu byinshi, kandi bikakugora kubihagarika',
            'Umutima utera cyane, guhumeka vuba, kubira ibyuya cyangwa guhinda umushyitsi',
            'Kumva udatuje, wikanga cyangwa uri ku nkeke',
            'Kwirinda ahantu, abantu cyangwa imirimo kubera ubwoba',
            'Ubwoba bukabije buza mu kanya gato (panic) bukagera ku ndunduro mu minota mike'
          ]
        },
        {
          heading: 'Ako kanya: umwitozo wa 5-4-3-2-1',
          text: 'Vuga ibintu 5 ubona, 4 ushobora gukoraho, 3 wumva, 2 uhumurirwa na 1 wumva uburyohe. Sohora umwuka buhoro. Ubwoba bukabije buteye ubwoba, ariko burashira kandi ubwabwo ntibwica.'
        },
        {
          heading: 'Icyagufasha mu gihe kirekire',
          items: [
            'Guhumeka buhoro buri munsi, si igihe ufite ubwoba gusa',
            'Kugabanya ikawa n’ibinyobwa byongera imbaraga, no kuryama ku gihe',
            'Guhangana n’ibigutera ubwoba buhoro buhoro, intambwe nto',
            'Kwandika impungenge zawe no kugena igihe gito cyo kuzitekerezaho buri munsi',
            'Kuvugana n’umujyanama: ubujyanama bufasha cyane ku guhangayika'
          ]
        },
        {
          heading: 'Igihe cyo gushaka ubundi bufasha',
          text: 'Egera umujyanama cyangwa ikigo nderabuzima niba guhangayika bikubuza kujya ku ishuri cyangwa ku kazi, cyangwa niba ubwoba bukabije bugaruka kenshi. Niba urwaye mu gatuza cyangwa ugahumeka nabi bwa mbere, jya kwa muganga barebe ko nta yindi ndwara ihari.'
        }
      ],
      faq: [
        { q: 'Ese guhangayika birakira?', a: 'Guhangayika kurivurwa, kandi abantu benshi bumva bameze neza cyane iyo babonye ubufasha. Ubujyanama, imyitozo wikorera n’imiti itangwa na muganga ku bantu bamwe byose birafasha.' },
        { q: 'Ese ubwoba bukabije bivuze ko ndi gusara?', a: 'Oya. Ubwoba bukabije ni uburyo umubiri witabara busanzwe. Bwumvikana cyane ariko burashira, kandi burivurwa.' }
      ]
    }
  },
  {
    slug: 'depression',
    next: '/counselling',
    sources: [{ name: 'WHO – Depressive disorder (depression)', url: 'https://www.who.int/news-room/fact-sheets/detail/depression' }, WHO_ADOLESCENTS],
    en: {
      title: 'Depression and Low Mood: Signs and Where to Get Help in Rwanda',
      description:
        'Feeling sad, empty or hopeless for weeks? Learn the signs of depression, small steps that help, and how to reach a counsellor or health centre in Rwanda.',
      keywords: ['depression', 'depression symptoms', 'low mood', 'feeling hopeless', 'depression Rwanda', 'agahinda gakabije'],
      h1: 'Depression and low mood',
      summary: 'Sad, empty or hopeless for weeks: signs and first steps.',
      intro: [
        'Everyone feels sad sometimes. Depression is different: a low or empty mood, or a loss of interest in almost everything, that lasts most of the day for at least two weeks.',
        'Depression is common and it is not a weakness or a lack of faith. It can be treated, and many people recover fully with support.'
      ],
      sections: [
        {
          heading: 'Common signs of depression',
          items: [
            'Feeling sad, empty or hopeless most of the time',
            'Losing interest in things you used to enjoy',
            'Sleeping much more or much less than usual',
            'Feeling tired with no energy, even after rest',
            'Feeling worthless or guilty',
            'Thoughts that life is not worth living'
          ]
        },
        {
          heading: 'Small steps that help',
          items: [
            'Do one small thing each day that used to feel good, even if it does not now',
            'Get some daylight and movement, even a short walk',
            'Keep regular meals and sleep times',
            'Stay in touch with at least one person, even by a short message',
            'Notice your mood each day: patterns help you and a counsellor see what helps'
          ]
        },
        {
          heading: 'When to get more help',
          text: 'If low mood lasts more than two weeks, talk to a counsellor or visit your nearest health centre: depression is treated in Rwanda’s health system. If you have thoughts of ending your life, call 112 or 114 now, or tell someone near you.'
        }
      ],
      faq: [
        { q: 'What is the difference between sadness and depression?', a: 'Sadness usually follows a clear event and eases with time. Depression lasts at least two weeks, affects sleep, energy and interest, and makes daily life hard.' },
        { q: 'Where can I get help for depression in Rwanda?', a: 'You can visit a health centre or district hospital, call the RBC health call centre on 114, or send a private request to a counsellor on Urumuri.' }
      ]
    },
    rw: {
      title: 'Agahinda gakabije (depression): Ibimenyetso n’aho wabona ubufasha mu Rwanda',
      description:
        'Umaze ibyumweru wumva ufite agahinda, ubusa cyangwa nta cyizere? Menya ibimenyetso by’agahinda gakabije, intambwe nto zifasha n’aho wabona umujyanama.',
      keywords: ['agahinda gakabije', 'kwiheba', 'depression', 'ibimenyetso by’agahinda gakabije', 'kubura icyizere', 'ubuzima bwo mu mutwe'],
      h1: 'Agahinda gakabije no kwiheba',
      summary: 'Agahinda, ubusa cyangwa kubura icyizere mu byumweru: ibimenyetso n’intambwe za mbere.',
      intro: [
        'Buri wese ajya agira agahinda. Agahinda gakabije (depression) karatandukanye: kumva wihebye cyangwa ufite ubusa, cyangwa kubura ubushake ku bintu hafi ya byose, bikamara igice kinini cy’umunsi nibura ibyumweru bibiri.',
        'Agahinda gakabije karasanzwe kandi si intege nke cyangwa kubura ukwemera. Karavurwa, kandi abantu benshi bakira neza iyo babonye ubufasha.'
      ],
      sections: [
        {
          heading: 'Ibimenyetso bikunze kugaragara',
          items: [
            'Kumva ufite agahinda, ubusa cyangwa nta cyizere igihe kinini',
            'Kubura ubushake ku bintu wakundaga',
            'Kuryama cyane cyangwa kubura ibitotsi kurusha uko bisanzwe',
            'Kumva unaniwe nta mbaraga, n’iyo waruhutse',
            'Kumva nta gaciro ufite cyangwa wicira urubanza',
            'Gutekereza ko ubuzima nta gaciro bufite'
          ]
        },
        {
          heading: 'Intambwe nto zifasha',
          items: [
            'Kora buri munsi akantu kamwe wakundaga, n’iyo ubu katagushimisha',
            'Jya ku zuba kandi unyeganyeze umubiri, n’urugendo ruto',
            'Rya kandi uryame ku masaha amwe',
            'Komeza kuvugana nibura n’umuntu umwe, n’ubutumwa bugufi',
            'Kurikirana uko wiyumva buri munsi: bigufasha wowe n’umujyanama kubona ibigufasha'
          ]
        },
        {
          heading: 'Igihe cyo gushaka ubundi bufasha',
          text: 'Niba agahinda kamara ibyumweru birenga bibiri, vugana n’umujyanama cyangwa ujye ku kigo nderabuzima kikwegereye: agahinda gakabije kavurwa mu buvuzi bwo mu Rwanda. Niba ufite ibitekerezo byo kwiyambura ubuzima, hamagara 112 cyangwa 114 ubu, cyangwa ubwire umuntu uri hafi yawe.'
        }
      ],
      faq: [
        { q: 'Agahinda gasanzwe gatandukaniye he n’agahinda gakabije?', a: 'Agahinda gasanzwe gakurikira ikintu kizwi kandi kagenda kagabanuka. Agahinda gakabije kamara nibura ibyumweru bibiri, kakagira ingaruka ku bitotsi, imbaraga n’ubushake, kandi kakagora ubuzima bwa buri munsi.' },
        { q: 'Nabona he ubufasha ku gahinda gakabije mu Rwanda?', a: 'Ushobora kujya ku kigo nderabuzima cyangwa ku bitaro by’akarere, guhamagara RBC kuri 114, cyangwa kohereza ubusabe bwihariye ku mujyanama kuri Urumuri.' }
      ]
    }
  },
  {
    slug: 'trauma',
    next: '/counselling',
    sources: [{ name: 'WHO – Post-traumatic stress disorder', url: 'https://www.who.int/news-room/fact-sheets/detail/post-traumatic-stress-disorder' }, WHO_ADOLESCENTS],
    en: {
      title: 'Trauma and PTSD: Signs, Commemoration Periods and Healing',
      description:
        'Nightmares, flashbacks or feeling on guard after something terrible? Learn about trauma and PTSD, what helps during commemoration (Kwibuka), and where to find support.',
      keywords: ['trauma', 'PTSD', 'ihungabana', 'trauma symptoms', 'Kwibuka support', 'trauma healing Rwanda'],
      h1: 'Trauma and PTSD',
      summary: 'Flashbacks, nightmares, feeling on guard: understanding trauma and healing.',
      intro: [
        'Trauma is the effect of living through, or witnessing, something deeply frightening: violence, loss, abuse or an accident. Strong reactions afterwards are normal, and for many people they ease with time and support.',
        'In Rwanda, many families carry the long effects of the 1994 Genocide against the Tutsi, and some young people feel trauma reactions even without living through it themselves. Reactions can grow stronger during the commemoration period (Kwibuka) in April. Asking for support is a sign of strength.'
      ],
      sections: [
        {
          heading: 'Common signs of trauma',
          items: [
            'Memories that come back suddenly, nightmares or flashbacks',
            'Avoiding places, people or conversations that bring back memories',
            'Feeling on guard, jumpy or easily startled',
            'Feeling numb, cut off from others, or full of anger or guilt',
            'Trouble sleeping and concentrating'
          ]
        },
        {
          heading: 'What can help',
          items: [
            'Grounding: feel your feet on the floor, name what you see around you, breathe out slowly',
            'Keep simple routines for sleep, meals and rest',
            'Be with people you feel safe with; you do not have to tell the whole story',
            'During commemoration, plan quiet time and know where support is available',
            'Talking therapies focused on trauma work well for PTSD'
          ]
        },
        {
          heading: 'When to get more help',
          text: 'If reactions last more than a month, or keep you from sleeping, studying or working, talk to a counsellor or health centre. In a crisis, during commemoration or at any time, call 112 or 114.'
        }
      ],
      faq: [
        { q: 'What is PTSD?', a: 'Post-traumatic stress disorder (PTSD) is when trauma reactions such as flashbacks, avoidance and feeling constantly on guard last for weeks or months and affect daily life. It can be treated.' },
        { q: 'Why do I feel worse in April?', a: 'Commemoration (Kwibuka) brings memories and stories to the surface, for survivors and for young people in their families. Feeling heavier then is common. Rest, stay close to people you trust and reach out for support.' }
      ]
    },
    rw: {
      title: 'Ihungabana na PTSD: Ibimenyetso, igihe cyo Kwibuka no gukira',
      description:
        'Inzozi mbi, kwibuka ibintu bitunguranye cyangwa guhora wikanga nyuma y’ikintu gikomeye? Menya ihungabana, icyagufasha mu gihe cyo Kwibuka n’aho wabona ubufasha.',
      keywords: ['ihungabana', 'PTSD', 'ibimenyetso by’ihungabana', 'Kwibuka', 'gukira ihungabana', 'ubuzima bwo mu mutwe'],
      h1: 'Ihungabana na PTSD',
      summary: 'Kwibuka bitunguranye, inzozi mbi, guhora wikanga: gusobanukirwa ihungabana no gukira.',
      intro: [
        'Ihungabana ni ingaruka zo kunyura cyangwa kubona ikintu giteye ubwoba bukomeye: urugomo, kubura uwawe, guhohoterwa cyangwa impanuka. Kwitwara bikomeye nyuma yabyo ni ibisanzwe, kandi ku bantu benshi bigenda bigabanuka uko igihe kigenda n’ubufasha.',
        'Mu Rwanda, imiryango myinshi iracyafite ingaruka za Jenoside yakorewe Abatutsi mu 1994, kandi urubyiruko rumwe rugira ibimenyetso by’ihungabana n’iyo rutayinyuzemo. Ibimenyetso bishobora kwiyongera mu gihe cyo Kwibuka muri Mata. Gusaba ubufasha ni ikimenyetso cy’imbaraga.'
      ],
      sections: [
        {
          heading: 'Ibimenyetso bikunze kugaragara',
          items: [
            'Kwibuka bitunguranye, inzozi mbi cyangwa kumva ibintu bisubira imbere yawe',
            'Kwirinda ahantu, abantu cyangwa ibiganiro bikwibutsa ibyabaye',
            'Guhora wikanga, ukanguka vuba cyangwa ukagira ubwoba bwinshi',
            'Kumva nta byiyumvo, witaruye abandi, cyangwa ufite uburakari cyangwa kwicira urubanza',
            'Kubura ibitotsi no kunanirwa kwibanda ku kintu'
          ]
        },
        {
          heading: 'Icyagufasha',
          items: [
            'Kwigarura: umva ibirenge byawe ku butaka, vuga ibyo ubona hafi yawe, sohora umwuka buhoro',
            'Komeza gahunda yoroshye yo kuryama, kurya no kuruhuka',
            'Ba hamwe n’abantu wumva utekanye iruhande rwabo; ntugomba kuvuga inkuru yose',
            'Mu gihe cyo Kwibuka, tegura igihe cyo gutuza kandi umenye aho ubufasha buboneka',
            'Ubujyanama bwibanda ku ihungabana bufasha cyane kuri PTSD'
          ]
        },
        {
          heading: 'Igihe cyo gushaka ubundi bufasha',
          text: 'Niba ibimenyetso bimara ukwezi kurenga, cyangwa bikakubuza kuryama, kwiga cyangwa gukora, vugana n’umujyanama cyangwa ikigo nderabuzima. Mu gihe cy’akaga, mu gihe cyo Kwibuka cyangwa igihe icyo ari cyo cyose, hamagara 112 cyangwa 114.'
        }
      ],
      faq: [
        { q: 'PTSD ni iki?', a: 'PTSD (ihungabana rikomeye rikurikira ikintu gikomeye) ni igihe ibimenyetso nko kwibuka bitunguranye, kwirinda no guhora wikanga bimara ibyumweru cyangwa amezi bikagira ingaruka ku buzima bwa buri munsi. Irivurwa.' },
        { q: 'Kuki numva merewe nabi muri Mata?', a: 'Igihe cyo Kwibuka kigarura ibyibukwa n’inkuru, ku barokotse no ku rubyiruko rwo mu miryango yabo. Kumva uremerewe muri icyo gihe birasanzwe. Ruhuka, ba hafi y’abo wizeye kandi usabe ubufasha.' }
      ]
    }
  },
  {
    slug: 'grief',
    next: '/community',
    sources: [WHO_ADOLESCENTS],
    en: {
      title: 'Grief and Loss: Coping After Losing Someone',
      description:
        'Lost someone you love? Grief can bring sadness, anger, guilt and exhaustion. Learn what is normal, what helps you cope, and when grief needs more support.',
      keywords: ['grief', 'loss', 'coping with grief', 'losing a parent', 'bereavement support', 'grief Rwanda'],
      h1: 'Grief and loss',
      summary: 'After losing someone: what is normal and what helps.',
      intro: [
        'Grief is the natural response to losing someone or something important: a person, a relationship, health or a home. There is no right way or timetable to grieve.',
        'Grief can come in waves for months or years. Feeling it does not mean you are not coping; it reflects how much the loss mattered.'
      ],
      sections: [
        {
          heading: 'What grief can feel like',
          items: [
            'Deep sadness, crying, or feeling numb',
            'Anger, guilt or thinking "what if"',
            'Tiredness, poor sleep and changes in appetite',
            'Difficulty concentrating at school or work',
            'Strong waves of feeling on anniversaries or special days'
          ]
        },
        {
          heading: 'What can help',
          items: [
            'Let yourself feel it; tears are not weakness',
            'Share memories with family, friends or a peer group',
            'Keep small daily routines, even when it is hard',
            'Find a way to remember: writing, prayer, a visit or a photo',
            'Accept practical help from others'
          ]
        },
        {
          heading: 'When to get more help',
          text: 'Talk to a counsellor if grief stays as strong after many months, if you cannot manage daily life, or if you feel you do not want to live. In an emergency, call 112 or 114.'
        }
      ],
      faq: [
        { q: 'How long does grief last?', a: 'There is no fixed time. For many people the pain becomes softer over months, while still coming back at times. If it stays overwhelming, support can help.' },
        { q: 'How can I support a grieving friend?', a: 'Be present, listen without trying to fix it, say the name of the person who died, and keep checking in after the first weeks.' }
      ]
    },
    rw: {
      title: 'Intimba no kubura uwawe: Uko wakwihangana',
      description:
        'Wabuze uwo ukunda? Intimba izana agahinda, uburakari, kwicira urubanza n’umunaniro. Menya ibisanzwe, ibyagufasha kwihangana n’igihe ukeneye ubundi bufasha.',
      keywords: ['intimba', 'kubura uwawe', 'agahinda ko kubura uwawe', 'kwihangana', 'gupfusha', 'ubuzima bwo mu mutwe'],
      h1: 'Intimba no kubura uwawe',
      summary: 'Nyuma yo kubura uwawe: ibisanzwe n’ibyagufasha.',
      intro: [
        'Intimba ni uburyo busanzwe bwo kwitwara iyo ubuze umuntu cyangwa ikintu cy’agaciro: umuntu, urukundo, ubuzima cyangwa aho wabaga. Nta buryo bumwe cyangwa igihe kizwi cyo kugira intimba.',
        'Intimba ishobora kuza nk’imiraba mu mezi cyangwa imyaka. Kuyumva ntibisobanura ko utihangana; bigaragaza agaciro k’uwo wabuze.'
      ],
      sections: [
        {
          heading: 'Uko intimba ishobora kumvikana',
          items: [
            'Agahinda kenshi, kurira, cyangwa kumva nta byiyumvo',
            'Uburakari, kwicira urubanza cyangwa gutekereza ngo "iyaba"',
            'Umunaniro, ibitotsi bike n’impinduka mu kurya',
            'Kunanirwa kwibanda ku masomo cyangwa ku kazi',
            'Ibyiyumvo bikomeye ku matariki yo kwibuka cyangwa iminsi idasanzwe'
          ]
        },
        {
          heading: 'Icyagufasha',
          items: [
            'Emera kubyumva; amarira si intege nke',
            'Sangiza ibyo wibuka umuryango, inshuti cyangwa itsinda ry’urungano',
            'Komeza gahunda nto za buri munsi, n’iyo bigoye',
            'Shaka uburyo bwo kwibuka: kwandika, gusenga, gusura cyangwa ifoto',
            'Emera ubufasha abandi baguha'
          ]
        },
        {
          heading: 'Igihe cyo gushaka ubundi bufasha',
          text: 'Vugana n’umujyanama niba intimba ikomeza gukomera nyuma y’amezi menshi, niba udashobora gukora ibya buri munsi, cyangwa niba wumva udashaka kubaho. Mu gihe cy’akaga, hamagara 112 cyangwa 114.'
        }
      ],
      faq: [
        { q: 'Intimba imara igihe kingana iki?', a: 'Nta gihe kizwi. Ku bantu benshi ububabare bugenda bworoha mu mezi, nubwo bugaruka rimwe na rimwe. Niba bukomeza kukurenga, ubufasha bushobora kugufasha.' },
        { q: 'Nafasha nte inshuti yapfushije?', a: 'Ba hafi yayo, wumve utagerageza gukemura, uvuge izina ry’uwapfuye, kandi ukomeze kuyibaza amakuru na nyuma y’ibyumweru bya mbere.' }
      ]
    }
  },
  {
    slug: 'help-a-friend',
    next: '/crisis',
    sources: [{ name: 'WHO – Suicide', url: 'https://www.who.int/news-room/fact-sheets/detail/suicide' }, WHO_ADOLESCENTS],
    en: {
      title: 'How to Help a Friend Who Talks About Suicide',
      description:
        'Worried a friend may be thinking about suicide? Learn the warning signs, what to say, what to do right away, and who to call in Rwanda: 112 or 114.',
      keywords: ['suicide warning signs', 'help a friend', 'suicide prevention Rwanda', 'what to say to someone suicidal', 'kwiyahura'],
      h1: 'How to help a friend who talks about suicide',
      summary: 'Warning signs, what to say and who to call.',
      intro: [
        'If a friend says they want to die, or you are worried they might, take it seriously. You do not need to be an expert to help. Being there and connecting them to help can save a life.',
        'Asking someone directly about suicide does not put the idea in their head. It often brings relief, because they no longer have to hide it.'
      ],
      sections: [
        {
          heading: 'Warning signs',
          items: [
            'Talking about wanting to die, being a burden or having no reason to live',
            'Saying goodbye, or giving away important things',
            'Pulling away from friends and family',
            'Sudden calm after a long time of deep sadness',
            'Drinking more or taking more risks'
          ]
        },
        {
          heading: 'What to do',
          items: [
            'Ask directly and calmly: "Are you thinking about ending your life?"',
            'Listen without judging, arguing or promising to keep it secret',
            'Stay with them, or make sure someone else is with them',
            'Help keep them away from things they could use to hurt themselves',
            'Connect them to help now: call 112 or 114, or go to a health centre together'
          ]
        },
        {
          heading: 'Look after yourself too',
          text: 'Supporting a friend in crisis is heavy. Tell a trusted adult, and talk to a counsellor about how you feel. You are not responsible for their choices; getting help is the right thing to do.'
        }
      ],
      faq: [
        { q: 'What should I say to a friend who wants to die?', a: 'Say you care and that you are glad they told you. Ask directly about suicide, listen, and tell them you will help them reach support today.' },
        { q: 'Who can I call in Rwanda?', a: 'In immediate danger, call emergency services on 112. For health support, call the RBC health call centre on 114. Urumuri also lists other verified contacts on its crisis page.' }
      ]
    },
    rw: {
      title: 'Uko wafasha inshuti ivuga ibyo kwiyahura',
      description:
        'Uhangayikishijwe n’uko inshuti yawe yatekereza kwiyahura? Menya ibimenyetso, icyo wavuga, icyo wakora ako kanya n’uwo wahamagara mu Rwanda: 112 cyangwa 114.',
      keywords: ['kwiyahura', 'ibimenyetso byo kwiyahura', 'gufasha inshuti', 'kwirinda kwiyahura', 'ubufasha bwihutirwa'],
      h1: 'Uko wafasha inshuti ivuga ibyo kwiyahura',
      summary: 'Ibimenyetso, icyo wavuga n’uwo wahamagara.',
      intro: [
        'Niba inshuti ikubwiye ko ishaka gupfa, cyangwa ufite impungenge ko yabitekereza, bifate nk’ibikomeye. Ntugomba kuba umuhanga kugira ngo ufashe. Kuba hafi yayo no kuyihuza n’ubufasha bishobora kurokora ubuzima.',
        'Kubaza umuntu mu buryo bweruye ibyo kwiyahura ntibimushyiramo icyo gitekerezo. Akenshi bimuruhura, kuko atagikeneye kubihisha.'
      ],
      sections: [
        {
          heading: 'Ibimenyetso byo kwitondera',
          items: [
            'Kuvuga ko ashaka gupfa, ko ari umutwaro cyangwa ko nta mpamvu yo kubaho afite',
            'Gusezera, cyangwa gutanga ibintu bye by’agaciro',
            'Kwitarura inshuti n’umuryango',
            'Gutuza bitunguranye nyuma y’igihe kirekire cy’agahinda gakabije',
            'Kunywa inzoga nyinshi cyangwa kwishyira mu byago kurushaho'
          ]
        },
        {
          heading: 'Icyo wakora',
          items: [
            'Mubaze weruye kandi utuje: "Ese uri gutekereza kwiyambura ubuzima?"',
            'Umva utamucira urubanza, utajya impaka kandi udasezeranya kubigira ibanga',
            'Guma hamwe na we, cyangwa urebe ko hari undi muntu uri kumwe na we',
            'Fasha kumwitaza ibintu yakoresha yigirira nabi',
            'Muhuze n’ubufasha ubu: hamagara 112 cyangwa 114, cyangwa mujyane ku kigo nderabuzima'
          ]
        },
        {
          heading: 'Nawe wiyiteho',
          text: 'Gufasha inshuti iri mu kaga biraremereye. Bwira umuntu mukuru wizeye, kandi uvugane n’umujyanama ku byo wumva. Ntabwo ari wowe ufata ibyemezo bye; gushaka ubufasha ni cyo gikwiye.'
        }
      ],
      faq: [
        { q: 'Nabwira iki inshuti ishaka gupfa?', a: 'Yibwire ko uyitayeho kandi ko wishimiye ko yakubwiye. Yibaze weruye ibyo kwiyahura, uyumve, kandi uyibwire ko uri buyifashe kubona ubufasha uyu munsi.' },
        { q: 'Nahamagara nde mu Rwanda?', a: 'Mu kaga gahita, hamagara ubutabazi bwihutirwa kuri 112. Ku bufasha bw’ubuzima, hamagara RBC kuri 114. Urumuri rugaragaza n’indi mirongo yizewe ku rupapuro rw’ubutabazi.' }
      ]
    }
  }
];

export const GUIDES_INDEX = {
  en: {
    title: 'Mental Health Guides – Stress, Anxiety, Depression, Trauma | Rwanda',
    description:
      'Free, plain-language guides on stress, anxiety, depression, trauma (ihungabana), grief and helping a friend, written for young people in Rwanda. In English and Kinyarwanda.',
    keywords: ['mental health information Rwanda', 'mental health guides', 'stress', 'anxiety', 'depression', 'trauma', 'grief', 'suicide prevention'],
    h1: 'Mental health guides',
    intro: [
      'Short, practical guides to understand what you or a friend may be going through, and what can help. They are general information, not a diagnosis.',
      'Each guide explains common signs, simple steps and when to reach a counsellor, a health centre or emergency help in Rwanda.'
    ]
  },
  rw: {
    title: 'Inyigisho ku buzima bwo mu mutwe – Umunaniro, guhangayika, agahinda gakabije, ihungabana',
    description:
      'Inyigisho zoroheje ku munaniro, guhangayika, agahinda gakabije, ihungabana, intimba no gufasha inshuti, zigenewe urubyiruko rwo mu Rwanda. Mu Kinyarwanda n’Icyongereza.',
    keywords: ['ubuzima bwo mu mutwe', 'inyigisho ku buzima bwo mu mutwe', 'umunaniro', 'guhangayika', 'agahinda gakabije', 'ihungabana', 'intimba', 'kwiyahura'],
    h1: 'Inyigisho ku buzima bwo mu mutwe',
    intro: [
      'Inyigisho ngufi kandi zifatika zigufasha gusobanukirwa ibyo wowe cyangwa inshuti yawe muri kunyuramo, n’ibyafasha. Ni amakuru rusange, si isuzuma rya muganga.',
      'Buri nyigisho isobanura ibimenyetso bikunze kugaragara, intambwe zoroheje n’igihe cyo kwegera umujyanama, ikigo nderabuzima cyangwa ubutabazi bwihutirwa mu Rwanda.'
    ]
  }
} as const;

export function findGuide(slug: string | undefined): Guide | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}
