import axios from 'axios';

/**
 * The API runs on a free host that sleeps when nobody has used it for a while; the first
 * request then waits for it to start (often 30-60 seconds). Instead of failing after the
 * normal timeout, requests wait here until the API answers its health check, and the app
 * shows a "starting up" message while that takes long.
 */

declare module 'axios' {
  interface AxiosRequestConfig {
    /** Do not wait for a sleeping API (e.g. crisis contacts, which have a built-in copy). */
    skipWake?: boolean;
    /** Internal: this request was already sent again once after the API woke up. */
    wakeRetried?: boolean;
  }
}

export const WAKE_LIMIT_MS = 100_000;
export const SLOW_AFTER_MS = 3_000;
const RETRY_EVERY_MS = 2_500;
const SLEEPY_STATUSES = new Set([502, 503, 504]);

/**
 * True for the answers a sleeping or starting host gives: no response at all, or 502/503/504
 * from the host or proxy. Nzigira's own 503s (e.g. "no counsellor available") carry a JSON
 * message and are real answers, not sleep.
 */
export function looksAsleep(error: unknown): boolean {
  if (!axios.isAxiosError(error)) return false;
  if (!error.response) return error.code !== 'ERR_CANCELED';
  const data = error.response.data as { message?: unknown } | undefined;
  const fromApi = typeof data === 'object' && data !== null && typeof data.message === 'string';
  return SLEEPY_STATUSES.has(error.response.status) && !fromApi;
}

/**
 * Whether a failed request can safely be sent again after the API wakes. A request that got
 * no answer because it timed out may have reached the API, so only reads are repeated then.
 */
export function canRetryAfterWake(error: unknown): boolean {
  if (!axios.isAxiosError(error) || !looksAsleep(error)) return false;
  const method = (error.config?.method ?? 'get').toLowerCase();
  const timedOut = error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT';
  return method === 'get' || !timedOut;
}

interface WakerOptions {
  probe: () => Promise<unknown>;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
  online?: () => boolean;
}

export function createWaker({
  probe,
  sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  now = () => Date.now(),
  online = () => (typeof navigator === 'undefined' ? true : navigator.onLine)
}: WakerOptions) {
  let awake = false;
  let waking: Promise<void> | null = null;
  let slow = false;
  const listeners = new Set<() => void>();
  const setSlow = (value: boolean) => {
    if (slow === value) return;
    slow = value;
    listeners.forEach((listener) => listener());
  };

  /** Resolves once the API answers (or answers anything that is not "asleep"); rejects after the limit. */
  const ensureAwake = (): Promise<void> => {
    // Offline: the request fails at once and the offline banner explains; nothing to wait for.
    if (awake || !online()) return Promise.resolve();
    if (waking) return waking;
    waking = (async () => {
      const started = now();
      const slowTimer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
      try {
        for (;;) {
          try {
            await probe();
            awake = true;
            return;
          } catch (error) {
            if (!looksAsleep(error)) {
              awake = true;
              return;
            }
            if (now() - started >= WAKE_LIMIT_MS || !online()) throw error;
            await sleep(RETRY_EVERY_MS);
          }
        }
      } finally {
        clearTimeout(slowTimer);
        setSlow(false);
        waking = null;
      }
    })();
    return waking;
  };

  return {
    ensureAwake,
    /** The API seems to have gone back to sleep: check again before the next request. */
    markAsleep: () => {
      awake = false;
    },
    isSlow: () => slow,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }
  };
}

// Its own axios instance, so the health check never waits for itself.
const probeClient = axios.create({ baseURL: '/api', timeout: 30_000 });
export const serverWaker = createWaker({ probe: () => probeClient.get('/health') });
