/* The AI services a learner can use with their own API key. Mirrors
 * backend/llm/byok.PROVIDERS (the server holds the real addresses). */
import type { ApiProvider } from '../api/types';

export const API_PROVIDERS: Record<ApiProvider, { label: string; keysUrl: string; note: string; modelTip: string }> = {
  openai: {
    label: 'OpenAI',
    keysUrl: 'https://platform.openai.com/api-keys',
    note: 'Paid per use; needs credit on the account.',
    modelTip: 'A small, fast model is plenty for coaching.',
  },
  anthropic: {
    label: 'Anthropic Claude',
    keysUrl: 'https://console.anthropic.com/settings/keys',
    note: 'Paid per use; needs credit on the account.',
    modelTip: 'Haiku is fast and cheap; Sonnet explains in more depth.',
  },
  gemini: {
    label: 'Google Gemini',
    keysUrl: 'https://aistudio.google.com/apikey',
    note: 'Has a free tier with daily limits.',
    modelTip: 'A "flash" model is fast and fits coaching well.',
  },
  groq: {
    label: 'Groq',
    keysUrl: 'https://console.groq.com/keys',
    note: 'Very fast open models; has a free tier with limits.',
    modelTip: 'Pick an instruction-tuned chat model.',
  },
  openrouter: {
    label: 'OpenRouter',
    keysUrl: 'https://openrouter.ai/keys',
    note: 'One key for many models, including some free ones.',
    modelTip: 'Models ending in ":free" cost nothing but are rate-limited.',
  },
  mistral: {
    label: 'Mistral',
    keysUrl: 'https://console.mistral.ai/api-keys',
    note: 'Has a free experiment plan with limits.',
    modelTip: 'A "small" model is plenty for coaching.',
  },
  custom: {
    label: 'Other (OpenAI-compatible)',
    keysUrl: '',
    note: 'Any service that speaks the OpenAI chat API over https.',
    modelTip: '',
  },
};
