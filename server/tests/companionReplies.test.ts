import { describe, expect, it } from 'vitest';
import { buildLocalReply } from '../src/services/companionService.js';
import { assessRisk } from '../src/services/riskService.js';

const reply = (text: string, language: 'en' | 'rw' = 'en', history: Array<{ role: 'user' | 'assistant'; text: string }> = []) =>
  buildLocalReply({ text, language, assessment: assessRisk(text), history });

describe('local companion replies', () => {
  it('answers a greeting warmly, without thanking or asking two questions', () => {
    const result = reply('hi');
    expect(result.text).toMatch(/^Hello, I am glad you are here\./);
    expect(result.text).not.toMatch(/thank/i);
    expect(result.suggestions).toContain('I just want to talk');
  });

  it('treats a short "ok" as an acknowledgement, not as something heavy to thank for', () => {
    for (const text of ['ok', 'oky', 'Okay.', 'sawa']) {
      const result = reply(text, text === 'sawa' ? 'rw' : 'en');
      expect(result.text).not.toMatch(/trusting|thank|urakoze/i);
    }
    expect(reply('ok').text).toMatch(/^Okay\. Take your time/);
  });

  it('thanks the person only when something heavy was shared', () => {
    expect(reply('I feel so sad and alone today').text).toMatch(/^(Thank you|I am glad|I hear you)/);
  });

  it('does not repeat the opener or closing question of the previous reply', () => {
    const first = reply('I feel very sad about my exams');
    for (let attempt = 0; attempt < 20; attempt++) {
      const second = reply('I am still sad', 'en', [
        { role: 'user', text: 'I feel very sad about my exams' },
        { role: 'assistant', text: first.text }
      ]);
      const firstOpener = first.text.split('.')[0];
      expect(second.text.startsWith(firstOpener)).toBe(false);
      const firstQuestion = first.text.slice(first.text.lastIndexOf('. ') + 2);
      expect(second.text.endsWith(firstQuestion)).toBe(false);
    }
  });

  it('keeps crisis replies pointing to emergency help', () => {
    const result = reply('I want to kill myself tonight');
    expect(result.text).toMatch(/112/);
    expect(result.safetyNotice).toBeTruthy();
  });
});
