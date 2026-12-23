const adjectives = ['Quiet', 'Brave', 'Gentle', 'Bright', 'Calm', 'Kind', 'Steady', 'Hopeful', 'Warm', 'Patient', 'Soft', 'Strong'];
const animals = ['Hill', 'Star', 'River', 'Tree', 'Moon', 'Bird', 'Flower', 'Lake', 'Sun', 'Cloud', 'Leaf', 'Rain'];
// Kinyarwanda: a word of nature with a word of character, e.g. "Inyenyeri Nziza" (a good star).
const rwNouns = ['Inyenyeri', 'Umugezi', 'Igiti', 'Ukwezi', 'Inyoni', 'Ururabo', 'Ikiyaga', 'Izuba', 'Igicu', 'Umusozi'];
const rwQualities = ['Nziza', 'Ituje', 'Ikomeye', 'Yizeye', 'Yoroshye', 'Imurika'];

const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

export function generateAlias(language: 'en' | 'rw' = 'en'): string {
  if (language === 'rw') return `${pick(rwNouns)} ${pick(rwQualities)}`;
  return `${pick(adjectives)} ${pick(animals)}`;
}

/** A few different names, none in `taken` (compared without case). Adds a number if the words run out. */
export function aliasIdeas(language: 'en' | 'rw', taken: Set<string>, count = 4): string[] {
  const ideas: string[] = [];
  for (let attempt = 0; attempt < 60 && ideas.length < count; attempt += 1) {
    let name = generateAlias(language);
    if (attempt >= 30) name = `${name} ${Math.floor(10 + Math.random() * 90)}`;
    const key = name.toLowerCase();
    if (!taken.has(key) && !ideas.some((idea) => idea.toLowerCase() === key)) ideas.push(name);
  }
  return ideas;
}

export const aliasKey = (alias: string): string => alias.trim().replace(/\s+/g, ' ').toLowerCase();

// Names that would look like staff, so peers cannot pretend to be a counsellor or the team.
const reserved = /\b(nzigira|trustpoint|urumuri|counsel+or|therapist|doctor|dr|admin|moderator|umujyanama|muganga|team|staff|official)\b/i;

/** Why a chosen group name cannot be used, or null if it is fine. Letters, numbers and spaces, 3 to 24. */
export function aliasProblem(alias: string): 'length' | 'characters' | 'reserved' | null {
  const clean = alias.trim().replace(/\s+/g, ' ');
  if (clean.length < 3 || clean.length > 24) return 'length';
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ]*$/u.test(clean)) return 'characters';
  // Long digit runs could be a phone number.
  if (/\d{5,}/.test(clean)) return 'characters';
  if (reserved.test(clean)) return 'reserved';
  return null;
}
