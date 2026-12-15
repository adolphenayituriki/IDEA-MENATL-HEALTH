import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from '../src/config/env.js';
import { generateAiText, toGeminiContents } from '../src/services/aiService.js';
import { generateCompanionReply } from '../src/services/companionService.js';
import { generateCareerGuidance } from '../src/services/careerService.js';
import { assessRisk } from '../src/services/riskService.js';

const saved = { provider: env.AI_PROVIDER, key: env.GEMINI_API_KEY };

function geminiReply(text: string) {
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
}

describe('Gemini provider', () => {
  beforeEach(() => {
    env.AI_PROVIDER = 'gemini';
    env.GEMINI_API_KEY = 'test-key';
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    env.AI_PROVIDER = saved.provider;
    env.GEMINI_API_KEY = saved.key;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('maps history to alternating Gemini roles that start with the user', () => {
    const contents = toGeminiContents([
      { role: 'assistant', text: 'Welcome' },
      { role: 'user', text: 'hi' },
      { role: 'user', text: 'again' },
      { role: 'assistant', text: 'Hello' }
    ]);
    expect(contents).toEqual([
      { role: 'user', parts: [{ text: 'hi' }, { text: 'again' }] },
      { role: 'model', parts: [{ text: 'Hello' }] }
    ]);
  });

  it('sends the key in a header and returns the reply text', async () => {
    const fetchMock = vi.fn().mockResolvedValue(geminiReply('Take a slow breath.'));
    vi.stubGlobal('fetch', fetchMock);
    const result = await generateAiText({ purpose: 'test', system: 'Be kind', messages: [{ role: 'user', text: 'hi' }] });
    expect(result).toEqual({ text: 'Take a slow breath.', provider: 'gemini' });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).not.toContain('test-key');
    expect(init.headers['x-goog-api-key']).toBe('test-key');
  });

  it('returns null on an API error so callers fall back', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('quota', { status: 429 })));
    expect(await generateAiText({ purpose: 'test', system: 's', messages: [{ role: 'user', text: 'hi' }] })).toBeNull();
  });

  it('companion uses Gemini for everyday messages', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(geminiReply('That sounds like a long day.')));
    const text = 'I had a long day at school';
    const reply = await generateCompanionReply({ text, language: 'en', assessment: assessRisk(text) });
    expect(reply.provider).toBe('gemini');
    expect(reply.text).toBe('That sounds like a long day.');
  });

  it('companion never sends crisis messages to Gemini', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const text = 'I want to kill myself tonight';
    const reply = await generateCompanionReply({ text, language: 'en', assessment: assessRisk(text) });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(reply.provider).toBe('local');
    expect(reply.text).toContain('112');
  });

  it('companion falls back to the built-in reply when Gemini fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    const text = 'I had a long day at school';
    const reply = await generateCompanionReply({ text, language: 'en', assessment: assessRisk(text) });
    expect(reply.provider).toBe('local');
    expect(reply.text.length).toBeGreaterThan(0);
  });

  it('Future paths adds a Gemini reflection when a worry is shared', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(geminiReply('Try one short course first.')));
    const concern = 'Which course fits me best?';
    const result = await generateCareerGuidance({
      language: 'en',
      interests: ['technology'],
      educationLevel: 'secondary',
      concern,
      assessment: assessRisk(concern)
    });
    expect(result.provider).toBe('gemini');
    expect(result.reflection).toBe('Try one short course first.');
  });
});
