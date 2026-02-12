export interface Config {
  apiKey: string;
  defaultModel: string;
  timeout: number;
}

export const SONAR_MODELS = [
  'sonar-pro',
  'sonar',
] as const;

export const REASONING_MODELS = [
  'sonar-reasoning-pro',
] as const;

export const RESEARCH_MODELS = [
  'sonar-deep-research',
] as const;

export const ALL_MODELS = [
  ...SONAR_MODELS,
  ...REASONING_MODELS,
  ...RESEARCH_MODELS,
] as const;

export const CHAT_API_URL = 'https://api.perplexity.ai/chat/completions';
export const SEARCH_API_URL = 'https://api.perplexity.ai/search';

export function loadConfig(): Config {
  const apiKey = process.env.PERPLEXITY_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Perplexity API key not configured. Please set the PERPLEXITY_API_KEY environment variable.'
    );
  }

  const defaultModel = process.env.PERPLEXITY_DEFAULT_MODEL || 'sonar-pro';

  const timeoutStr = process.env.PERPLEXITY_TIMEOUT;
  const timeout = timeoutStr ? parseInt(timeoutStr, 10) : 60000;

  if (timeout <= 0) {
    throw new Error('PERPLEXITY_TIMEOUT must be a positive number');
  }

  return {
    apiKey,
    defaultModel,
    timeout
  };
}
