import { GoogleGenAI } from '@google/genai';

/**
 * Strips accidental wrapping quotes, `GEMINI_API_KEY=` prefixes, and whitespace/newlines
 * from server-side environment variable values.
 */
export function sanitizeGeminiApiKey(raw?: string): string {
  if (!raw) return '';
  let cleaned = raw.trim();
  cleaned = cleaned.replace(
    /^(?:GEMINI_API_KEY|GOOGLE_API_KEY|GOOGLE_GENERATIVE_AI_API_KEY|API_KEY)\s*=\s*/i,
    ''
  ).trim();
  cleaned = cleaned.replace(/^["']+|["']+$/g, '').trim();
  cleaned = cleaned.replace(/[\r\n]+/g, '');
  return cleaned;
}

/**
 * Dynamically resolves the Gemini API key from server environment variables.
 * Checks GEMINI_API_KEY first, followed by GOOGLE_API_KEY, GOOGLE_GENERATIVE_AI_API_KEY, and API_KEY.
 */
export function getGeminiApiKey(): string {
  return sanitizeGeminiApiKey(
    process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      process.env.API_KEY ||
      ''
  );
}

/**
 * Checks whether a valid (non-placeholder) Gemini API key is configured.
 */
export function isGeminiConfigured(): boolean {
  const key = getGeminiApiKey();
  return Boolean(
    key &&
      key.length > 10 &&
      !key.includes('MY_GEMINI_API_KEY') &&
      !key.includes('your-gemini-api-key') &&
      !key.includes('your_api_key')
  );
}

export function redactGeminiSecrets(message: string): string {
  return String(message || '')
    .replace(/AIza[a-zA-Z0-9_-]{10,}|AQ\.[a-zA-Z0-9_.-]{10,}/g, '[REDACTED_KEY]')
    .replace(/[a-zA-Z0-9_-]{35,}/g, '[REDACTED_TOKEN]');
}

export interface ClassifiedGeminiError {
  isTerminalAuthOrConfigError: boolean;
  isRateLimited: boolean;
  isModelNotFound: boolean;
  status: number;
  code: string;
  userMessage: string;
  retryable: boolean;
}

export function classifyGeminiApiError(err: any): ClassifiedGeminiError {
  const numericStatus = Number(err?.status) || 0;
  const rawMessage = redactGeminiSecrets(err?.message || String(err || ''));
  const lower = rawMessage.toLowerCase();

  if (
    numericStatus === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      isTerminalAuthOrConfigError: false,
      isRateLimited: true,
      isModelNotFound: false,
      status: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      userMessage: 'AI service rate limit or quota reached. Please wait a moment and try again.',
      retryable: true,
    };
  }

  if (
    numericStatus === 404 ||
    lower.includes('not_found') ||
    lower.includes('is not found for api version')
  ) {
    return {
      isTerminalAuthOrConfigError: false,
      isRateLimited: false,
      isModelNotFound: true,
      status: 404,
      code: 'MODEL_NOT_FOUND',
      userMessage: 'Requested AI model was not found.',
      retryable: true,
    };
  }

  if (
    lower.includes('referer') ||
    lower.includes('referrer') ||
    lower.includes('requests from referer')
  ) {
    return {
      isTerminalAuthOrConfigError: true,
      isRateLimited: false,
      isModelNotFound: false,
      status: 500,
      code: 'CONFIG_ERROR',
      userMessage:
        'The server GEMINI_API_KEY has HTTP referrer restrictions enabled, which blocks server-side calls. Remove HTTP referrer restrictions on the key and redeploy.',
      retryable: false,
    };
  }

  if (
    numericStatus === 401 ||
    numericStatus === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('invalid api key') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthenticated') ||
    lower.includes('unregistered caller') ||
    lower.includes('api key expired')
  ) {
    return {
      isTerminalAuthOrConfigError: true,
      isRateLimited: false,
      isModelNotFound: false,
      status: 500,
      code: 'CONFIG_ERROR',
      userMessage:
        'The server GEMINI_API_KEY is invalid, expired, or unauthorized for the Gemini API. Please verify GEMINI_API_KEY in your server environment settings and redeploy.',
      retryable: false,
    };
  }

  return {
    isTerminalAuthOrConfigError: false,
    isRateLimited: false,
    isModelNotFound: false,
    status: numericStatus >= 400 && numericStatus < 600 ? numericStatus : 503,
    code: 'PROVIDER_BUSY',
    userMessage: 'AI service is temporarily busy. Please retry in a few moments.',
    retryable: true,
  };
}

/**
 * Instantiates a fresh GoogleGenAI instance with the resolved API key.
 * Throws an actionable configuration error if the key is missing.
 */
export function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!isGeminiConfigured()) {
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
