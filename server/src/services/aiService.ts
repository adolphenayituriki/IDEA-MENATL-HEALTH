import { env } from '../config/env.js';

/**
 * One place that talks to the external AI (Gemini or OpenAI), used by the companion and Future paths.
 * Every caller treats a null result as "use the built-in replies", so a missing key, a timeout,
 * a refused answer or a network error never breaks the app.
 */

export type AiProvider = 'openai' | 'gemini';

export interface AiTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface AiRequest {
  /** Short label used only in server logs, e.g. "companion". */
  purpose: string;
  system: string;
  messages: AiTurn[];
}

export interface AiResult {
  text: string;
  provider: AiProvider;
}

const TIMEOUT_MS = 20_000;
// Generous on purpose: newer models may spend part of the budget "thinking". Length is kept
// short through the instructions instead.
const MAX_OUTPUT_TOKENS = 2048;

export function activeAiProvider(): AiProvider | null {
  if (env.AI_PROVIDER === 'gemini' && env.GEMINI_API_KEY) return 'gemini';
  if (env.AI_PROVIDER === 'openai' && env.OPENAI_API_KEY) return 'openai';
  return null;
}

/** Gemini wants the conversation to start with the user and to alternate roles. */
export function toGeminiContents(messages: AiTurn[]) {
  const turns = [...messages];
  while (turns.length && turns[0].role === 'assistant') turns.shift();
  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  for (const turn of turns) {
    const role = turn.role === 'assistant' ? 'model' : 'user';
    const last = contents[contents.length - 1];
    if (last && last.role === role) last.parts.push({ text: turn.text });
    else contents.push({ role, parts: [{ text: turn.text }] });
  }
  return contents;
}

interface GeminiResponse {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string; thought?: boolean }> }; finishReason?: string }>;
  promptFeedback?: { blockReason?: string };
}

async function geminiText(request: AiRequest): Promise<string | null> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent`;
  const response = await fetch(url, {
    method: 'POST',
    // The key goes in a header, never in the URL, so it cannot end up in logs.
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY as string },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: request.system }] },
      contents: toGeminiContents(request.messages),
      generationConfig: { maxOutputTokens: MAX_OUTPUT_TOKENS }
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`Gemini HTTP ${response.status}: ${detail}`);
  }
  const data = (await response.json()) as GeminiResponse;
  if (data.promptFeedback?.blockReason) throw new Error(`Gemini blocked the request: ${data.promptFeedback.blockReason}`);
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((part) => !part.thought)
    .map((part) => part.text ?? '')
    .join('')
    .trim();
  return text || null;
}

interface OpenAiResponse {
  choices?: Array<{ message?: { content?: string | null } }>;
}

// Plain HTTPS like Gemini above: no SDK, so no extra dependencies to keep patched.
async function openAiText(request: AiRequest): Promise<string | null> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.OPENAI_API_KEY as string}` },
    body: JSON.stringify({
      model: env.OPENAI_MODEL,
      temperature: 0.4,
      max_tokens: 400,
      messages: [
        { role: 'system', content: request.system },
        ...request.messages.map((message) => ({ role: message.role, content: message.text }))
      ]
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 300);
    throw new Error(`OpenAI HTTP ${response.status}: ${detail}`);
  }
  const data = (await response.json()) as OpenAiResponse;
  return data.choices?.[0]?.message?.content?.trim() || null;
}

export async function generateAiText(request: AiRequest): Promise<AiResult | null> {
  const provider = activeAiProvider();
  if (!provider) return null;
  try {
    const text = provider === 'gemini' ? await geminiText(request) : await openAiText(request);
    return text ? { text, provider } : null;
  } catch (error) {
    console.error(`AI ${request.purpose} fallback to built-in replies (${provider}):`, error instanceof Error ? error.message : error);
    return null;
  }
}
