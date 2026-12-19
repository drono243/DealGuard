export const AUTH_INIT_TIMEOUT_MS = 5000;
export const SUPABASE_FETCH_TIMEOUT_MS = 10000;

/**
 * Validates and normalizes a same-origin Supabase proxy path prefix (e.g. "/sb").
 * Rejects protocol-relative URLs, path traversal, queries, hashes, whitespace, and schemes.
 */
export function normalizeProxyPath(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  let cleaned = raw.trim().replace(/^["']+|["']+$/g, '').trim();
  if (!cleaned) return '';
  if (!cleaned.startsWith('/')) {
    cleaned = `/${cleaned}`;
  }
  if (
    cleaned.startsWith('//') ||
    cleaned.includes('..') ||
    /[\s\\?#:@]/.test(cleaned)
  ) {
    return '';
  }
  cleaned = cleaned.replace(/\/{2,}/g, '/').replace(/\/+$/, '');
  return cleaned === '/' ? '' : cleaned;
}

export interface SessionInitResult<TSession = unknown> {
  session: TSession | null;
  timedOut: boolean;
  networkError: boolean;
}

export function isAuthNetworkError(errOrMsg: unknown): boolean {
  const msg =
    typeof errOrMsg === 'string'
      ? errOrMsg
      : errOrMsg && typeof errOrMsg === 'object' && 'message' in errOrMsg
      ? String((errOrMsg as { message?: unknown }).message || '')
      : '';
  const name =
    errOrMsg && typeof errOrMsg === 'object' && 'name' in errOrMsg
      ? String((errOrMsg as { name?: unknown }).name || '')
      : '';
  const lower = msg.trim().toLowerCase();
  return (
    name === 'AbortError' ||
    name === 'TimeoutError' ||
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('load failed') ||
    lower.includes('fetch failed') ||
    lower.includes('err_name_not_resolved') ||
    lower.includes('timed out') ||
    lower.includes('aborted') ||
    lower.includes('521') ||
    lower.includes('web server is down')
  );
}

/**
 * Races a promise against a timer without leaving unhandled rejections if the
 * underlying promise settles after the timeout expires.
 */
export async function raceWithTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number
): Promise<
  | { timedOut: true }
  | { timedOut: false; rejected: false; value: T }
  | { timedOut: false; rejected: true; error: unknown }
> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeoutPromise = new Promise<{ timedOut: true }>((resolve) => {
      timer = setTimeout(() => resolve({ timedOut: true }), timeoutMs);
    });
    const wrapped = promise.then(
      (value) => ({ timedOut: false as const, rejected: false as const, value }),
      (error) => ({ timedOut: false as const, rejected: true as const, error })
    );
    return await Promise.race([wrapped, timeoutPromise]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

/**
 * Resolves the initial Supabase session within `timeoutMs`.
 * Never invokes signOut or clears persisted session storage on timeout or network failure.
 */
export async function resolveInitialSessionWithTimeout<TSession>(
  getSessionFn: () => Promise<{ data: { session: TSession | null }; error?: unknown }>,
  timeoutMs: number = AUTH_INIT_TIMEOUT_MS
): Promise<SessionInitResult<TSession>> {
  const raced = await raceWithTimeout(
    Promise.resolve().then(() => getSessionFn()),
    timeoutMs
  );
  if (raced.timedOut) {
    return { session: null, timedOut: true, networkError: true };
  }
  if (raced.rejected) {
    return {
      session: null,
      timedOut: false,
      networkError: isAuthNetworkError(raced.error),
    };
  }
  const result = raced.value;
  const session = result?.data?.session ?? null;
  const error = result?.error;
  if (error && isAuthNetworkError(error)) {
    return { session, timedOut: false, networkError: true };
  }
  return { session, timedOut: false, networkError: false };
}

/**
 * Creates a fetch wrapper that aborts Supabase requests after `timeoutMs`.
 * Preserves any caller-supplied AbortSignal.
 */
export function createTimeoutFetch(
  timeoutMs: number = SUPABASE_FETCH_TIMEOUT_MS,
  baseFetch?: typeof fetch
): typeof fetch {
  return (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const fetchImpl = baseFetch || fetch;
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      const timeoutSignal = AbortSignal.timeout(timeoutMs);
      let signal: AbortSignal = timeoutSignal;

      if (init?.signal) {
        if (typeof AbortSignal.any === 'function') {
          signal = AbortSignal.any([init.signal, timeoutSignal]);
        } else {
          const controller = new AbortController();
          const onAbort = () => controller.abort();
          if (init.signal.aborted) {
            controller.abort();
          } else {
            init.signal.addEventListener('abort', onAbort, { once: true });
            timeoutSignal.addEventListener('abort', onAbort, { once: true });
          }
          signal = controller.signal;
        }
      }

      return fetchImpl(input, { ...init, signal });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onCallerAbort = () => controller.abort();
    if (init?.signal) {
      if (init.signal.aborted) {
        clearTimeout(timer);
        controller.abort();
      } else {
        init.signal.addEventListener('abort', onCallerAbort, { once: true });
      }
    }

    return fetchImpl(input, { ...init, signal: controller.signal }).finally(() => {
      clearTimeout(timer);
      init?.signal?.removeEventListener('abort', onCallerAbort);
    });
  };
}
