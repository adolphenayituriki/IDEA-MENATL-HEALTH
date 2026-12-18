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

function phraseIsNegated(normalized: string, phrase: string): boolean {
  const index = normalized.indexOf(phrase);
  if (index < 0) return false;
  const before = normalized.slice(Math.max(0, index - 48), index).trim().split(' ');
  return before.slice(-4).some((word) => negationWords.has(word));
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
export function assessRisk(text: string, model: RiskModelArtifact | null = loadRiskModel()): RiskAssessment {
  const cleaned = text?.trim() || '';
  const lexicon = scoreLexicon(cleaned);
  const decision = decideLevel(lexicon, model, cleaned);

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
