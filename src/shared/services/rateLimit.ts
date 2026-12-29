/**
 * How queries react to HTTP 429 from the game-data endpoints.
 *
 * The API can answer 429 for two reasons (see src/backend/api/rate_limits.py
 * and daily_game_cap.py):
 *  - the per-minute limit: short, so wait (Retry-After when the API sends one,
 *    otherwise a growing backoff) and try again;
 *  - the daily cap on different games: Retry-After runs to 00:00 UTC, so stop
 *    retrying and tell the player plainly instead of showing a generic error.
 */
import type { AxiosError } from 'axios';

/** A Retry-After up to this long is waited out; anything longer is the daily cap. */
export const SHORT_RETRY_AFTER_MS = 30_000;
const MAX_429_RETRIES = 3;
const MAX_BACKOFF_MS = 30_000;

export const DAILY_LIMIT_MESSAGE =
  "You've opened a lot of different games today, so new ones are paused until tomorrow (00:00 UTC). " +
  "Games you've already opened today still load.";

const statusOf = (error: unknown): number | undefined => (error as AxiosError | null)?.response?.status;

/** The Retry-After of a 429 response in milliseconds, or null when absent or unreadable. */
export function retryAfterMs(error: unknown): number | null {
  if (statusOf(error) !== 429) return null;
  const headers = (error as AxiosError).response?.headers as
    | (Record<string, unknown> & { get?: (name: string) => unknown })
    | undefined;
  const raw = typeof headers?.get === 'function' ? headers.get('retry-after') : headers?.['retry-after'];
  if (raw === undefined || raw === null || raw === '') return null;
  const value = String(raw).trim();
  if (/^\d+$/.test(value)) return Number(value) * 1000;
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(0, date - Date.now());
}

/** True for the daily cap on different games: a 429 whose Retry-After is too long to wait out. */
export function isDailyLimitError(error: unknown): boolean {
  const wait = retryAfterMs(error);
  return wait !== null && wait > SHORT_RETRY_AFTER_MS;
}

/**
 * A React Query `retry` function: never retries the daily cap, retries other
 * 429s up to three times, and any other error (404s included) `otherRetries` times.
 */
export function retryOn429(otherRetries: number) {
  return (failureCount: number, error: unknown): boolean => {
    if (statusOf(error) === 429) return !isDailyLimitError(error) && failureCount < MAX_429_RETRIES;
    return failureCount < otherRetries;
  };
}

/** A React Query `retryDelay`: honours a short Retry-After, else doubles from 1s up to 30s. */
export function retryDelay(failureCount: number, error: unknown): number {
  const wait = retryAfterMs(error);
  if (wait !== null && wait <= SHORT_RETRY_AFTER_MS) return Math.max(wait, 1000);
  return Math.min(1000 * 2 ** failureCount, MAX_BACKOFF_MS);
}

/** The message to show for a failed game-data query. */
export function dataErrorMessage(error: unknown, fallback: string): string {
  return isDailyLimitError(error) ? DAILY_LIMIT_MESSAGE : fallback;
}
