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

export function extractFeatures(text: string): string[] {
  const tokens = tokenize(text);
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
