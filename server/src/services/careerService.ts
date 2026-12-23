import { generateAiText, type AiProvider, type AiResult } from './aiService.js';
import type { RiskAssessment } from './riskService.js';

/**
 * Optional, supplementary AI-assisted career path guidance. It offers general
 * exploration ideas only and never replaces professional career counselling.
 */

type Language = 'en' | 'rw';
type Localized = Record<Language, string>;

export const careerInterests = [
  'helping_people',
  'technology',
  'creative',
  'business',
  'science_health',
  'hands_on',
  'agriculture',
  'teaching',
  'hospitality'
] as const;
export type CareerInterest = (typeof careerInterests)[number];

export const educationLevels = ['secondary', 'tvet', 'university', 'graduate', 'not_in_school'] as const;
export type EducationLevel = (typeof educationLevels)[number];

interface Pathway {
  title: Localized;
  careers: Localized[];
  routes: Localized[];
  firstStep: Localized;
}

const pathways: Record<CareerInterest, Pathway> = {
  helping_people: {
    title: { en: 'Helping and caring for people', rw: 'Gufasha no kwita ku bantu' },
    careers: [
      { en: 'Nurse or midwife', rw: 'Umuforomo cyangwa umubyaza' },
      { en: 'Social worker', rw: 'Umukozi ushinzwe imibereho myiza' },
      { en: 'Community health worker', rw: 'Umujyanama w’ubuzima' },
      { en: 'Psychologist or counsellor', rw: 'Umuhanga mu by’imitekerereze cyangwa umujyanama' }
    ],
    routes: [
      { en: 'Health or social science studies at university', rw: 'Kwiga ubuzima cyangwa siyansi mbonezamubano muri kaminuza' },
      { en: 'Volunteering with community organisations', rw: 'Gukora ubukorerabushake mu miryango y’abaturage' }
    ],
    firstStep: {
      en: 'Volunteer for a few hours with a local health centre, NGO or youth group to see what the work is like.',
      rw: 'Kora ubukorerabushake amasaha make ku kigo nderabuzima, umuryango cyangwa itsinda ry’urubyiruko kugira ngo urebe uko akazi kameze.'
    }
  },
  technology: {
    title: { en: 'Technology and digital work', rw: 'Ikoranabuhanga n’akazi k’ikoranabuhanga' },
    careers: [
      { en: 'Software developer', rw: 'Uwubaka porogaramu za mudasobwa' },
      { en: 'IT support or network technician', rw: 'Umutekinisiye wa IT cyangwa imiyoboro' },
      { en: 'Data analyst', rw: 'Usesengura amakuru' },
      { en: 'Digital marketer', rw: 'Ukora ubucuruzi bwo kuri murandasi' }
    ],
    routes: [
      { en: 'ICT programmes at TVET schools or Rwanda Polytechnic', rw: 'Amasomo ya ICT mu mashuri ya TVET cyangwa Rwanda Polytechnic' },
      { en: 'Computer science at the University of Rwanda or another university', rw: 'Ubumenyi bwa mudasobwa muri Kaminuza y’u Rwanda cyangwa indi kaminuza' },
      { en: 'Free online courses and building small projects', rw: 'Amasomo y’ubuntu kuri murandasi no gukora imishinga mito' }
    ],
    firstStep: {
      en: 'Try one free beginner coding or digital-skills course this week and build something small.',
      rw: 'Gerageza isomo rimwe ry’ubuntu ryo gutangira kwandika porogaramu muri iki cyumweru, ukore ikintu gito.'
    }
  },
  creative: {
    title: { en: 'Creative arts and media', rw: 'Ubuhanzi n’itangazamakuru' },
    careers: [
      { en: 'Graphic designer', rw: 'Umuhanzi w’ibishushanyo' },
      { en: 'Photographer or videographer', rw: 'Umufotozi cyangwa ufata amashusho' },
      { en: 'Musician or performer', rw: 'Umuhanzi w’indirimbo cyangwa umukinnyi' },
      { en: 'Fashion designer or tailor', rw: 'Uhanga imideli cyangwa umudozi' }
    ],
    routes: [
      { en: 'Building a portfolio of your work', rw: 'Gukusanya ingero z’ibikorwa byawe (portfolio)' },
      { en: 'Art, media or fashion programmes at TVET schools', rw: 'Amasomo y’ubuhanzi, itangazamakuru cyangwa imideli mu mashuri ya TVET' },
      { en: 'Learning from an experienced creative (apprenticeship)', rw: 'Kwigira ku muhanzi umaze igihe (kwimenyereza)' }
    ],
    firstStep: {
      en: 'Make one piece of work this week and share it with someone whose opinion you trust.',
      rw: 'Kora igihangano kimwe muri iki cyumweru ugisangize umuntu wizeye igitekerezo cye.'
    }
  },
  business: {
    title: { en: 'Business and entrepreneurship', rw: 'Ubucuruzi no kwihangira imirimo' },
    careers: [
      { en: 'Small business owner', rw: 'Nyir’ubucuruzi buto' },
      { en: 'Accountant or bookkeeper', rw: 'Umucungamutungo' },
      { en: 'Sales or customer service', rw: 'Ubucuruzi cyangwa serivisi ku bakiriya' },
      { en: 'Banking or microfinance', rw: 'Amabanki cyangwa ibigo by’imari iciriritse' }
    ],
    routes: [
      { en: 'Business, finance or accounting studies', rw: 'Kwiga ubucuruzi, imari cyangwa ibaruramari' },
      { en: 'Joining or starting a cooperative', rw: 'Kwinjira cyangwa gushinga koperative' },
      { en: 'Starting small and learning from customers', rw: 'Gutangirira ku buto no kwigira ku bakiriya' }
    ],
    firstStep: {
      en: 'Write down one problem people around you pay to solve, and talk to three people about it.',
      rw: 'Andika ikibazo kimwe abantu bagukikije bishyura ngo gikemuke, ukiganireho n’abantu batatu.'
    }
  },
  science_health: {
    title: { en: 'Science and health sciences', rw: 'Siyansi n’ubumenyi bw’ubuzima' },
    careers: [
      { en: 'Laboratory technician', rw: 'Umutekinisiye wa laboratwari' },
      { en: 'Pharmacist', rw: 'Umufarumasiye' },
      { en: 'Doctor or clinical officer', rw: 'Muganga' },
      { en: 'Environmental scientist', rw: 'Umuhanga mu bidukikije' }
    ],
    routes: [
      { en: 'Science subject combinations in upper secondary', rw: 'Amashami ya siyansi mu mashuri yisumbuye' },
      { en: 'Science, medicine or public health at university', rw: 'Siyansi, ubuvuzi cyangwa ubuzima rusange muri kaminuza' }
    ],
    firstStep: {
      en: 'Ask a health worker or science teacher what a normal working day looks like for them.',
      rw: 'Baza umukozi w’ubuzima cyangwa umwarimu wa siyansi uko umunsi we w’akazi usanzwe uba umeze.'
    }
  },
  hands_on: {
    title: { en: 'Technical and hands-on trades', rw: 'Imyuga ya tekiniki n’iy’amaboko' },
    careers: [
      { en: 'Electrician', rw: 'Umuhanga mu mashanyarazi' },
      { en: 'Plumber', rw: 'Umutekinisiye w’amazi' },
      { en: 'Motor mechanic', rw: 'Umukanishi' },
      { en: 'Construction or welding technician', rw: 'Umutekinisiye w’ubwubatsi cyangwa gusudira' }
    ],
    routes: [
      { en: 'TVET schools and Rwanda Polytechnic programmes', rw: 'Amashuri ya TVET n’amasomo ya Rwanda Polytechnic' },
      { en: 'Apprenticeship with a skilled tradesperson', rw: 'Kwimenyereza ku munyamwuga' },
      { en: 'Short certified skills courses', rw: 'Amasomo magufi atanga impamyabushobozi' }
    ],
    firstStep: {
      en: 'Visit a nearby TVET school or workshop and ask about short courses and apprenticeships.',
      rw: 'Sura ishuri rya TVET cyangwa aho bakorera imyuga hafi yawe, ubaze ibijyanye n’amasomo magufi no kwimenyereza.'
    }
  },
  agriculture: {
    title: { en: 'Agriculture and environment', rw: 'Ubuhinzi n’ibidukikije' },
    careers: [
      { en: 'Agronomist', rw: 'Umuhanga mu buhinzi' },
      { en: 'Agribusiness entrepreneur', rw: 'Rwiyemezamirimo mu buhinzi' },
      { en: 'Veterinary technician', rw: 'Umutekinisiye w’ubuvuzi bw’amatungo' },
      { en: 'Food processing technician', rw: 'Umutekinisiye mu gutunganya ibiribwa' }
    ],
    routes: [
      { en: 'Agriculture or veterinary programmes at TVET schools or university', rw: 'Amasomo y’ubuhinzi cyangwa ubuvuzi bw’amatungo muri TVET cyangwa kaminuza' },
      { en: 'Farming cooperatives and value-chain projects', rw: 'Koperative z’abahinzi n’imishinga y’urunigi nyongeragaciro' }
    ],
    firstStep: {
      en: 'Talk to a farmer or cooperative near you about which skills are most in demand.',
      rw: 'Ganira n’umuhinzi cyangwa koperative iri hafi yawe ku bumenyi bukenewe cyane.'
    }
  },
  teaching: {
    title: { en: 'Teaching and training', rw: 'Kwigisha no guhugura' },
    careers: [
      { en: 'Primary or secondary teacher', rw: 'Umwarimu w’amashuri abanza cyangwa yisumbuye' },
      { en: 'Early-childhood educator', rw: 'Umwarimu w’incuke' },
      { en: 'Trainer or tutor', rw: 'Umuhugura cyangwa umwarimu wigisha ku giti cye' }
    ],
    routes: [
      { en: 'Teacher Training Colleges (TTCs)', rw: 'Amashuri nderabarezi (TTC)' },
      { en: 'Education studies at university', rw: 'Kwiga uburezi muri kaminuza' },
      { en: 'Tutoring younger students to gain experience', rw: 'Gufasha abanyeshuri bato kwiga kugira ngo wunguke ubunararibonye' }
    ],
    firstStep: {
      en: 'Offer to help a younger student with one subject and notice how it feels to teach.',
      rw: 'Fasha umunyeshuri muto mu isomo rimwe, urebe uko wumva umeze iyo wigisha.'
    }
  },
  hospitality: {
    title: { en: 'Hospitality and tourism', rw: 'Kwakira abashyitsi n’ubukerarugendo' },
    careers: [
      { en: 'Hotel and restaurant work', rw: 'Akazi mu mahoteli no mu maresitora' },
      { en: 'Chef or cook', rw: 'Umutetsi' },
      { en: 'Tour guide', rw: 'Uyobora ba mukerarugendo' },
      { en: 'Event organiser', rw: 'Utegura ibirori' }
    ],
    routes: [
      { en: 'Hospitality and tourism programmes at TVET schools or university', rw: 'Amasomo yo kwakira abashyitsi n’ubukerarugendo muri TVET cyangwa kaminuza' },
      { en: 'Learning foreign languages alongside your studies', rw: 'Kwiga indimi z’amahanga hamwe n’amasomo yawe' }
    ],
    firstStep: {
      en: 'Ask a hotel, restaurant or tour company near you whether they take interns or trainees.',
      rw: 'Baza hoteli, resitora cyangwa ikigo cy’ubukerarugendo kiri hafi yawe niba bakira abimenyereza.'
    }
  }
};

const levelSteps: Record<EducationLevel, Localized[]> = {
  secondary: [
    { en: 'Talk to your school’s career or guidance teacher about subject combinations that keep your options open.', rw: 'Ganira n’umwarimu ushinzwe kuyobora abanyeshuri ku mashami azagufasha kugira amahitamo menshi.' },
    { en: 'Both TVET and university can lead to good careers. Compare them rather than choosing by pressure alone.', rw: 'TVET na kaminuza byombi bishobora kukugeza ku mwuga mwiza. Bigereranye aho guhitamo kubera igitutu gusa.' }
  ],
  tvet: [
    { en: 'Ask your instructors about internships and industrial attachments in your field.', rw: 'Baza abarimu bawe ku bijyanye no kwimenyereza umwuga mu bigo bikora mu murimo wawe.' },
    { en: 'Keep records and photos of practical work you complete; they help when you apply for jobs.', rw: 'Bika inyandiko n’amafoto y’ibikorwa wakoze; bizagufasha usaba akazi.' }
  ],
  university: [
    { en: 'Look for internships, student clubs or research projects linked to your interests.', rw: 'Shaka kwimenyereza umwuga, amakipe y’abanyeshuri cyangwa imishinga y’ubushakashatsi ijyanye n’ibyo ukunda.' },
    { en: 'Visit your university’s career services office if there is one.', rw: 'Sura ibiro bishinzwe imyuga muri kaminuza yawe niba bihari.' }
  ],
  graduate: [
    { en: 'Update your CV and ask one person in your target field to review it.', rw: 'Vugurura CV yawe, usabe umuntu umwe ukora mu murimo wifuza kuyisuzuma.' },
    { en: 'Short courses or volunteering can build experience while you search for work.', rw: 'Amasomo magufi cyangwa ubukorerabushake bishobora kukwongerera ubunararibonye mu gihe ushaka akazi.' }
  ],
  not_in_school: [
    { en: 'Short certified skills courses and apprenticeships are a practical way to start or restart.', rw: 'Amasomo magufi atanga impamyabushobozi no kwimenyereza ni inzira nziza yo gutangira cyangwa kongera gutangira.' },
    { en: 'It is never too late. Many people find their path after trying a few different things.', rw: 'Nta gihe cyarenze. Abantu benshi babona inzira yabo nyuma yo kugerageza ibintu bitandukanye.' }
  ]
};

const wellbeingNote: Localized = {
  en: 'Feeling unsure about your future is very common and does not mean you are failing. If this pressure is affecting your sleep, mood or relationships, talking it through with the companion or a counsellor can help.',
  rw: 'Kutizera ejo hazaza ni ibisanzwe cyane kandi ntibisobanura ko unaniwe. Niba iki gitutu kigira ingaruka ku bitotsi, ku marangamutima cyangwa ku mibanire yawe, kubiganiraho n’umugenzi cyangwa umujyanama byafasha.'
};

const disclaimer: Localized = {
  en: 'These are general ideas to explore, not professional career counselling. Check details such as entry requirements and fees with the institutions directly.',
  rw: 'Ibi ni ibitekerezo rusange byo gusuzuma, ntabwo ari ubujyanama bw’umwuga bw’inzobere. Genzura ibisabwa byo kwinjira n’amafaranga ku bigo ubwabyo.'
};

export interface CareerGuidanceInput {
  interests: CareerInterest[];
  educationLevel: EducationLevel;
  concern?: string;
  language: Language;
  assessment: RiskAssessment | null;
}

export interface CareerGuidanceResult {
  pathways: Array<{ id: CareerInterest; title: string; careers: string[]; routes: string[]; firstStep: string }>;
  nextSteps: string[];
  reflection: string | null;
  wellbeingNote: string | null;
  disclaimer: string;
  provider: 'local' | AiProvider;
}

export function careerOptions(language: Language) {
  return {
    interests: careerInterests.map((id) => ({ id, label: pathways[id].title[language] })),
    educationLevels
  };
}

async function aiReflection(input: CareerGuidanceInput): Promise<AiResult | null> {
  if (!input.concern) return null;
  if (input.assessment && input.assessment.level !== 'low' && input.assessment.level !== 'moderate') return null;
  return generateAiText({
    purpose: 'career',
    system: `You are the optional career-exploration helper inside Nzigira Wellness TrustPoint, a youth wellbeing platform in Rwanda.
Give a short, warm, practical reflection (max 120 words, plain text, no headings) on the young person's career concern.
Suggest exploration steps, not decisions. Do not invent specific institutions, fees, deadlines or job guarantees.
You are not a professional career counsellor. Do not ask for identifying details.
Reply only in ${input.language === 'rw' ? 'Kinyarwanda' : 'English'}.`,
    messages: [
      {
        role: 'user',
        text: `Interests: ${input.interests.join(', ')}. Education: ${input.educationLevel}. Concern: ${input.concern}`
      }
    ]
  });
}

export async function generateCareerGuidance(input: CareerGuidanceInput): Promise<CareerGuidanceResult> {
  const { language } = input;
  const ai = await aiReflection(input);
  const reflection = ai?.text ?? null;
  const showWellbeing = Boolean(input.concern) || (input.assessment?.level ?? 'low') !== 'low';

  return {
    pathways: input.interests.map((id) => ({
      id,
      title: pathways[id].title[language],
      careers: pathways[id].careers.map((career) => career[language]),
      routes: pathways[id].routes.map((route) => route[language]),
      firstStep: pathways[id].firstStep[language]
    })),
    nextSteps: levelSteps[input.educationLevel].map((step) => step[language]),
    reflection,
    wellbeingNote: showWellbeing ? wellbeingNote[language] : null,
    disclaimer: disclaimer[language],
    provider: ai?.provider ?? 'local'
  };
}
