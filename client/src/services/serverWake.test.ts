import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canRetryAfterWake, createWaker, looksAsleep, SLOW_AFTER_MS, WAKE_LIMIT_MS } from './serverWake';

function httpError(status: number | null, options: { method?: string; code?: string; data?: unknown } = {}) {
  const config = { method: options.method ?? 'get', headers: new AxiosHeaders() };
  const response = status
    ? ({ status, data: options.data ?? '<html>Service starting</html>', statusText: '', headers: {}, config } as AxiosResponse)
    : undefined;
  return new AxiosError('failed', options.code ?? (status ? 'ERR_BAD_RESPONSE' : 'ERR_NETWORK'), config, null, response);
}

describe('looksAsleep', () => {
  it('treats no answer and host 502/503/504 pages as a sleeping API', () => {
    expect(looksAsleep(httpError(null))).toBe(true);
    expect(looksAsleep(httpError(502))).toBe(true);
    expect(looksAsleep(httpError(504))).toBe(true);
  });

  it('treats real API answers as awake, including its own 503 with a message', () => {
    expect(looksAsleep(httpError(503, { data: { message: 'No counsellor is available right now.' } }))).toBe(false);
    expect(looksAsleep(httpError(401))).toBe(false);
    expect(looksAsleep(httpError(500))).toBe(false);
    expect(looksAsleep(new Error('other'))).toBe(false);
  });

  it('only repeats a timed-out request when it was a read', () => {
    expect(canRetryAfterWake(httpError(null, { method: 'get', code: 'ECONNABORTED' }))).toBe(true);
    expect(canRetryAfterWake(httpError(null, { method: 'post', code: 'ECONNABORTED' }))).toBe(false);
    expect(canRetryAfterWake(httpError(502, { method: 'post' }))).toBe(true);
  });
});

describe('createWaker', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('retries the health check until the API answers, and says so when it takes long', async () => {
    let calls = 0;
    const probe = vi.fn(async () => {
      calls += 1;
      if (calls < 4) throw httpError(502);
    });
    const waker = createWaker({ probe, online: () => true });
    const changes: boolean[] = [];
    waker.subscribe(() => changes.push(waker.isSlow()));

    const first = waker.ensureAwake();
    const second = waker.ensureAwake();
    await vi.advanceTimersByTimeAsync(SLOW_AFTER_MS + 10_000);
    await Promise.all([first, second]);

    expect(probe).toHaveBeenCalledTimes(4);
    expect(changes).toEqual([true, false]);
    await waker.ensureAwake();
    expect(probe).toHaveBeenCalledTimes(4);

    waker.markAsleep();
    await waker.ensureAwake();
    expect(probe).toHaveBeenCalledTimes(5);
  });

  it('gives up after the limit', async () => {
    const waker = createWaker({ probe: async () => Promise.reject(httpError(503)), online: () => true });
    const result = waker.ensureAwake().catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(WAKE_LIMIT_MS + 5_000);
    expect(looksAsleep(await result)).toBe(true);
    expect(waker.isSlow()).toBe(false);
  });

  it('does not wait at all while offline', async () => {
    const probe = vi.fn();
    await createWaker({ probe, online: () => false }).ensureAwake();
    expect(probe).not.toHaveBeenCalled();
  });
});
