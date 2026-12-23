import { describe, expect, it } from 'vitest';
import {
  counsellorsForTopics,
  parseAiTopics,
  rankCounsellors,
  topicsFromLooseText,
  topicsFromText,
  type MatchCandidate
} from '../src/services/counsellorMatch.js';

describe('topicsFromText', () => {
  it('finds topics in English', () => {
    expect(topicsFromText('My exams are coming and the pressure is too much')).toEqual(['stress', 'school']);
    expect(topicsFromText('I broke up with my girlfriend and I feel so lonely')).toEqual(['depression', 'relationships']);
  });

  it('finds topics in Kinyarwanda', () => {
    expect(topicsFromText('Mfite agahinda kuva papa yapfuye')).toEqual(['depression', 'grief', 'family']);
    expect(topicsFromText('Ndahangayitse cyane kubera ibizamini')).toEqual(['anxiety', 'school']);
    expect(topicsFromText('Ihungabana rirangora muri iki gihe cyo kwibuka')).toEqual(['trauma']);
  });

  it('matches at the start of a word only', () => {
    expect(topicsFromText('I feel crusade-like energy')).toEqual([]);
    expect(topicsFromText('')).toEqual([]);
  });

  it('reads counsellors’ own topic lists', () => {
    expect(topicsFromText('Stress · Grief · Relationships · Young adults')).toEqual(['stress', 'grief', 'relationships']);
  });
});

describe('parseAiTopics', () => {
  it('keeps known topics only, at most three', () => {
    expect(parseAiTopics('{"topics":["grief","family","magic"]}')).toEqual(['grief', 'family']);
    expect(parseAiTopics('Sure! ```json\n{"topics":["stress","school","work","sleep"]}\n```')).toEqual(['stress', 'school', 'work']);
  });

  it('returns nothing for answers it cannot read', () => {
    expect(parseAiTopics(null)).toEqual([]);
    expect(parseAiTopics('I think it is about stress')).toEqual([]);
    expect(parseAiTopics('{"topics": "stress"}')).toEqual([]);
    expect(parseAiTopics('{broken')).toEqual([]);
  });
});

describe('rankCounsellors', () => {
  const aline: MatchCandidate = { id: 'aline', languages: ['rw'], specialties: ['Grief', 'Family'], openRequests: 2 };
  const ben: MatchCandidate = { id: 'ben', languages: ['en'], specialties: ['Stress', 'Exams'], openRequests: 0 };
  const chloe: MatchCandidate = { id: 'chloe', languages: ['en', 'rw'], specialties: ['Young adults'], openRequests: 0 };

  it('puts shared topics first and says why', () => {
    const [first] = rankCounsellors(['grief'], 'en', [ben, aline, chloe]);
    expect(first).toEqual({ counselorId: 'aline', topics: ['grief'], speaksLanguage: false });
  });

  it('prefers the person’s language when topics are equal', () => {
    expect(rankCounsellors([], 'rw', [ben, chloe]).map((item) => item.counselorId)).toEqual(['chloe', 'ben']);
  });

  it('prefers the less busy counsellor when everything else is equal', () => {
    const busy = { ...chloe, id: 'busy', openRequests: 8 };
    expect(rankCounsellors([], 'en', [busy, chloe]).map((item) => item.counselorId)).toEqual(['chloe', 'busy']);
  });

  it('returns at most the limit', () => {
    expect(rankCounsellors(['stress'], 'en', [aline, ben, chloe], 2)).toHaveLength(2);
    expect(rankCounsellors(['stress'], 'en', [])).toEqual([]);
  });
});

describe('topicsFromLooseText (counsellor search)', () => {
  it('understands single search words in both languages', () => {
    expect(topicsFromLooseText('guhangayika')).toEqual(['anxiety']);
    expect(topicsFromLooseText('ihohoterwa')).toEqual(['abuse']);
    expect(topicsFromLooseText('trauma')).toEqual(['trauma']);
  });

  it('forgives small typing mistakes', () => {
    expect(topicsFromLooseText('guhangayka')).toEqual(['anxiety']);
    expect(topicsFromLooseText('depresion')).toEqual(['depression']);
    expect(topicsFromLooseText('ihohotera')).toEqual(['abuse']);
  });

  it('does not invent topics from short or unrelated words', () => {
    expect(topicsFromLooseText('ok')).toEqual([]);
    expect(topicsFromLooseText('hello there')).toEqual([]);
  });
});

describe('counsellorsForTopics', () => {
  const candidates: MatchCandidate[] = [
    { id: 'a', languages: ['en'], specialties: ['anxiety', 'depression'], openRequests: 0 },
    { id: 'b', languages: ['rw'], specialties: ['Grief'], openRequests: 0 },
    { id: 'c', languages: ['rw', 'en'], specialties: ['Anxiety and panic'], openRequests: 0 }
  ];

  it('returns only counsellors who cover a topic, those speaking the language first', () => {
    expect(counsellorsForTopics(['anxiety'], 'rw', candidates).map((match) => match.counselorId)).toEqual(['c', 'a']);
  });

  it('returns nothing without topics', () => {
    expect(counsellorsForTopics([], 'en', candidates)).toEqual([]);
  });
});