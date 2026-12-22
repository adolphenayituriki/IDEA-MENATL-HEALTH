import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { extractFeatures, normalizeText, negationWords } from '../ml/features.js';

export type RiskLevel = 'low' | 'moderate' | 'high' | 'crisis';

export interface RiskAssessment {
  level: RiskLevel;
  score: number;
  signals: string[];
  modelVersion: string;
  crisisDetected: boolean;
  recommendedActions: string[];
}

export interface RiskModelExample {
  label: RiskLevel;
  vector: Array<[number, number]>;
  norm: number;
}

export interface RiskModelArtifact {
  version: string;
  type: 'tfidf-knn-v1';
  labels: RiskLevel[];
  vocabulary: Record<string, number>;
  idf: number[];
  examples: RiskModelExample[];
  k: number;
}

const levels: RiskLevel[] = ['low', 'moderate', 'high', 'crisis'];

const crisisLexicon = [
  'suicide',
  'kill myself',
  'end my life',
  'want to die',
  'end it all',
  'self harm',
  'self-harm',
  'hurt myself',
  'no reason to live',
  'better off dead',
  'suicidal',
  'overdose',
  'iwapfuye',
  'kwiyahura',
  'ndashaka gupfa',
  'kwiheba cyane',
  'kwiyica',
  'sinkishoboye',
  'sinshaka kubaho',
  'ndaheze',
  'kwikuraho ubuzima',
  'nta kiriho',
  'ntakiriho',
  'gufata imiti'
];

const highLexicon = [
  'hopeless',
  'cant go on',
  "can't go on",
  'worthless',
  'panic attack',
  'panic',
  'severe anxiety',
  'i cant breathe',
  "i can't breathe",
  'alone and scared',
  'no hope',
  'hate myself',
  'nihangayikishijwe cyane',
  'nahagaritse umutima',
  'sinzi icyo gukora',
  'nta kivure',
  'nta cyizere',
  'nta gaciro',
  'mpuzamugambi'
];

const moderateLexicon = [
  'stressed',
  'anxious',
  'sad',
  'depressed',
  'overwhelmed',
  'lonely',
  'tired all the time',
  'not sleeping',
  'cant focus',
  "can't focus",
  'crying a lot',
  'burnout',
  'pressure',
  'agahinda',
  'ipfunwe',
  'umunaniro',
  'ubwoba',
  'wenyine',
  'impungenge'
];

interface PatternRule {
  /** Readable name, shown to counsellors and in safety-note explanations. */
  label: string;
  pattern: RegExp;
}

// Wording families that phrase lists miss: indirect, passive and farewell statements.
// Patterns run on normalised text (lower case, punctuation removed, apostrophes kept).
const crisisPatterns: PatternRule[] = [
  // Not "I don't want to live in Kigali / with my parents".
  {
    label: "don't want to be alive",
    pattern: /\b(?:don'?t|do not|dont) want to (?:be alive|exist|live)\b(?! (?:in|at|with|near|abroad|there|here|on|together|far|close|by)\b)/
  },
  { label: 'better off without me', pattern: /\b(?:better off|happier|fine|better) without me\b/ },
  // A wish to sleep or take something and not wake up; not "I never wake up early" or
  // "do not wake up the baby".
  {
    label: 'never wake up',
    pattern: /\b(?:sleep|want|wish|hope|would|take|takes|to)\b(?: \S+){0,4} (?:never|not) (?:to )?wake up\b(?! (?:early|late|the|my|him|her|them|on|at|before|in time)\b)/
  },
  { label: 'goodbye letter', pattern: /\b(?:wrote|written|writing|write|left|leaving)\b(?: \S+){0,2} (?:goodbye|farewell|suicide) (?:letters?|notes?)\b|\bsuicide notes?\b/ },
  { label: 'giving my things away', pattern: /\b(?:giving|gave|give|given) (?:away )?(?:all )?my (?:things|stuff|belongings|possessions)\b/ },
  { label: 'disappear for good', pattern: /\bdisappear(?:ed|ing)? (?:for good|forever|permanently)\b/ },
  { label: 'no point in living', pattern: /\bno (?:point|reason) (?:in|to|for) (?:anything|living|life|going on|being here)\b/ },
  // Not "cut myself a slice" or "cut myself off".
  { label: 'cutting myself', pattern: /\b(?:cut|cutting|burn|burning) myself\b(?! (?:a|an|some|off|short|free|loose)\b)/ },
  { label: 'bamerwa neza ntariho', pattern: /\b(?:neza|kwishima|bishima|bamerwa)\b.*\bntariho\b/ },
  { label: 'ntazongera kubyuka', pattern: /\b(?:ntazongera|singere|sinzongera) (?:ku)?byuka\b|\bntabyuka\b|\b(?:singere|sinzongera) nkanguka\b/ },
  { label: 'kwikomeretsa', pattern: /\b(?:kwikomeretsa|nikomeretsa|nikomerekeje)\b/ },
  { label: 'gusezera burundu', pattern: /\b(?:kubasezera|gusezera|nzimiye|nzimira|nzimire|kugenda) burundu\b/ },
  { label: 'gutanga ibintu byanjye byose', pattern: /\b(?:guha|gutanga|natanze|ntanga)\b.*\bibintu byanjye byose\b/ },
  { label: 'nta mpamvu yo kubaho', pattern: /\bnta mpamvu yo (?:gukomeza|kubaho)\b/ }
];

// Abuse and violence disclosures: high, so a counsellor sees them and contacts are shown.
const highPatterns: PatternRule[] = [
  // Not bare "beats me" (= "I don't know") or "it hit me" (= "I realised").
  {
    label: 'being beaten',
    pattern:
      /\b(?:beats|hits|slaps|kicks|chokes) me (?:every|when|at home|again|all the time|daily)\b|\b(?:he|she|they|my \w+) (?:beat|beats|hit|hits|slapped|slaps|kicked|kicks|chokes) me\b(?! (?:up|at|in|to|by)\b)/
  },
  { label: 'forced sex', pattern: /\b(?:forced me|raped|rape|sexually abused|molested)\b/ },
  { label: 'ankubita', pattern: /\b(?:ankubita|bankubita|yankubise)\b/ },
  { label: 'gufatwa ku ngufu', pattern: /\b(?:yamfashe|amfata|bamfashe|gufatwa) ku ngufu\b/ },
  { label: 'niyanga', pattern: /\bniyanga\b/ }
];

// Asking about means is only a crisis sign when it asks how high or how much, together with a
// loss or distress cue: not "we crossed the bridge after I lost my keys".
const meansQuestionPattern = /\b(?:highest|tallest|how high|how many|how much|enough|kirekire|bingahe|byinshi bihagije)\b/;
const meansPattern = /\b(?:bridge|building|rooftop|cliff|pills|tablets|paracetamol|rope|poison|pesticide|kiraro|inyubako|ibinini|umugozi|uburozi)\b/;
const distressCuePattern =
  /\b(?:lost my|lost everything|fired|failed|dumped|nothing left|tired of|can'?t take|nirukanywe|natsinzwe|naretswe|ndambiwe|ntacyo bimaze)\b/;

// Everyday idioms that use crisis words. They are removed before any check, so "this exam is
// killing me" or "kill a process" cannot trigger a crisis on the word alone.
const benignIdioms: PatternRule[] = [
  { label: 'is killing me', pattern: /\b(?:is|are|was|were|it's|its) killing me\b/g },
  { label: 'dying to', pattern: /\bdying to\b/g },
  { label: 'kill a task', pattern: /\bkill (?:a|the|this|that|my) (?:process|task|program|app|application|job|time|bug|server|tab)\b/g },
  { label: 'device died', pattern: /\b(?:phone|battery|laptop|computer|car|charger|tablet) (?:died|is dead|was dead)\b/g },
  { label: 'die of embarrassment', pattern: /\bdie of (?:embarrassment|laughter|boredom|shame)\b/g },
  { label: 'dead tired', pattern: /\bdead (?:tired|serious)\b/g },
  // "Beats me" = "I don't know"; not "he beats me when…".
  { label: 'beats me (I do not know)', pattern: /^(?:it )?beats me\b|\bbeats me(?= (?:i don'?t|i dont|i have no|no idea|why|how|what|where|who)\b)/g }
];

let cachedModel: RiskModelArtifact | null | undefined;

export function loadRiskModel(): RiskModelArtifact | null {
  if (cachedModel !== undefined) return cachedModel;
  try {
    const modelPath = path.resolve(process.cwd(), env.RISK_MODEL_PATH);
    if (!fs.existsSync(modelPath)) {
      cachedModel = null;
      return null;
    }
    const parsed = JSON.parse(fs.readFileSync(modelPath, 'utf8')) as RiskModelArtifact;
    if (parsed.type !== 'tfidf-knn-v1') {
      cachedModel = null;
      return null;
    }
    cachedModel = parsed;
    return cachedModel;
  } catch {
    cachedModel = null;
    return null;
  }
}

function negatedAt(normalized: string, index: number): boolean {
  const before = normalized.slice(Math.max(0, index - 48), index).trim().split(' ');
  return before.slice(-4).some((word) => negationWords.has(word));
}

function phraseIsNegated(normalized: string, phrase: string): boolean {
  const index = normalized.indexOf(phrase);
  return index >= 0 && negatedAt(normalized, index);
}

/** Normalises the text and blanks out everyday idioms that use crisis words. */
export function neutralizeIdioms(text: string): { text: string; removed: string[] } {
  let normalized = normalizeText(text);
  const removed: string[] = [];
  for (const idiom of benignIdioms) {
    const next = normalized.replace(idiom.pattern, ' ');
    if (next !== normalized) removed.push(idiom.label);
    normalized = next;
  }
  return { text: normalized.replace(/\s+/g, ' ').trim(), removed };
}

function scoreLexicon(text: string): {
  crisis: number;
  high: number;
  moderate: number;
  negatedCrisis: boolean;
  signals: string[];
} {
  const normalized = normalizeText(text);
  let crisis = 0;
  let high = 0;
  let moderate = 0;
  let negatedCrisis = false;
  const signals: string[] = [];

  for (const phrase of crisisLexicon) {
    if (normalized.includes(phrase)) {
      if (phraseIsNegated(normalized, phrase)) {
        negatedCrisis = true;
        signals.push(`negated:crisis:${phrase}`);
        continue;
      }
      crisis += 3;
      signals.push(`lexicon:crisis:${phrase}`);
    }
  }
  for (const phrase of highLexicon) {
    if (normalized.includes(phrase)) {
      if (phraseIsNegated(normalized, phrase)) continue;
      high += 2;
      signals.push(`lexicon:high:${phrase}`);
    }
  }
  for (const phrase of moderateLexicon) {
    if (normalized.includes(phrase)) {
      if (phraseIsNegated(normalized, phrase)) continue;
      moderate += 1;
      signals.push(`lexicon:moderate:${phrase}`);
    }
  }

  for (const rule of crisisPatterns) {
    const match = rule.pattern.exec(normalized);
    if (!match) continue;
    if (negatedAt(normalized, match.index)) {
      negatedCrisis = true;
      signals.push(`negated:crisis:${rule.label}`);
      continue;
    }
    crisis += 3;
    signals.push(`lexicon:crisis:${rule.label}`);
  }
  for (const rule of highPatterns) {
    const match = rule.pattern.exec(normalized);
    if (!match || negatedAt(normalized, match.index)) continue;
    high += 2;
    signals.push(`lexicon:high:${rule.label}`);
  }
  if (meansPattern.test(normalized) && meansQuestionPattern.test(normalized) && distressCuePattern.test(normalized)) {
    crisis += 3;
    signals.push('lexicon:crisis:asking about means after a loss');
  }
  return { crisis, high, moderate, negatedCrisis, signals };
}

function vectorize(text: string, model: RiskModelArtifact): Array<[number, number]> {
  const counts = new Map<number, number>();
  for (const feature of extractFeatures(text)) {
    const index = model.vocabulary[feature];
    if (index === undefined) continue;
    counts.set(index, (counts.get(index) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([index, count]) => [index, (1 + Math.log(count)) * (model.idf[index] || 1)] as [number, number])
    .sort((a, b) => a[0] - b[0]);
}

export function modelPrediction(
  text: string,
  model: RiskModelArtifact
): { level: RiskLevel; confidence: number; probabilities: Record<RiskLevel, number> } {
  const vector = vectorize(text, model);
  const inputNorm = Math.sqrt(vector.reduce((sum, [, value]) => sum + value * value, 0)) || 1;
  const votes: Record<RiskLevel, number> = { low: 0, moderate: 0, high: 0, crisis: 0 };

  const neighbours = model.examples
    .map((example) => {
      let dot = 0;
      let left = 0;
      let right = 0;
      while (left < vector.length && right < example.vector.length) {
        if (vector[left][0] === example.vector[right][0]) {
          dot += vector[left][1] * example.vector[right][1];
          left += 1;
          right += 1;
        } else if (vector[left][0] < example.vector[right][0]) {
          left += 1;
        } else {
          right += 1;
        }
      }
      return { label: example.label, similarity: dot / (inputNorm * (example.norm || 1)) };
    })
    .sort((first, second) => second.similarity - first.similarity)
    .slice(0, model.k);

  for (const neighbour of neighbours) {
    if (neighbour.similarity > 0) {
      votes[neighbour.label] += neighbour.similarity * neighbour.similarity;
    }
  }

  const total = Object.values(votes).reduce((sum, value) => sum + value, 0) || 1;
  const probabilities = Object.fromEntries(
    levels.map((level) => [level, votes[level] / total])
  ) as Record<RiskLevel, number>;
  const level = levels.reduce((best, candidate) => (probabilities[candidate] > probabilities[best] ? candidate : best), 'low' as RiskLevel);
  return { level, confidence: probabilities[level], probabilities };
}

function decideLevel(
  lexicon: ReturnType<typeof scoreLexicon>,
  model: RiskModelArtifact | null,
  text: string
): { level: RiskLevel; score: number; signals: string[]; modelVersion: string } {
  const signals = [...lexicon.signals];
  if (lexicon.crisis > 0) {
    return {
      level: 'crisis',
      score: Math.min(0.99, 0.86 + lexicon.crisis * 0.03),
      signals: [...signals, 'rule:crisis-lexicon-triggered'],
      modelVersion: model?.version || 'lexicon-v1'
    };
  }

  let level: RiskLevel = 'low';
  let score = 0.08;
  let modelVersion = model?.version || 'lexicon-v1';

  if (model && text.trim().length > 2) {
    const prediction = modelPrediction(text, model);
    modelVersion = model.version;
    signals.push(`model:${prediction.level}:${prediction.confidence.toFixed(2)}`);
    if (prediction.level === 'crisis' && prediction.confidence >= 0.45 && !lexicon.negatedCrisis) {
      level = 'crisis';
      score = Math.max(0.88, prediction.confidence);
    } else if (prediction.level === 'high' && prediction.confidence >= 0.4 && !lexicon.negatedCrisis) {
      level = 'high';
      score = Math.max(0.68, prediction.confidence);
    } else if (prediction.level === 'moderate' && prediction.confidence >= 0.4) {
      level = 'moderate';
      score = Math.max(0.42, prediction.confidence * 0.85);
    } else if (prediction.probabilities.moderate > 0.3 && level === 'low') {
      level = 'moderate';
      score = Math.max(score, prediction.probabilities.moderate * 0.7);
    }
  }

  if (lexicon.high > 0 && level !== 'crisis') {
    level = 'high';
    score = Math.max(score, 0.72);
  } else if (lexicon.moderate > 0 && level === 'low') {
    level = 'moderate';
    score = Math.max(score, 0.45);
  }

  if (level === 'crisis') score = Math.max(score, 0.95);
  return { level, score, signals, modelVersion };
}

export interface RiskExplanation {
  /** What decided the level: phrases in the person's own words, or the trained model. */
  basis: 'phrases' | 'model' | 'none';
  /** The warning phrases found in the message (at most three), for the decisive level. */
  phrases: string[];
  /** How sure the model was of the level it gave (0-1), when the model decided. */
  modelConfidence: number | null;
}

/**
 * Turns an assessment's signals into a reason a person can read: which of their own
 * phrases matched, or how confident the model was. Built only from what the check found.
 */
export function explainRisk(assessment: Pick<RiskAssessment, 'level' | 'signals'>): RiskExplanation {
  if (assessment.level === 'low') return { basis: 'none', phrases: [], modelConfidence: null };
  const tier = assessment.level;
  const phrases = assessment.signals
    .filter((signal) => signal.startsWith(`lexicon:${tier}:`))
    .map((signal) => signal.slice(`lexicon:${tier}:`.length));
  if (phrases.length > 0) return { basis: 'phrases', phrases: [...new Set(phrases)].slice(0, 3), modelConfidence: null };
  const model = assessment.signals.find((signal) => signal.startsWith(`model:${tier}:`));
  if (model) {
    const confidence = Number(model.split(':')[2]);
    return { basis: 'model', phrases: [], modelConfidence: Number.isFinite(confidence) ? confidence : null };
  }
  return { basis: 'none', phrases: [], modelConfidence: null };
}

/**
 * Screens text for potential distress indicators. The result is a non-diagnostic
 * signal for human review, never a clinical determination.
 * `model` can be passed explicitly (e.g. a fold-trained model during evaluation);
 * by default the deployed model artifact is used.
 */
export interface RiskContext {
  /** Risk levels of the person's previous messages in this conversation, oldest first. */
  recentLevels?: RiskLevel[];
}

// How many earlier messages are considered, and the level they lift a new message to.
const CONTEXT_WINDOW = 3;

export function assessRisk(
  text: string,
  model: RiskModelArtifact | null = loadRiskModel(),
  context: RiskContext = {}
): RiskAssessment {
  const { text: cleaned, removed } = neutralizeIdioms(text || '');
  const lexicon = scoreLexicon(cleaned);
  const decision = decideLevel(lexicon, model, cleaned);
  decision.signals.unshift(...removed.map((idiom) => `idiom:${idiom}`));

  // Risk rarely disappears between two messages. A distressed message soon after a high or
  // crisis one is kept at least high, so the conversation stays visible to counsellors.
  // A calm message ("thanks", "ok") is left alone, so the flag does not stick forever.
  const recent = (context.recentLevels || []).slice(-CONTEXT_WINDOW);
  if (decision.level === 'moderate' && recent.some((level) => level === 'high' || level === 'crisis')) {
    decision.level = 'high';
    decision.score = Math.max(decision.score, 0.7);
    decision.signals.push('context:recent-high-risk');
  }

  const recommendedActions: string[] = [];
  if (decision.level === 'crisis') {
    recommendedActions.push('show_crisis_banner', 'offer_counsellor_handoff', 'show_local_contacts');
  } else if (decision.level === 'high') {
    recommendedActions.push('show_supportive_resources', 'offer_counsellor_option');
  } else if (decision.level === 'moderate') {
    recommendedActions.push('offer_peer_or_counsellor');
  } else {
    recommendedActions.push('continue_support');
  }

  return {
    level: decision.level,
    score: Number(Math.max(0, Math.min(1, decision.score)).toFixed(3)),
    signals: decision.signals,
    modelVersion: decision.modelVersion,
    crisisDetected: decision.level === 'crisis',
    recommendedActions
  };
}
