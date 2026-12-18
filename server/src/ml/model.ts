import type { RiskLevel, RiskModelArtifact } from '../services/riskService.js';
import type { TrainingExample } from './dataset.js';
import { extractFeatures } from './features.js';

export const riskLevels: RiskLevel[] = ['low', 'moderate', 'high', 'crisis'];

type SparseVector = Array<[number, number]>;

function buildVocabulary(examples: TrainingExample[]): { vocabulary: Record<string, number>; idf: number[] } {
  const documentFrequency: Record<string, number> = {};
  for (const example of examples) {
    for (const feature of new Set(extractFeatures(example.text))) {
      documentFrequency[feature] = (documentFrequency[feature] || 0) + 1;
    }
  }

  const vocabulary: Record<string, number> = {};
  Object.keys(documentFrequency)
    .sort()
    .forEach((feature, index) => {
      vocabulary[feature] = index;
    });

  const total = examples.length || 1;
  const idf = new Array(Object.keys(vocabulary).length).fill(1);
  for (const [feature, index] of Object.entries(vocabulary)) {
    idf[index] = Math.log((total + 1) / ((documentFrequency[feature] || 0) + 1)) + 1;
  }
  return { vocabulary, idf };
}

function vectorize(text: string, vocabulary: Record<string, number>, idf: number[]): SparseVector {
  const counts = new Map<number, number>();
  for (const feature of extractFeatures(text)) {
    const index = vocabulary[feature];
    if (index === undefined) continue;
    counts.set(index, (counts.get(index) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([index, count]) => [index, (1 + Math.log(count)) * idf[index]] as [number, number])
    .sort((a, b) => a[0] - b[0]);
}

function norm(vector: SparseVector): number {
  return Math.sqrt(vector.reduce((sum, [, value]) => sum + value * value, 0)) || 1;
}

/** Trains the TF-IDF (word + bigram, stop words removed) k-nearest-neighbour risk model. */
export function trainModel(examples: TrainingExample[], k = 7): RiskModelArtifact {
  const { vocabulary, idf } = buildVocabulary(examples);
  return {
    version: `tfidf-knn-v2-${examples.length}-${Date.now()}`,
    type: 'tfidf-knn-v1',
    labels: riskLevels,
    vocabulary,
    idf,
    examples: examples.map((example) => {
      const vector = vectorize(example.text, vocabulary, idf);
      return { label: example.label, vector, norm: norm(vector) };
    }),
    k
  };
}
