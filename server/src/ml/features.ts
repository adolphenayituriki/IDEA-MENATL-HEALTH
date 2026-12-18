export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenize(text: string): string[] {
  return normalizeText(text)
    .split(' ')
    .map((token) => token.replace(/^['-]+|['-]+$/g, ''))
    .filter((token) => token.length > 1);
}

/**
 * Everyday words that say nothing about distress but appear in crisis examples
 * ("Please help me", "I want to..."). Matching on them made ordinary requests look like
 * crises, so they are left out of the model's features. Negations are kept on purpose,
 * and the safety lexicon still reads the full text.
 */
export const STOPWORDS = new Set([
  'me', 'my', 'to', 'an', 'the', 'and', 'or', 'of', 'in', 'on', 'at', 'for', 'with', 'about', 'from', 'into',
  'is', 'am', 'are', 'was', 'be', 'it', 'this', 'that', 'so', 'just', 'you', 'your', 'can', 'could', 'would',
  'will', 'do', 'want', 'like', 'please', 'help', 'how', 'what', 'some', 'after', 'before', 'more', 'get', 'need',
  'na', 'ni', 'ku', 'mu', 'kuri', 'ko', 'ngo', 'cyangwa', 'ariko', 'ndashaka', 'nshaka', 'mfasha', 'murakoze'
]);

export const FEATURE_OPTIONS = { dropStopwords: true };

export function extractFeatures(text: string): string[] {
  const tokens = tokenize(text).filter((token) => !STOPWORDS.has(token));
  const features = [...tokens];
  for (let index = 0; index < tokens.length - 1; index += 1) {
    features.push(`${tokens[index]}_${tokens[index + 1]}`);
  }
  return features;
}

export const negationWords = new Set([
  'not',
  'no',
  'never',
  'none',
  'nobody',
  'nothing',
  'cannot',
  "can't",
  "don't",
  "doesn't",
  "didn't",
  "won't",
  'nta',
  'ntib',
  'sin',
  'sinshaka',
  'sink',
  'ntuk',
  'ntu',
  'ntakiri',
  'ntabwo'
]);
