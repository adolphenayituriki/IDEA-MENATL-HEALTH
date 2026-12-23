import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  Compass,
  EyeOff,
  HeartHandshake,
  KeyRound,
  Languages,
  LifeBuoy,
  Lock,
  MapPin,
  MessageCircleHeart,
  MessageSquareText,
  NotebookPen,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smile,
  Sprout,
  UserCheck,
  Users,
  type LucideIcon
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

type Copy = {
  eyebrow: string;
  title: string;
  lead: string;
  trust: string[];
  missionTitle: string;
  missionText: string;
  pillars: Array<{ to: string; icon: LucideIcon; title: string; text: string }>;
  whyTitle: string;
  whyText: string;
  issuesLabel: string;
  issues: string[];
  goalTitle: string;
  goalText: string;
  values: string[];
  aimTitle: string;
  aimText: string;
  aims: Array<{ to: string; icon: LucideIcon; text: string }>;
  stats: Array<{ value: string; label: string }>;
  statsSource: string;
  featuresTitle: string;
  features: Array<{ to: string; icon: LucideIcon; title: string; text: string }>;
  howTitle: string;
  steps: Array<{ icon: LucideIcon; title: string; text: string }>;
  safetyTitle: string;
  safety: Array<{ icon: LucideIcon; title: string; text: string }>;
  notTitle: string;
  notItems: string[];
  emergency: string;
  projectTitle: string;
  projectText: string;
  nextTitle: string;
  nextText: string;
  ctaChat: string;
  ctaFeedback: string;
};

const COPY: Record<'en' | 'rw', Copy> = {
  en: {
    eyebrow: 'About us',
    title: 'A trusted place for healing, safety and dignity.',
    lead:
      'Nzigira Wellness TrustPoint is a digital support platform built to close the gaps in access to mental health information, psychosocial support, protection resources and empowerment opportunities, especially for people and communities facing vulnerability.',
    trust: ['Free', 'Anonymous', 'Kinyarwanda and English', 'Verified help contacts'],
    missionTitle: 'What we bring together',
    missionText: 'Four kinds of help that are often hard to find, in one safe place.',
    pillars: [
      { to: '/learn', icon: BookOpenCheck, title: 'Mental health information', text: 'Clear, reliable guides on stress, anxiety, low mood, trauma and more, based on World Health Organization information.' },
      { to: '/counselling', icon: HeartHandshake, title: 'Psychosocial support', text: 'Someone to talk to: the AI companion, moderated peer groups and written counselling with approved counsellors.' },
      { to: '/crisis', icon: ShieldCheck, title: 'Protection resources', text: 'Verified Rwandan contacts for emergencies, child protection and gender-based violence, available even offline.' },
      { to: '/career', icon: Sprout, title: 'Empowerment opportunities', text: 'Tools to build your own strength: journaling, mood tracking and exploring studies and career paths.' }
    ],
    whyTitle: 'Why Nzigira exists',
    whyText:
      'Many people live with mental health challenges, gender-based violence (GBV), domestic violence, child abuse, anxiety, depression and other forms of vulnerability that affect their wellbeing, dignity and quality of life, and the lives of their families and communities. Nzigira Wellness TrustPoint is a trusted digital platform that connects individuals, particularly young women, adolescents and other vulnerable communities, with accessible mental health information, psychosocial support, protection resources and empowerment opportunities.',
    issuesLabel: 'Experiences we keep in mind',
    issues: ['Mental health challenges', 'Gender-based violence (GBV)', 'Domestic violence', 'Child abuse', 'Neglect', 'Trauma', 'Anxiety', 'Depression'],
    goalTitle: 'Our goal',
    goalText: 'To promote healing, resilience, safety, dignity and wellbeing, so that no one has to face these challenges alone.',
    values: ['Healing', 'Resilience', 'Safety', 'Dignity', 'Wellbeing'],
    aimTitle: 'A safe space, open to everyone',
    aimText: 'Our aim is an accessible, safe space where you can:',
    aims: [
      { to: '/learn', icon: Search, text: 'Find reliable information' },
      { to: '/crisis', icon: MapPin, text: 'Explore the support services available' },
      { to: '/chat', icon: Compass, text: 'Get guidance, in your own language' },
      { to: '/counselling', icon: UserCheck, text: 'Connect with the right professionals and organisations' }
    ],
    stats: [
      { value: '18.9%', label: 'of adolescents aged 10–19 in Rwanda experienced a mental disorder' },
      { value: '9.2%', label: 'of adolescents with a mental health condition sought professional help' }
    ],
    statsSource: 'Source: Rwanda 2023 National Mental Health Survey, as reported by UNICEF (2025).',
    featuresTitle: 'What you can do here',
    features: [
      { to: '/chat', icon: MessageCircleHeart, title: 'AI companion', text: 'Talk things through in Kinyarwanda or English. It listens, reflects and shares general information. It is not a therapist.' },
      { to: '/journal', icon: NotebookPen, title: 'Private journal', text: 'Write freely with gentle prompts, and look back on what you wrote.' },
      { to: '/mood', icon: Smile, title: 'Mood tracker', text: 'Record how you feel each day and see patterns over weeks.' },
      { to: '/community', icon: Users, title: 'Peer groups', text: 'Share and read experiences in moderated groups with clear rules.' },
      { to: '/counselling', icon: HeartHandshake, title: 'Written counselling', text: 'Send a message to a counsellor and get a written reply when one is available.' },
      { to: '/crisis', icon: LifeBuoy, title: 'Crisis contacts', text: 'Verified Rwandan contacts, including 112 and 114, always one tap away.' },
      { to: '/career', icon: Compass, title: 'Future paths', text: 'An optional extra: explore interests, studies and career ideas when the future feels heavy.' }
    ],
    howTitle: 'How it works',
    steps: [
      { icon: EyeOff, title: 'Start anonymously', text: 'No name, email or phone number needed. Just open a tool and begin.' },
      { icon: KeyRound, title: 'Keep your history if you want', text: 'Create a private key and PIN to save your journal, moods and chats, and open them on another device.' },
      { icon: MessageSquareText, title: 'Use what helps today', text: 'Talk, write, track your mood or join a group. Switch language at any time.' },
      { icon: UserCheck, title: 'Reach a human when ready', text: 'Ask a counsellor for help, or go straight to verified crisis contacts.' }
    ],
    safetyTitle: 'Your privacy and safety',
    safety: [
      { icon: Lock, title: 'Encrypted storage', text: 'Your messages, journal entries and mood notes are stored encrypted. You can export or delete your data in Settings.' },
      { icon: ShieldAlert, title: 'Care when it matters', text: 'Chat and journal text is checked for signs of serious distress. If found, crisis contacts are shown straight away and the moment is flagged for a person to review.' },
      { icon: ShieldCheck, title: 'People stay in charge', text: 'Flags are signals for human review, never a diagnosis. Counsellors decide what support to offer.' },
      { icon: Languages, title: 'Two languages, one standard', text: 'Every part of Nzigira works in Kinyarwanda and English.' }
    ],
    notTitle: 'What Nzigira is not',
    notItems: [
      'It does not diagnose any condition or prescribe treatment.',
      'It does not replace counsellors, doctors or school support.',
      'It is not an emergency service, and counsellors may not reply right away.'
    ],
    emergency: 'In danger now? Call 112. For health call 114, for a child 116, for gender-based violence 3512.',
    projectTitle: 'The project',
    projectText:
      'Nzigira is being developed and evaluated as a Bachelor of Information Technology final-year research project. The evaluation looks at how well the platform works, how easy it is to use, how acceptable it is to young people, how safe it is, and how accurately it spots signs of distress in Kinyarwanda and English.',
    nextTitle: 'What comes next',
    nextText: 'A dedicated mobile app and USSD access for basic phones are being considered for the future, so more young people can be reached.',
    ctaChat: 'Talk to Nzigira',
    ctaFeedback: 'Share your feedback'
  },
  rw: {
    eyebrow: 'Ibyerekeye twe',
    title: 'Ahantu hizewe ho gukira, umutekano n’icyubahiro.',
    lead:
      'Nzigira Wellness TrustPoint ni urubuga rw’ikoranabuhanga rwashyizweho kugira ngo rworohereze abantu kubona amakuru ku buzima bwo mu mutwe, ubufasha mu mitekerereze n’imibanire, uburyo bwo kurindwa n’amahirwe yo kwiteza imbere, cyane cyane abantu n’imiryango bari mu bihe by’intege nke.',
    trust: ['Ni ubuntu', 'Nta zina risabwa', 'Ikinyarwanda n’Icyongereza', 'Imirongo y’ubufasha yizewe'],
    missionTitle: 'Ibyo duhuriza hamwe',
    missionText: 'Ubwoko bune bw’ubufasha bukunze kugorana kubona, ahantu hamwe hizewe.',
    pillars: [
      { to: '/learn', icon: BookOpenCheck, title: 'Amakuru ku buzima bwo mu mutwe', text: 'Inyigisho zisobanutse kandi zizewe ku munaniro, impungenge, agahinda, ihungabana n’ibindi, zishingiye ku makuru ya OMS (WHO).' },
      { to: '/counselling', icon: HeartHandshake, title: 'Ubufasha mu mitekerereze n’imibanire', text: 'Ufite uwo uganiriza: umugenzi wa AI, amatsinda agenzurwa n’ubujyanama bwanditse bw’abajyanama bemejwe.' },
      { to: '/crisis', icon: ShieldCheck, title: 'Uburyo bwo kurindwa', text: 'Imirongo yizewe yo mu Rwanda y’ubutabazi, iyo kurengera abana n’iyo kurwanya ihohoterwa rishingiye ku gitsina, iboneka no nta interineti.' },
      { to: '/career', icon: Sprout, title: 'Amahirwe yo kwiteza imbere', text: 'Ibikoresho bigufasha kwiyubaka: kwandika, gukurikirana ibyiyumvo no gutekereza ku masomo n’akazi.' }
    ],
    whyTitle: 'Impamvu Nzigira ibaho',
    whyText:
      'Abantu benshi bahura n’ibibazo by’ubuzima bwo mu mutwe, ihohoterwa rishingiye ku gitsina, ihohoterwa ryo mu muryango, ihohoterwa rikorerwa abana, impungenge zikabije, agahinda gakabije n’ibindi bibashyira mu bihe by’intege nke, bigira ingaruka ku mibereho myiza yabo, ku cyubahiro cyabo no ku buzima bwabo bwa buri munsi, ndetse no ku miryango yabo n’abaturage muri rusange. Nzigira Wellness TrustPoint ni urubuga rw’ikoranabuhanga rwizewe ruhuza abantu, cyane cyane abakobwa n’abagore bakiri bato, ingimbi n’abangavu n’abandi bari mu bihe by’intege nke, n’amakuru yoroshye kubona ku buzima bwo mu mutwe, ubufasha mu mitekerereze n’imibanire, uburyo bwo kurindwa n’amahirwe yo kwiteza imbere.',
    issuesLabel: 'Ibyo tuzirikana',
    issues: ['Ibibazo by’ubuzima bwo mu mutwe', 'Ihohoterwa rishingiye ku gitsina', 'Ihohoterwa ryo mu muryango', 'Ihohoterwa rikorerwa abana', 'Kutitabwaho', 'Ihungabana', 'Impungenge zikabije', 'Agahinda gakabije'],
    goalTitle: 'Intego yacu',
    goalText: 'Guteza imbere gukira, ubudaheranwa, umutekano, icyubahiro n’imibereho myiza, kugira ngo hatagira uhura n’ibi bibazo wenyine.',
    values: ['Gukira', 'Ubudaheranwa', 'Umutekano', 'Icyubahiro', 'Imibereho myiza'],
    aimTitle: 'Ahantu hizewe, hafunguriwe buri wese',
    aimText: 'Intego yacu ni ahantu horoshye kugera kandi hizewe, aho ushobora:',
    aims: [
      { to: '/learn', icon: Search, text: 'Kubona amakuru yizewe' },
      { to: '/crisis', icon: MapPin, text: 'Kumenya serivisi z’ubufasha zihari' },
      { to: '/chat', icon: Compass, text: 'Kubona inama, mu rurimi rwawe' },
      { to: '/counselling', icon: UserCheck, text: 'Guhuzwa n’inzobere n’imiryango bikwiye' }
    ],
    stats: [
      { value: '18.9%', label: 'by’ingimbi n’abangavu bafite imyaka 10–19 mu Rwanda bagize indwara yo mu mutwe' },
      { value: '9.2%', label: 'gusa by’abafite ikibazo cy’ubuzima bwo mu mutwe ni bo basabye ubufasha bw’inzobere' }
    ],
    statsSource: 'Inkomoko: Ubushakashatsi bw’igihugu ku buzima bwo mu mutwe bwo mu 2023, nk’uko UNICEF (2025) ibivuga.',
    featuresTitle: 'Ibyo ushobora gukora hano',
    features: [
      { to: '/chat', icon: MessageCircleHeart, title: 'Umugenzi wa AI', text: 'Ganira mu Kinyarwanda cyangwa mu Cyongereza. Arakumva, agufasha gutekereza kandi agatanga amakuru rusange. Si umuvuzi.' },
      { to: '/journal', icon: NotebookPen, title: 'Kwandika wiherereye', text: 'Andika ubwisanzure ufashijwe n’ibibazo byoroheje, kandi usubire ku byo wanditse.' },
      { to: '/mood', icon: Smile, title: 'Gukurikirana ibyiyumvo', text: 'Andika uko wiyumva buri munsi urebe uko bihinduka mu byumweru.' },
      { to: '/community', icon: Users, title: 'Amatsinda y’urungano', text: 'Sangiza kandi usome ubunararibonye mu matsinda agenzurwa afite amategeko asobanutse.' },
      { to: '/counselling', icon: HeartHandshake, title: 'Ubujyanama bwanditse', text: 'Oherereza umujyanama ubutumwa, akusubize mu nyandiko igihe abonetse.' },
      { to: '/crisis', icon: LifeBuoy, title: 'Imirongo y’ubutabazi', text: 'Imirongo yizewe yo mu Rwanda, irimo 112 na 114, iri hafi buri gihe.' },
      { to: '/career', icon: Compass, title: 'Inzira z’ejo hazaza', text: 'Igice cy’inyongera: tekereza ku byo ukunda, amasomo n’akazi igihe ejo hazaza hakuremereye.' }
    ],
    howTitle: 'Uko bikora',
    steps: [
      { icon: EyeOff, title: 'Tangira utazwi', text: 'Nta zina, imeyili cyangwa nimero ya telefoni bisabwa. Fungura igikoresho utangire.' },
      { icon: KeyRound, title: 'Bika amateka yawe niba ubishaka', text: 'Kora urufunguzo rwawe n’umubare w’ibanga kugira ngo ubike ibyo wanditse, ibyiyumvo n’ibiganiro, ubifungurire no ku kindi gikoresho.' },
      { icon: MessageSquareText, title: 'Koresha igufasha uyu munsi', text: 'Ganira, andika, kurikirana ibyiyumvo cyangwa winjire mu itsinda. Hindura ururimi igihe cyose.' },
      { icon: UserCheck, title: 'Gera ku muntu igihe witeguye', text: 'Saba umujyanama ubufasha, cyangwa ujye ku mirongo y’ubutabazi yizewe.' }
    ],
    safetyTitle: 'Ibanga n’umutekano byawe',
    safety: [
      { icon: Lock, title: 'Bibikwa mu ibanga', text: 'Ubutumwa, ibyo wanditse n’ibyiyumvo byawe bibikwa byahishwe. Ushobora kubikuraho cyangwa kubisiba muri Igenamiterere.' },
      { icon: ShieldAlert, title: 'Kwitabwaho igihe bikenewe', text: 'Ibyo wanditse mu kiganiro no mu ikayi birasuzumwa ngo harebwe ibimenyetso by’agahinda gakomeye. Bibonetse, imirongo y’ubutabazi ihita igaragara kandi umuntu akabisuzuma.' },
      { icon: ShieldCheck, title: 'Abantu ni bo bafata icyemezo', text: 'Ibimenyetso ni ibyo gusuzumwa n’umuntu, si isuzuma ry’indwara. Abajyanama ni bo bahitamo ubufasha batanga.' },
      { icon: Languages, title: 'Indimi ebyiri, urwego rumwe', text: 'Buri gice cya Nzigira gikora mu Kinyarwanda no mu Cyongereza.' }
    ],
    notTitle: 'Icyo Nzigira itari cyo',
    notItems: [
      'Ntirusuzuma indwara kandi ntirutanga imiti.',
      'Ntirusimbura abajyanama, abaganga cyangwa ubufasha bwo ku ishuri.',
      'Si serivisi y’ubutabazi bwihutirwa, kandi abajyanama bashobora kudasubiza ako kanya.'
    ],
    emergency: 'Uri mu kaga ubu? Hamagara 112. Ku buzima hamagara 114, ku mwana 116, ku ihohoterwa rishingiye ku gitsina 3512.',
    projectTitle: 'Umushinga',
    projectText:
      'Nzigira irimo gukorwa no gusuzumwa nk’umushinga w’ubushakashatsi wo gusoza amasomo ya Bachelor mu ikoranabuhanga (Information Technology). Isuzuma rireba uko urubuga rukora, uko byoroshye kurukoresha, uko urubyiruko rurwakira, umutekano warwo, n’uko rumenya neza ibimenyetso by’agahinda mu Kinyarwanda no mu Cyongereza.',
    nextTitle: 'Ibizakurikiraho',
    nextText: 'Porogaramu ya telefoni na serivisi ya USSD ku materefoni asanzwe biratekerezwa mu gihe kizaza, kugira ngo urubyiruko rwinshi rugerweho.',
    ctaChat: 'Ganira na Nzigira',
    ctaFeedback: 'Duhe ibitekerezo'
  }
};

function SectionTitle({ children }: { children: string }) {
  return (
    <h2 className="border-l-4 border-blue-600 bg-blue-50 px-4 py-3 font-display text-2xl font-semibold tracking-tight text-navy-900 sm:px-5 sm:text-3xl">
      {children}
    </h2>
  );
}

export function AboutPage() {
  const { language } = useLanguage();
  const c = COPY[language === 'rw' ? 'rw' : 'en'];

  return (
    <div className="space-y-14 sm:space-y-20">
      {/* Hero */}
      <section className="panel relative overflow-hidden px-6 py-10 sm:px-12 sm:py-14">
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-blue-100/60 blur-3xl" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 h-60 w-60 rounded-full bg-gold-100/50 blur-3xl" />
        <div className="relative grid items-center gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
          {/* The logo, large and without a box: first on a phone, on the right on a wide screen. */}
          <div className="flex justify-center lg:order-last">
            <img
              src="/logo-nzigira.png"
              alt="Nzigira Wellness TrustPoint"
              width={1200}
              height={552}
              className="h-auto w-full max-w-[22rem] object-contain drop-shadow-[0_12px_28px_rgba(16,42,67,0.12)] sm:max-w-[30rem] lg:max-w-[36rem]"
              draggable={false}
            />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-600">{c.eyebrow}</p>
            <h1 className="mt-3 font-display text-4xl font-semibold leading-tight tracking-tight text-navy-900 sm:text-5xl">
              {c.title}
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-navy-700 sm:text-lg">{c.lead}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/chat" className="inline-flex h-11 items-center gap-2 rounded-full bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm shadow-blue-600/25 transition hover:bg-blue-700 focus-ring">
                <MessageCircleHeart className="h-4 w-4" aria-hidden="true" />
                {c.ctaChat}
              </Link>
              <Link to="/feedback" className="inline-flex h-11 items-center gap-2 rounded-full border border-blue-200 bg-white px-5 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 focus-ring">
                {c.ctaFeedback}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
              {c.trust.map((item) => (
                <li key={item} className="flex items-center gap-1.5 text-sm font-semibold text-navy-700">
                  <ShieldCheck className="h-4 w-4 text-green-700" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Why: the experiences we keep in mind and who we serve */}
      <section className="grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:items-start">
        <div>
          <SectionTitle>{c.whyTitle}</SectionTitle>
          <p className="mt-5 text-base leading-relaxed text-navy-700">{c.whyText}</p>
          <p className="mt-6 text-xs font-bold uppercase tracking-[0.16em] text-blue-600">{c.issuesLabel}</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {c.issues.map((issue) => (
              <li key={issue} className="rounded-full border border-blue-100 bg-white px-3 py-1.5 text-sm font-medium text-navy-800 shadow-sm">
                {issue}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            {c.stats.map((stat) => (
              <div key={stat.value} className="rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
                <p className="font-display text-4xl font-bold text-blue-700">{stat.value}</p>
                <p className="mt-2 text-sm leading-snug text-navy-700">{stat.label}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-dusk">{c.statsSource}</p>
        </div>
      </section>

      {/* What we bring together: the four kinds of help */}
      <section>
        <SectionTitle>{c.missionTitle}</SectionTitle>
        <p className="mt-4 text-base text-navy-700">{c.missionText}</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.pillars.map((pillar) => (
            <Link
              key={pillar.to}
              to={pillar.to}
              className="group flex flex-col rounded-2xl border border-blue-100 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-ring"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <pillar.icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <span className="mt-4 flex items-center gap-1.5 font-semibold text-navy-900">
                {pillar.title}
                <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden="true" />
              </span>
              <span className="mt-1 text-sm leading-relaxed text-dusk">{pillar.text}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Our goal and the safe space we aim for */}
      <section className="grid gap-4 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-700 to-navy-900 p-6 text-white shadow-xl shadow-blue-900/15 sm:p-10 lg:grid-cols-[1fr_1fr] lg:gap-10">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-blue-100">{c.goalTitle}</p>
          <p className="mt-3 font-display text-2xl font-semibold leading-snug sm:text-3xl">{c.goalText}</p>
          <ul className="mt-6 flex flex-wrap gap-2">
            {c.values.map((value) => (
              <li key={value} className="rounded-full bg-white/15 px-3 py-1.5 text-sm font-semibold ring-1 ring-white/25">
                {value}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl bg-white p-5 text-navy-900 sm:p-6">
          <h2 className="font-display text-xl font-semibold">{c.aimTitle}</h2>
          <p className="mt-1 text-sm text-dusk">{c.aimText}</p>
          <ul className="mt-4 space-y-2">
            {c.aims.map((aim) => (
              <li key={aim.to}>
                <Link to={aim.to} className="group flex items-center gap-3 rounded-xl border border-blue-100 px-3 py-2.5 text-sm font-semibold transition hover:border-blue-200 hover:bg-blue-50 focus-ring">
                  <aim.icon className="h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
                  <span className="min-w-0 flex-1">{aim.text}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-blue-400 transition group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Features */}
      <section>
        <SectionTitle>{c.featuresTitle}</SectionTitle>
        <div className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {c.features.map((feature) => (
            <Link
              key={feature.to}
              to={feature.to}
              className={`group flex gap-4 rounded-2xl border bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus-ring ${
                feature.to === '/crisis' ? 'border-rose-100 hover:border-rose-200' : 'border-blue-100 hover:border-blue-200'
              }`}
            >
              <feature.icon
                className={`mt-0.5 h-6 w-6 shrink-0 ${feature.to === '/crisis' ? 'text-rose-600' : 'text-blue-600'}`}
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="flex items-center gap-1.5 font-semibold text-navy-900">
                  {feature.title}
                  <ArrowRight className="h-3.5 w-3.5 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" aria-hidden="true" />
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-dusk">{feature.text}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section>
        <SectionTitle>{c.howTitle}</SectionTitle>
        <ol className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {c.steps.map((step, index) => (
            <li key={step.title} className="relative rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
              <span className="absolute right-4 top-4 font-display text-3xl font-bold text-blue-100" aria-hidden="true">
                {index + 1}
              </span>
              <step.icon className="h-7 w-7 text-blue-600" aria-hidden="true" />
              <h3 className="mt-4 font-semibold text-navy-900">{step.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-dusk">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Privacy and safety */}
      <section>
        <SectionTitle>{c.safetyTitle}</SectionTitle>
        <div className="mt-7 grid gap-4 sm:grid-cols-2">
          {c.safety.map((item) => (
            <div key={item.title} className="flex gap-4 rounded-2xl border border-blue-100 bg-white p-5 shadow-sm">
              <item.icon className="mt-0.5 h-6 w-6 shrink-0 text-green-700" aria-hidden="true" />
              <div>
                <h3 className="font-semibold text-navy-900">{item.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-dusk">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Limits + emergency */}
      <section className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="rounded-2xl border border-gold-200 bg-gold-50/60 p-6">
          <h2 className="font-display text-xl font-semibold text-navy-900">{c.notTitle}</h2>
          <ul className="mt-4 space-y-2.5">
            {c.notItems.map((item) => (
              <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-navy-800">
                <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold-500" />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <Link
          to="/crisis"
          className="flex flex-col justify-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-6 transition hover:bg-rose-100/70 focus-ring"
        >
          <LifeBuoy className="h-8 w-8 text-rose-600" aria-hidden="true" />
          <p className="font-display text-lg font-semibold leading-snug text-rose-900">{c.emergency}</p>
        </Link>
      </section>

      {/* Project + future */}
      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm">
          <BookOpenCheck className="h-7 w-7 text-blue-600" aria-hidden="true" />
          <h2 className="mt-3 font-display text-xl font-semibold text-navy-900">{c.projectTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-dusk">{c.projectText}</p>
        </div>
        <div className="rounded-2xl border border-blue-100 bg-white p-6 shadow-sm">
          <Compass className="h-7 w-7 text-blue-600" aria-hidden="true" />
          <h2 className="mt-3 font-display text-xl font-semibold text-navy-900">{c.nextTitle}</h2>
          <p className="mt-2 text-sm leading-relaxed text-dusk">{c.nextText}</p>
        </div>
      </section>
    </div>
  );
}
