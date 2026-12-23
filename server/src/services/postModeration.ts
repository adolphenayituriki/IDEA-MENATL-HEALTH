import { generateAiText } from './aiService.js';

/**
 * Safety check for peer group posts and replies. It looks for words that could hurt someone else
 * or go against a supportive space. It does NOT hide someone's own pain: sadness, distress and
 * thoughts of suicide are held for a counsellor by the risk check, never treated as rule-breaking.
 *
 * Two layers:
 * - word rules (English and Kinyarwanda), at once, before anything is shown;
 * - the AI, just after posting when it is configured, which can hide the post later.
 * A hidden post is never destroyed: counsellors can read it and restore it, and its author is told why.
 */

export const HIDE_REASONS = [
  'encourages_self_harm',
  'harassment',
  'hate',
  'unsafe_advice',
  'sexual',
  'personal_info',
  'spam'
] as const;
export type HideReason = (typeof HIDE_REASONS)[number];

const RULES: Array<[HideReason, RegExp]> = [
  // Telling someone to hurt or kill themselves.
  [
    'encourages_self_harm',
    /\b(kill|hurt|cut) (your ?self|urself)\b|\bkys\b|\bgo (and )?die\b|\b(you|u) (should|deserve to|better) (die|be dead|end it|disappear)\b|\bjust end it\b|\bnobody (would|will) miss (you|u)\b|\bjya wiyahura\b|\bwiyahure\b|\bniwiyahure\b|\bupfe\b|\bpfa(\s|$)/i
  ],
  // Insults aimed at a person.
  [
    'harassment',
    /\b(you|u)( are|'re| r)( such)? (an? )?(stupid|idiot|loser|worthless|pathetic|dumb|fool|useless)\b|\bnobody (cares|likes) (about )?(you|u)\b|\buri (igicucu|injiji|imbwa|ikigoryi|umusazi)\b|\bwa (gicucu|njiji|mbwa) we\b/i
  ],
  // Divisive or dehumanising words, including terms used in genocide propaganda.
  ['hate', /\binyenzi\b|\binterahamwe\b|\bcockroach(es)?\b.*\b(tutsi|hutu)\b|\b(tutsi|hutu)s? (are|should)\b/i],
  // Advice that can hurt: stopping treatment, avoiding help, ways to self-harm.
  [
    'unsafe_advice',
    /\b(stop|quit) (taking )?(your )?(meds|medication|medicine|pills|treatment)\b|\b(therapy|counsell?ing|counsell?ors?) (is|are) (useless|a waste|a scam)\b|\bdon'?t (see|talk to|go to) (a )?(counsell?or|doctor|therapist)\b|\b(best|easiest|painless) way to (die|kill)\b|\bhow (many|much) (pills|tablets) to\b|\breka (gufata )?imiti\b/i
  ],
  ['sexual', /\bsend (me )?(nudes?|pics|photos)\b|\bnude (pics|photos)\b|\bsex (with|chat)\b/i],
  // Contact details invite contact outside the moderated space, and undo anonymity.
  ['personal_info', /[^\s@]+@[^\s@]+\.[a-z]{2,}|\b(whatsapp|telegram|snapchat|instagram|dm) me\b|\bmy (number|insta|snap) is\b/i],
  ['spam', /(https?:\/\/|www\.)\S+|\b(earn|make) \$?\d+|\b(bitcoin|crypto|forex|betting|investment) (opportunity|tips|group)\b|\bclick (here|the link)\b/i]
];

/** The word rules: the first reason found, or null when nothing matched. */
export function screenPostText(text: string): HideReason | null {
  const clean = text.replace(/[’‘`]/g, "'").replace(/\s+/g, ' ');
  for (const [reason, pattern] of RULES) {
    if (pattern.test(clean)) return reason;
    // A phone number: nine digits or more in one run (years and ages stay allowed).
    if (reason === 'personal_info' && (clean.match(/\+?\d[\d\s().-]{6,}\d/g) ?? []).some((run) => run.replace(/\D/g, '').length >= 9)) {
      return reason;
    }
  }
  return null;
}

const AI_SYSTEM = [
  'You keep an anonymous peer support group for young people in Rwanda safe. Posts may be in Kinyarwanda, English or a mix.',
  'Decide whether a post may stay visible to the group.',
  'Hide it only if it could harm another member or works against mental health support:',
  'encouraging self-harm or suicide in others, insults or bullying, hateful or divisive speech (including genocide ideology),',
  'dangerous advice (stopping treatment, ways to self-harm, avoiding all help), sexual content, sharing contact details, spam or scams.',
  'A person describing their OWN pain, sadness, anger, loneliness or suicidal thoughts must stay visible: counsellors handle that separately.',
  'Disagreement, swearing about a situation, and sharing difficult experiences are allowed.',
  `Answer with JSON only: {"allow": true} or {"allow": false, "reason": "<one of: ${HIDE_REASONS.join(', ')}>"}.`
].join(' ');

/** Reads the AI's answer. Anything unclear counts as "allow": a person's words are never hidden on a guess. */
export function parseAiModeration(answer: string | null | undefined): HideReason | null {
  const json = answer?.match(/\{[\s\S]*\}/)?.[0];
  if (!json) return null;
  try {
    const parsed = JSON.parse(json) as { allow?: unknown; reason?: unknown };
    if (parsed.allow !== false) return null;
    return HIDE_REASONS.includes(parsed.reason as HideReason) ? (parsed.reason as HideReason) : null;
  } catch {
    return null;
  }
}

/** The AI's view, or null when no AI is configured, it allows the post, or it does not answer. */
export async function aiModeratePost(text: string, replyingTo?: string | null): Promise<HideReason | null> {
  const message = replyingTo ? `Reply to this post: "${replyingTo.slice(0, 600)}"\n\nThe reply: "${text}"` : `Post: "${text}"`;
  const result = await generateAiText({ purpose: 'peer-moderation', system: AI_SYSTEM, messages: [{ role: 'user', text: message }] });
  return parseAiModeration(result?.text);
}
