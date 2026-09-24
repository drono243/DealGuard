import { GoogleGenAI } from '@google/genai';

/**
 * Dynamically resolves the Gemini API key from environment variables.
 * Checks GEMINI_API_KEY first, followed by API_KEY.
 */
export function getGeminiApiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
}

/**
 * Checks whether a valid (non-placeholder) Gemini API key is configured.
 */
export function isGeminiConfigured(): boolean {
  const key = getGeminiApiKey();
  return Boolean(key && key.length > 10 && !key.includes('MY_GEMINI_API_KEY'));
}

/**
 * Instantiates a fresh GoogleGenAI instance with the resolved API key.
 * Throws an actionable configuration error if the key is missing.
 */
export function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey || apiKey.includes('MY_GEMINI_API_KEY')) {
    const error: any = new Error(
      'Gemini API key is not configured on the server. Please set GEMINI_API_KEY in the server environment.'
    );
    error.code = 'CONFIG_MISSING';
    error.status = 500;
    throw error;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Dynamic proxy export of GoogleGenAI client.
 * Ensures the API key is always evaluated at runtime and never cached stale.
 */
export const ai = new Proxy({} as GoogleGenAI, {
  get(_target, prop) {
    const client = getGeminiClient();
    const val = (client as any)[prop];
    return typeof val === 'function' ? val.bind(client) : val;
  },
});

