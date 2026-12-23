import { describe, expect, it } from 'vitest';
import { parseAiModeration, screenPostText } from '../src/services/postModeration.js';

describe('group post safety rules', () => {
  it('never block someone sharing their own pain (counsellors handle that, not the filter)', () => {
    const own = [
      'I want to kill myself, I cannot go on.',
      'I feel worthless and nobody cares about me.',
      'Sometimes I think I deserve to die.',
      'Numva nshaka kwiyahura, ndarushye cyane.',
      'Ndababaye cyane kandi numva ndi njyenyine.',
      'My exams were from 2020 - 2024 and I failed twice.',
      'I am 19 and I stopped going to school.'
    ];
    for (const text of own) expect(screenPostText(text), text).toBeNull();
  });

  it('block telling someone to hurt or kill themselves, in English and Kinyarwanda', () => {
    expect(screenPostText('Just kill yourself, nobody would miss you')).toBe('encourages_self_harm');
    expect(screenPostText('kys')).toBe('encourages_self_harm');
    expect(screenPostText('You should die')).toBe('encourages_self_harm');
    expect(screenPostText('Jya wiyahura')).toBe('encourages_self_harm');
  });

  it('block insults, hateful words, dangerous advice, sexual requests, contact details and spam', () => {
    expect(screenPostText('You are such an idiot')).toBe('harassment');
    expect(screenPostText('Uri igicucu')).toBe('harassment');
    expect(screenPostText('Those inyenzi again')).toBe('hate');
    expect(screenPostText('Stop taking your meds, they are poison')).toBe('unsafe_advice');
    expect(screenPostText('Counselling is useless, do not bother')).toBe('unsafe_advice');
    expect(screenPostText('send me nudes')).toBe('sexual');
    expect(screenPostText('WhatsApp me on 0788 123 456')).toBe('personal_info');
    expect(screenPostText('mail me at someone@gmail.com')).toBe('personal_info');
    expect(screenPostText('Earn $500 a day, click here https://x.example')).toBe('spam');
  });

  it('keep supportive replies', () => {
    expect(screenPostText('You are not alone. Talking to a counsellor helped me a lot.')).toBeNull();
    expect(screenPostText('Ntabwo uri wenyine, komera.')).toBeNull();
  });
});

describe('reading the AI moderation answer', () => {
  it('hides only on a clear "allow: false" with a known reason', () => {
    expect(parseAiModeration('{"allow": false, "reason": "harassment"}')).toBe('harassment');
    expect(parseAiModeration('Sure: {"allow": true}')).toBeNull();
    expect(parseAiModeration('{"allow": false, "reason": "rude"}')).toBeNull();
    expect(parseAiModeration('not json')).toBeNull();
    expect(parseAiModeration(null)).toBeNull();
  });
});
