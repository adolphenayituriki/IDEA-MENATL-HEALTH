import { generateAiText } from './aiService.js';

/**
 * Suggests counsellors for what a person wants help with.
 * Step 1 finds the topics in their words: the configured AI when there is one (it understands
 * Kinyarwanda and loose wording better), plus a built-in word list that always works.
 * Step 2 ranks counsellors with plain rules (shared topics, language, how busy they are),
 * so the choice itself is predictable and testable. Nothing here stores or logs the text.
 */

export const MATCH_TOPICS = [
  'stress',
  'anxiety',
  'depression',
  'trauma',
  'grief',
  'family',
  'relationships',
  'school',
  'work',
  'addiction',
  'abuse',
  'sleep',
  'selfesteem'
] as const;

export type MatchTopic = (typeof MATCH_TOPICS)[number];

/** Word starts, in English and Kinyarwanda. Matched at the start of a word, case ignored. */
const TOPIC_WORDS: Record<MatchTopic, string[]> = {
  stress: ['stress', 'pressure', 'overwhelm', 'burnout', 'burned out', 'exhausted', 'umunaniro', 'igitutu', 'ndananiwe', 'nanirwa', 'naniwe'],
  anxiety: ['anxi', 'worry', 'worri', 'panic', 'nervous', 'afraid', 'scared', 'guhangayika', 'ndahangayitse', 'mpangayitse', 'ubwoba', 'impungenge'],
  depression: ['depress', 'sad', 'hopeless', 'empty inside', 'lonely', 'loneliness', 'low mood', 'agahinda', 'kwiheba', 'ndihebye', 'irungu', 'nta cyizere'],
  trauma: ['trauma', 'ptsd', 'flashback', 'nightmare', 'genocide', 'ihungabana', 'ihahamuka', 'inzozi mbi', 'jenoside', 'kwibuka'],
  grief: ['grief', 'griev', 'mourning', 'passed away', 'died', 'death of', 'funeral', 'lost my', 'intimba', 'yapfuye', 'gupfusha', 'napfushije', 'urupfu', 'kubura uwanjye'],
  family: ['family', 'parent', 'mother', 'father', 'mum', 'mom', 'dad', 'sibling', 'brother', 'sister', 'umuryango', 'ababyeyi', 'umubyeyi', 'mama', 'papa', 'data', 'iwacu'],
  relationships: ['relationship', 'boyfriend', 'girlfriend', 'partner', 'breakup', 'break up', 'broke up', 'marriage', 'husband', 'wife', 'urukundo', 'umukunzi', 'gutandukana', 'twatandukanye', 'umugabo wanjye', 'umugore wanjye', 'ubukwe'],
  school: ['school', 'exam', 'study', 'studies', 'university', 'college', 'class', 'teacher', 'student', 'grades', 'ishuri', 'ikizamini', 'ibizamini', 'kwiga', 'kaminuza', 'umwarimu', 'amanota', 'umunyeshuri'],
  work: ['work', 'job', 'unemploy', 'career', 'boss', 'money', 'debt', 'akazi', 'ubushomeri', 'amafaranga', 'umukoresha', 'ideni'],
  addiction: ['alcohol', 'drunk', 'drinking', 'drug', 'addict', 'weed', 'smoking', 'gambling', 'betting', 'inzoga', 'ibiyobyabwenge', 'urumogi', 'itabi', 'gusinda'],
  abuse: ['abuse', 'violence', 'rape', 'assault', 'harass', 'beaten', 'ihohoterwa', 'guhohoterwa', 'nahohotewe', 'gufatwa ku ngufu', 'gukubitwa'],
  sleep: ['sleep', 'insomnia', "can't sleep", 'ibitotsi', 'kudasinzira', 'sinsinzira', 'gusinzira'],
  selfesteem: ['confidence', 'self-esteem', 'self esteem', 'worthless', 'ugly', 'hate myself', 'kwigirira icyizere', 'nta gaciro', 'kwiyanga', 'ndiyanga']
};

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const TOPIC_PATTERNS: Array<[MatchTopic, RegExp]> = MATCH_TOPICS.map((topic) => [
  topic,
  new RegExp(`(^|[^\\p{L}])(${TOPIC_WORDS[topic].map(escapeRegex).join('|')})`, 'iu')
]);

/** Topics named in a text, in a fixed order. Used on what people write and on counsellors' own topics. */
export function topicsFromText(text: string): MatchTopic[] {
  const clean = text.replace(/[’`]/g, "'");
  return TOPIC_PATTERNS.filter(([, pattern]) => pattern.test(clean)).map(([topic]) => topic);
}

const isTopic = (value: unknown): value is MatchTopic => typeof value === 'string' && (MATCH_TOPICS as readonly string[]).includes(value);

/** Reads `{"topics": [...]}` from a model answer, keeping only known topics. */
export function parseAiTopics(answer: string | null | undefined): MatchTopic[] {
  if (!answer) return [];
  const json = answer.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return [];
  try {
    const topics = (JSON.parse(json) as { topics?: unknown }).topics;
    return Array.isArray(topics) ? [...new Set(topics.filter(isTopic))].slice(0, 3) : [];
  } catch {
    return [];
  }
}

const AI_SYSTEM = [
  'You sort what a young person in Rwanda wants help with, so they can be matched with a counsellor.',
  'They may write in Kinyarwanda, English or a mix.',
  `Answer with JSON only, like {"topics":["stress"]}, using at most 3 of these ids: ${MATCH_TOPICS.join(', ')}.`,
  'If nothing fits, answer {"topics":[]}. Do not add any other text.'
].join(' ');

/** Topics from the AI when one is configured, joined with the word list (which is never skipped). */
export async function detectTopics(text: string): Promise<{ topics: MatchTopic[]; method: 'ai' | 'keywords' }> {
  const fromWords = topicsFromText(text);
  const ai = await generateAiText({ purpose: 'counsellor-match', system: AI_SYSTEM, messages: [{ role: 'user', text }] });
  const fromAi = parseAiTopics(ai?.text);
  if (fromAi.length === 0) return { topics: fromWords.slice(0, 4), method: 'keywords' };
  return { topics: [...new Set([...fromAi, ...fromWords])].slice(0, 4), method: 'ai' };
}

/** Edit distance between two short words (insert, delete, change one letter). */
function editDistance(first: string, second: string): number {
  const row = Array.from({ length: second.length + 1 }, (_, index) => index);
  for (let i = 1; i <= first.length; i += 1) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= second.length; j += 1) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (first[i - 1] === second[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[second.length];
}

/**
 * Topics from short search words, forgiving small typing mistakes ("guhangayka", "anxeity",
 * "depresion"). Only single words of 5+ letters from the list are compared, so short words
 * cannot match by accident: up to 1 mistake for 5–7 letters, up to 2 for longer words.
 */
export function topicsFromLooseText(text: string): MatchTopic[] {
  const exact = topicsFromText(text);
  const tokens = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const found = new Set<MatchTopic>(exact);
  for (const topic of MATCH_TOPICS) {
    if (found.has(topic)) continue;
    const words = TOPIC_WORDS[topic].filter((word) => word.length >= 5 && /^\p{L}+$/u.test(word));
    const hit = tokens.some((token) =>
      token.length >= 4 &&
      words.some((word) => {
        const allowed = word.length >= 8 ? 2 : 1;
        // Compare the whole token and the token cut to the word's length (word starts, like "depress").
        return editDistance(token, word) <= allowed || (token.length > word.length && editDistance(token.slice(0, word.length), word) <= allowed);
      })
    );
    if (hit) found.add(topic);
  }
  return MATCH_TOPICS.filter((topic) => found.has(topic));
}

/** Topics for a short search: the AI when configured, joined with the typo-tolerant word check. */
export async function searchTopics(text: string): Promise<{ topics: MatchTopic[]; method: 'ai' | 'keywords' }> {
  const fromWords = topicsFromLooseText(text);
  const ai = await generateAiText({ purpose: 'counsellor-search', system: AI_SYSTEM, messages: [{ role: 'user', text }] });
  const fromAi = parseAiTopics(ai?.text);
  if (fromAi.length === 0) return { topics: fromWords.slice(0, 4), method: 'keywords' };
  return { topics: [...new Set([...fromAi, ...fromWords])].slice(0, 4), method: 'ai' };
}

/** Counsellors who list at least one of these topics, best match first (see rankCounsellors). */
export function counsellorsForTopics(topics: MatchTopic[], language: string, candidates: MatchCandidate[]): MatchSuggestion[] {
  if (topics.length === 0) return [];
  return rankCounsellors(topics, language, candidates, candidates.length).filter((suggestion) => suggestion.topics.length > 0);
}

export interface MatchCandidate {
  id: string;
  languages: string[];
  specialties: string[];
  title?: string;
  /** Conversations still open with this counsellor. */
  openRequests: number;
}

export interface MatchSuggestion {
  counselorId: string;
  topics: MatchTopic[];
  speaksLanguage: boolean;
}

/**
 * Best counsellors first: shared topics count most, then speaking the person's language,
 * then having fewer open conversations. At most `limit` suggestions.
 */
export function rankCounsellors(topics: MatchTopic[], language: string, candidates: MatchCandidate[], limit = 3): MatchSuggestion[] {
  return candidates
    .map((candidate) => {
      const theirs = new Set(topicsFromText([...candidate.specialties, candidate.title ?? ''].join(' · ')));
      const shared = topics.filter((topic) => theirs.has(topic));
      const speaksLanguage = candidate.languages.includes(language);
      const score = shared.length * 3 + (speaksLanguage ? 2 : 0) - Math.min(candidate.openRequests, 10) * 0.1;
      return { counselorId: candidate.id, topics: shared, speaksLanguage, score };
    })
    .sort((first, second) => second.score - first.score)
    .slice(0, limit)
    .map(({ counselorId, topics: shared, speaksLanguage }) => ({ counselorId, topics: shared, speaksLanguage }));
}
