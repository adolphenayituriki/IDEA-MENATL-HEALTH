/**
 * Classification metrics used to evaluate the distress-indicator component
 * (accuracy, precision, recall, F1-score), as required by the study objectives.
 * Pure functions with no I/O so they can be unit tested.
 */

export interface ClassMetrics {
  precision: number;
  recall: number;
  f1: number;
  support: number;
}

export interface ClassificationReport<L extends string> {
  n: number;
  accuracy: number;
  perClass: Record<L, ClassMetrics>;
  macro: { precision: number; recall: number; f1: number };
  weighted: { precision: number; recall: number; f1: number };
  /** confusion[actual][predicted] = count */
  confusion: Record<L, Record<L, number>>;
}

function safeDivide(numerator: number, denominator: number): number {
  return denominator === 0 ? 0 : numerator / denominator;
}

function round(value: number): number {
  return Number(value.toFixed(4));
}

export function classificationReport<L extends string>(
  labels: readonly L[],
  actual: readonly L[],
  predicted: readonly L[]
): ClassificationReport<L> {
  if (actual.length !== predicted.length) {
    throw new Error('actual and predicted must have the same length');
  }

  const confusion = Object.fromEntries(
    labels.map((row) => [row, Object.fromEntries(labels.map((col) => [col, 0]))])
  ) as Record<L, Record<L, number>>;

  let correct = 0;
  actual.forEach((truth, index) => {
    const guess = predicted[index];
    confusion[truth][guess] += 1;
    if (truth === guess) correct += 1;
  });

  const perClass = {} as Record<L, ClassMetrics>;
  for (const label of labels) {
    const truePositive = confusion[label][label];
    const predictedPositive = labels.reduce((sum, row) => sum + confusion[row][label], 0);
    const support = labels.reduce((sum, col) => sum + confusion[label][col], 0);
    const precision = safeDivide(truePositive, predictedPositive);
    const recall = safeDivide(truePositive, support);
    const f1 = safeDivide(2 * precision * recall, precision + recall);
    perClass[label] = { precision: round(precision), recall: round(recall), f1: round(f1), support };
  }

  const present = labels.filter((label) => perClass[label].support > 0);
  const n = actual.length;
  const average = (key: 'precision' | 'recall' | 'f1', weighted: boolean) =>
    round(
      weighted
        ? safeDivide(present.reduce((sum, label) => sum + perClass[label][key] * perClass[label].support, 0), n)
        : safeDivide(present.reduce((sum, label) => sum + perClass[label][key], 0), present.length)
    );

  return {
    n,
    accuracy: round(safeDivide(correct, n)),
    perClass,
    macro: { precision: average('precision', false), recall: average('recall', false), f1: average('f1', false) },
    weighted: { precision: average('precision', true), recall: average('recall', true), f1: average('f1', true) },
    confusion
  };
}

/**
 * Deterministic stratified k-fold split. Items with the same stratum key are
 * spread evenly across folds so every fold has a similar label/language mix.
 */
export function stratifiedFolds<T>(items: readonly T[], k: number, strataKey: (item: T) => string, seed = 42): T[][] {
  if (k < 2) throw new Error('k must be at least 2');
  let state = seed >>> 0;
  const random = () => {
    // mulberry32: small seeded PRNG so evaluation results are reproducible.
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = strataKey(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(item);
  }

  const folds: T[][] = Array.from({ length: k }, () => []);
  let offset = 0;
  for (const key of [...groups.keys()].sort()) {
    const group = [...groups.get(key)!];
    for (let index = group.length - 1; index > 0; index -= 1) {
      const swap = Math.floor(random() * (index + 1));
      [group[index], group[swap]] = [group[swap], group[index]];
    }
    group.forEach((item, index) => folds[(index + offset) % k].push(item));
    offset += group.length;
  }
  return folds;
}
