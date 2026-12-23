import Anthropic from '@anthropic-ai/sdk';

// In production an API key is required. In development the SDK can also use the profile
// saved by `ant auth login`, so a client is created without a key.
export function createAnthropicClient(
  apiKey: string | undefined,
  nodeEnv: string
): Anthropic | null {
  if (!apiKey && nodeEnv === 'production') return null;
  return new Anthropic({ ...(apiKey ? { apiKey } : {}), maxRetries: 1 });
}
