import { generateAiText, type AiProvider } from './aiService.js';
import { RiskAssessment, RiskLevel } from './riskService.js';

export interface CompanionHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

export interface CompanionInput {
  text: string;
  language: 'en' | 'rw';
  assessment: RiskAssessment;
  history?: CompanionHistoryItem[];
}

export interface CompanionReply {
  text: string;
  provider: 'local' | AiProvider;
  suggestions: string[];
  safetyNotice: string | null;
}

type Intent =
  | 'acknowledge'
  | 'greeting'
  | 'gratitude'
  | 'sadness'
  | 'anxiety'
  | 'loneliness'
  | 'anger'
  | 'stress'
  | 'sleep'
  | 'hopeless'
  | 'self_worth'
  | 'abuse'
  | 'positive'
  | 'general';

const intentPatterns: Record<Intent, RegExp> = {
  // Only when the whole message is a short reply such as "ok" or "sawa".
  acknowledge: /^(ok+|oky|okay|okey|k|yes|yeah|yep|no|nope|sure|fine|alright|hm+|sawa|yego|oya|ntakibazo|nta kibazo|nibyo|ni byo)[\s.!?]*$/i,
  greeting: /\b(hello|hi|hey|muraho|mwaramutse|mwiriwe|bite)\b/i,
  gratitude: /\b(thank|thanks|grateful|ashimye|murakoze|ndashimira)\b/i,
  sadness: /\b(sad|unhappy|cry|depressed|down|agahinda|kubabara|kurira|ntibishimishije)\b/i,
  anxiety: /\b(anxious|anxiety|panic|worried|scared|afraid|ubwoba|impungenge|gutinya|umutima)\b/i,
  loneliness: /\b(lonely|alone|isolated|wenyine|nta muntu|mpuzamugambi)\b/i,
  anger: /\b(angry|furious|irritated|mad|urakaye|uburakari|kurakara)\b/i,
  stress: /\b(stress|overwhelmed|pressure|busy|exams|school|work|akazi|ishuri|umunaniro|ingorane)\b/i,
  sleep: /\b(sleep|insomnia|awake|tired|night|kuryama|sinsinzira|kudasinzira|ibitotsi|sinjya nyura|ijoro|umunaniro)\b/i,
  hopeless: /\b(hopeless|no hope|worthless|burden|nta cyizere|nta gaciro|kwiheba)\b/i,
  self_worth: /\b(hate myself|not good enough|failure|nsuzugura|sinjye kuba|nta gaciro)\b/i,
  abuse: /\b(abuse|violence|hit me|rape|beat|ihohoterwa|gufatwa ku ngufu|kunkubita)\b/i,
  positive: /\b(good day|happy|better|calm|proud|nishimye|byiza|amahoro|neza)\b/i,
  general: /.*/
};

const intentOrder: Intent[] = [
  'acknowledge',
  'hopeless',
  'abuse',
  'sadness',
  'anxiety',
  'loneliness',
  'anger',
  'stress',
  'sleep',
  'self_worth',
  'positive',
  'gratitude',
  'greeting'
];

function detectIntent(text: string): Intent {
  const clean = text.trim();
  for (const intent of intentOrder) {
    if (intentPatterns[intent].test(clean)) return intent;
  }
  return 'general';
}

const labels: Record<'en' | 'rw', Record<Intent, string>> = {
  en: {
    acknowledge: 'Okay. Take your time, there is no rush.',
    greeting: 'Hello, I am glad you are here.',
    gratitude: 'It sounds like you are noticing something meaningful.',
    sadness: 'It makes sense that sadness feels heavy right now.',
    anxiety: 'Anxiety can feel very physical, and that can be frightening.',
    loneliness: 'Feeling alone can make everything feel harder.',
    anger: 'Anger often shows up when something important to you has been hurt.',
    stress: 'When pressure builds up, it can be hard to know where to start.',
    sleep: 'Not sleeping well can make emotions feel even bigger.',
    hopeless: 'When hope feels far away, carrying everything alone is exhausting.',
    self_worth: 'You are not defined by the hardest things you are feeling.',
    abuse: 'What you are describing sounds serious, and your safety matters.',
    positive: 'I am glad there is a moment of ease in your day.',
    general: 'Thank you for sharing what is on your mind.'
  },
  rw: {
    acknowledge: 'Sawa. Fata umwanya wawe, nta kwihuta.',
    greeting: 'Muraho, nishimiye ko uri hano.',
    gratitude: 'Bisa n’uko ubona ikintu gifite agaciro mu buzima bwawe.',
    sadness: 'Birumvikana ko agahinda kuremera ubu.',
    anxiety: 'Ubwoba bushobora kugaragara mu mubiri, kandi ibyo birashobora gutera impungenge.',
    loneliness: 'Kwumva uri wenyine bishobora gukomeza ibintu byose.',
    anger: 'Uburakari akenshi bugaragaza ko hari ikintu cy’agaciro cyakomeretse.',
    stress: 'Iyo umunaniro wiyongereye, bishobora kuba bigoye kumenya aho utangira.',
    sleep: 'Kudasinzira neza bishobora kongera uburemere bw’amarangamutima.',
    hopeless: 'Igihe ibyiringiro biri kure, kwihanganira byose wenyine birahuhira.',
    self_worth: 'Ntabwo uwo uri we usobanurwa n’ibintu biremereye wumva.',
    abuse: 'Ibyo uvuga biremereye, kandi umutekano wawe ni ngombwa.',
    positive: 'Nishimye ko hari igihe cy’amahoro mu munsi wawe.',
    general: 'Murakoze kubwira ibiri ku mutima wawe.'
  }
};

const copingSuggestions: Record<'en' | 'rw', Record<Intent, string[]>> = {
  en: {
    acknowledge: ['Would you like to tell me how you are feeling today?', 'If it helps, we could try a short breathing exercise together.'],
    greeting: ['How are you feeling today?', 'Tell me one small thing about your day.'],
    gratitude: ['Name one thing you want to carry forward.', 'Write it down so you can return to it.'],
    sadness: ['Try a gentle body scan for one minute.', 'Write one sentence about what feels heaviest.'],
    anxiety: ['Try breathing in for four and out for six.', 'Ground yourself by naming five things you can see.'],
    loneliness: ['Consider sending one short message to someone safe.', 'Join an anonymous peer group when you feel ready.'],
    anger: ['Pause and unclench your jaw and shoulders.', 'Write what boundary was crossed before responding.'],
    stress: ['Choose one task, not all of them, for the next ten minutes.', 'Write down what can wait until tomorrow.'],
    sleep: ['Dim your screen and do a quiet wind-down routine.', 'Write tomorrow’s worries in a journal before bed.'],
    hopeless: ['Contact a trusted person or a counsellor today.', 'Use the crisis contacts if you feel unsafe.'],
    self_worth: ['Write one thing you did that took courage.', 'Speak to yourself as you would to a friend.'],
    abuse: ['Move to a safer place if you can and call 112 or 3512.', 'Tell someone you trust and keep evidence if it is safe.'],
    positive: ['Notice what helped, even if it was small.', 'Save this moment in your journal.'],
    general: ['Take one slow breath.', 'Tell me what you need most right now: to be heard, to reflect, or to find a next step.']
  },
  rw: {
    acknowledge: ['Wifuza kumbwira uko wiyumva uyu munsi?', 'Niba bigufasha, dushobora gukora umwitozo muto wo guhumeka.'],
    greeting: ['Wiyumva ute uyu munsi?', 'Mbwira ikintu kimwe gito cy’umunsi wawe.'],
    gratitude: ['Vuga ikintu kimwe ushaka gukomeza kukibuka.', 'Kandika kugira ngo uzongere ukibashe.'],
    sadness: ['Gerageza kwiyumva mu mubiri mu minota itatu.', 'Andika interuro imwe ivuga ibiremereye.'],
    anxiety: ['Humeka ukinjiza mu minota ine, ugasohora mu itandatu.', 'Reba ibintu bitanu biri hafi yawe kugira ngo wiyumve uhari.'],
    loneliness: ['Gerageza kohereza ubutumwa bugufi ku muntu wizewe.', 'Injira mu itsinda ry’urungano igihe wumva ubishaka.'],
    anger: ['Hagarara gato, urekure ubwoba n’igitugu.', 'Andika icyakomeretse mbere yo gusubiza.'],
    stress: ['Hitamo akazi kamwe gato mu minota icumi.', 'Andika ibishobora gutegereza ejo.'],
    sleep: ['Gabanya urumuri rwa telefone, utegure ijoro mu mutuzo.', 'Andika impungenge za ejo mbere yo kuryama.'],
    hopeless: ['Vugana n’umuntu wizewe cyangwa umujyanama uyu munsi.', 'Koresha nimero z’ubufasha bwihutirwa niba utekanye.'],
    self_worth: ['Andika ikintu kimwe wakoze ufite ubutwari.', 'Vugana nawe nk’uko wavugana n’inshuti.'],
    abuse: ['Jya ahantu hatekanye niba ushobora, uhamagare 112 cyangwa 3512.', 'Bwira umuntu wizewe kandi ubike ibimenyetso niba ari umutekano.'],
    positive: ['Menya icyagufashije, n’ubwo cyaba gitoya.', 'Bika uyu mwanya muri journal yawe.'],
    general: ['Humeka buhoro.', 'Mbwira icyo ukeneye cyane ubu: kumvwa, kwiga ku byo wumva, cyangwa kubona intambwe ikurikira.']
  }
};

function pick<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

/** Prefers a phrase the companion did not just use, so replies do not sound repetitive. */
function pickFresh(items: string[], previousReply: string): string {
  const fresh = items.filter((item) => !previousReply.includes(item));
  return pick(fresh.length ? fresh : items);
}

// Openers that thank or acknowledge only fit when something heavy was shared, not after "hi" or "ok".
const heavyIntents: Intent[] = ['sadness', 'anxiety', 'loneliness', 'anger', 'stress', 'sleep', 'hopeless', 'self_worth', 'abuse'];

const openers: Record<'en' | 'rw', string[]> = {
  en: ['Thank you for telling me.', 'I am glad you shared this.', 'Thank you for trusting me with this.', 'I hear you.'],
  rw: ['Urakoze kubimbwira.', 'Nishimiye ko wabisangije.', 'Urakoze kunyizera ukabimbwira.', 'Ndakumva.']
};

const closingQuestions: Record<'en' | 'rw', string[]> = {
  en: ['What feels most useful to talk about next?', 'Would you like to tell me more?', 'What would help you most right now?'],
  rw: ['Ni iki cyafasha kuganiraho ubu?', 'Wifuza kumbwira byinshi?', 'Ni iki cyagufasha cyane ubu?']
};

const quickReplies: Record<'en' | 'rw', { start: string[]; continue: string[] }> = {
  en: {
    start: ['I feel stressed', 'I feel low', 'I just want to talk'],
    continue: ['Tell me more', 'Help me reflect', 'Suggest a next step']
  },
  rw: {
    start: ['Mfite umunaniro', 'Numva nacitse intege', 'Ndashaka kuganira gusa'],
    continue: ['Mbwira byinshi', 'Mfasha gutekereza ku byo numva', 'Ngira inama y’intambwe ikurikira']
  }
};

function localSafetyNotice(language: 'en' | 'rw', level: RiskLevel): string | null {
  if (level === 'crisis') {
    return language === 'en'
      ? 'This is an AI companion, not an emergency service. If you may act now, call 112 or 114, or go to the nearest emergency department. You deserve immediate human support.'
      : 'Uyu ni umugenzi wa AI, ntabwo ari serivisi y’ubutabazi bwihutirwa. Niba ushobora gukora ikintu cyo kwihera, hamagara 112 cyangwa 114, cyangwa ujye ku bitaro biri hafi. Ukwiye ubufasha bw’umuntu vuba.';
  }
  if (level === 'high') {
    return language === 'en'
      ? 'This is an AI companion, not a counsellor. If things feel unsafe, please contact a human counsellor or call 114.'
      : 'Uyu ni umugenzi wa AI, ntabwo ari umujyanama. Niba utekanye, vugana n’umujyanama cyangwa uhamagare 114.';
  }
  return null;
}

export function buildLocalReply(input: CompanionInput): CompanionReply {
  const { text, language, assessment } = input;
  const intent = detectIntent(text);
  const label = labels[language][intent];
  const previousReply = [...(input.history || [])].reverse().find((item) => item.role === 'assistant')?.text ?? '';
  const suggestion = pickFresh(copingSuggestions[language][intent], previousReply);
  const opening = pickFresh(openers[language], previousReply);

  if (assessment.level === 'crisis') {
    return {
      text:
        language === 'en'
          ? `${opening} What you are carrying sounds very serious, and you should not face it alone. I am an AI companion, not a counsellor or emergency service. Please contact a human right now: call 112 or 114, use the crisis button, or go to the nearest emergency department. If you can, stay with someone you trust. Would you like me to show you the crisis contacts now?`
          : `${opening} Ibiri kuriwe ni byo kuremereye, kandi ntukwiye kubihanganira wenyine. Ndi umugenzi wa AI, ntabwo ndi umujyanama cyangwa serivisi y’ubutabazi bwihutirwa. Nyamuneka vugana n’umuntu ubu: hamagara 112 cyangwa 114, koresha buto y’ubufasha bwihutirwa, cyangwa ujye ku bitaro biri hafi. Niba ushobora, guma hafi y’umuntu wizewe. Ushaka ko nkwereka nimero z’ubufasha ubu?`,
      provider: 'local',
      suggestions: language === 'en' ? ['Call 112', 'Call 114', 'Talk to a counsellor'] : ['Hamagara 112', 'Hamagara 114', 'Vugana n’umujyanama'],
      safetyNotice: localSafetyNotice(language, assessment.level)
    };
  }

  if (assessment.level === 'high') {
    return {
      text:
        language === 'en'
          ? `${opening} ${label} I do not want you to sit with this alone. It may help to contact a counsellor on this platform or call 114. While we talk, try one small grounding step: ${suggestion.toLowerCase()} Would you like to request a counsellor or keep talking with me first?`
          : `${opening} ${label} Ntabwo nshaka ko ubihanganira wenyine. Byafasha kuvugana n’umujyanama uri kuri iyi platform cyangwa guhamagara 114. Mu gihe tuganira, gerageza intambwe nto: ${suggestion.toLowerCase()} Ushaka gusaba umujyanama cyangwa tukomeze tuganire?`,
      provider: 'local',
      suggestions: language === 'en' ? ['Request a counsellor', 'Show coping steps', 'Keep talking'] : ['Saba umujyanama', 'Erekana uburyo bwo kwihangana', 'Komeza tuganire'],
      safetyNotice: localSafetyNotice(language, assessment.level)
    };
  }

  // Greetings and short replies: a warm, simple invitation, without thanks or a second question.
  if (intent === 'greeting' || intent === 'acknowledge') {
    return {
      text: `${label} ${suggestion}`,
      provider: 'local',
      suggestions: quickReplies[language].start,
      safetyNotice: localSafetyNotice(language, assessment.level)
    };
  }

  const parts = [heavyIntents.includes(intent) ? opening : '', label, suggestion, pickFresh(closingQuestions[language], previousReply)];
  return {
    text: parts.filter(Boolean).join(' '),
    provider: 'local',
    suggestions: quickReplies[language].continue,
    safetyNotice: localSafetyNotice(language, assessment.level)
  };
}

const safetySystemPrompt = `You are Nzigira, the companion of Nzigira Wellness TrustPoint, a safe, non-diagnostic bilingual mental health companion for young adults in Rwanda.
You support reflection and coping only. You never diagnose, prescribe, or claim to replace a counsellor.
You must reply in the user's selected language. Be warm, concise, culturally respectful, and plain.
If the user expresses suicidal thoughts, self-harm, immediate danger, abuse, or inability to stay safe:
- prioritise immediate human help
- mention Rwanda emergency 112, health line 114, and going to the nearest emergency department
- do not provide methods, instructions, or encouragement for self-harm
- do not promise confidentiality you cannot keep
Do not ask for names, emails, locations, or other identifying details.`;

async function externalReply(input: CompanionInput): Promise<CompanionReply | null> {
  // High-risk and crisis messages always get the reviewed built-in safety reply, never a model's.
  if (input.assessment.level === 'high' || input.assessment.level === 'crisis') return null;

  const result = await generateAiText({
    purpose: 'companion',
    system: `${safetySystemPrompt}
Keep replies short: 2 to 4 sentences, plain text, no headings or lists, at most one question.
Reply only in ${input.language === 'rw' ? 'Kinyarwanda' : 'English'}.`,
    messages: [...(input.history || []).slice(-8), { role: 'user', text: input.text }]
  });
  if (!result) return null;
  return {
    text: result.text,
    provider: result.provider,
    suggestions: quickReplies[input.language].continue,
    safetyNotice: localSafetyNotice(input.language, input.assessment.level)
  };
}

export async function generateCompanionReply(input: CompanionInput): Promise<CompanionReply> {
  if (input.assessment.level === 'crisis' || input.assessment.level === 'high') {
    return buildLocalReply(input);
  }
  const external = await externalReply(input);
  return external || buildLocalReply(input);
}
