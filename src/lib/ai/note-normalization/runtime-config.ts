export const OPENROUTER_CHAT_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';

export const NOTE_NORMALIZATION_RUNTIME_CONFIG = Object.freeze({
  provider: 'openrouter',
  endpoint: OPENROUTER_CHAT_ENDPOINT,
  modelAlias: 'google/gemma-4-31b-it:free',
  fallbackModelAlias: 'google/gemma-4-31b-it:floor',
  temperature: 0,
  maxTokens: 512,
  reasoning: Object.freeze({ enabled: false }),
  providerRouting: Object.freeze({ require_parameters: true }),
});
