import { afterEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { createAppQueryClient } from '../appQueryClient';
import {
  DAILY_LIMIT_MESSAGE,
  dataErrorMessage,
  isDailyLimitError,
  retryAfterMs,
  retryDelay,
  retryOn429,
} from './rateLimit';

function httpError(status: number, headers: Record<string, string> = {}): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError(`status ${status}`, 'ERR_BAD_REQUEST', config, null, {
    status,
    statusText: '',
    headers: new AxiosHeaders(headers),
    config,
    data: { detail: 'x' },
  });
}

const perMinute = (seconds?: number) => httpError(429, seconds === undefined ? {} : { 'Retry-After': String(seconds) });
const dailyCap = () => httpError(429, { 'Retry-After': '41000' });

describe('retryAfterMs', () => {
  it('reads seconds and HTTP dates from a 429', () => {
    expect(retryAfterMs(perMinute(5))).toBe(5000);
    expect(retryAfterMs(perMinute())).toBeNull();
    const inTenSeconds = new Date(Date.now() + 10_000).toUTCString();
    const fromDate = retryAfterMs(httpError(429, { 'Retry-After': inTenSeconds }));
    expect(fromDate).toBeGreaterThan(8000);
    expect(fromDate).toBeLessThanOrEqual(10_000);
  });

  it('ignores Retry-After on other statuses', () => {
    expect(retryAfterMs(httpError(503, { 'Retry-After': '5' }))).toBeNull();
    expect(retryAfterMs(new Error('network'))).toBeNull();
  });
});

describe('retryOn429', () => {
  const retry = retryOn429(1);

  it('retries a short 429 up to three times', () => {
    expect([0, 1, 2, 3].map((n) => retry(n, perMinute(2)))).toEqual([true, true, true, false]);
    expect(retry(0, perMinute())).toBe(true);
  });

  it('never retries the daily cap', () => {
    expect(retry(0, dailyCap())).toBe(false);
    expect(isDailyLimitError(dailyCap())).toBe(true);
    expect(isDailyLimitError(perMinute(30))).toBe(false);
  });

  it('keeps the usual retries for everything else, 404s included', () => {
    expect(retry(0, httpError(500))).toBe(true);
    expect(retry(1, httpError(500))).toBe(false);
    expect(retryOn429(0)(0, httpError(404))).toBe(false);
    expect(retryOn429(0)(0, httpError(500))).toBe(false);
  });
});

describe('retryDelay', () => {
  it('waits out a short Retry-After', () => {
    expect(retryDelay(0, perMinute(7))).toBe(7000);
    expect(retryDelay(0, perMinute(0))).toBe(1000);
  });

  it('backs off exponentially without one', () => {
    expect([0, 1, 2, 5, 10].map((n) => retryDelay(n, perMinute()))).toEqual([1000, 2000, 4000, 30_000, 30_000]);
    expect(retryDelay(1, httpError(500))).toBe(2000);
  });
});

describe('dataErrorMessage', () => {
  it('explains the daily cap calmly and leaves other errors alone', () => {
    expect(dataErrorMessage(dailyCap(), 'fallback')).toBe(DAILY_LIMIT_MESSAGE);
    expect(DAILY_LIMIT_MESSAGE).toMatch(/already opened today still load/);
    expect(dataErrorMessage(perMinute(5), 'fallback')).toBe('fallback');
    expect(dataErrorMessage(httpError(500), 'fallback')).toBe('fallback');
  });
});

describe('the app query client and 429s', () => {
  afterEach(() => vi.useRealTimers());

  it('retries a per-minute 429 after its Retry-After and then succeeds', async () => {
    vi.useFakeTimers();
    const client = createAppQueryClient();
    const queryFn = vi.fn().mockRejectedValueOnce(perMinute(3)).mockResolvedValue(['trainers']);

    const result = client.fetchQuery({ queryKey: ['trainers', 'platinum'], queryFn });
    await vi.advanceTimersByTimeAsync(2900);
    expect(queryFn).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(200);
    expect(queryFn).toHaveBeenCalledTimes(2);
    await expect(result).resolves.toEqual(['trainers']);
  });

  it('gives up straight away on the daily cap', async () => {
    const client = createAppQueryClient();
    const queryFn = vi.fn().mockRejectedValue(dailyCap());

    await expect(client.fetchQuery({ queryKey: ['trainers', 'emerald'], queryFn })).rejects.toBeInstanceOf(AxiosError);
    expect(queryFn).toHaveBeenCalledTimes(1);
  });
});
