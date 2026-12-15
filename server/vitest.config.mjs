import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Tests never call a real AI service or use the key in .env (dotenv does not override these).
    env: { AI_PROVIDER: 'local', GEMINI_API_KEY: '', OPENAI_API_KEY: '' }
  }
});
