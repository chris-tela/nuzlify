/**
 * Central React Query client configuration.
 * Extracted from main.tsx so offline behavior is unit-testable.
 */
import { QueryClient } from '@tanstack/react-query';
import { retryDelay, retryOn429 } from './services/rateLimit';

/**
 * Game reference data (rosters, versions, species info, encounter tables, gym
 * line-ups, move details) only changes when we ship a data fix, so refetching
 * it every 5 minutes just re-downloaded the same payloads. A day keeps data
 * fixes reaching users without a cache-version bump. Per-run data (a game
 * file's pokemon, progress, synergy) keeps the 5-minute default.
 */
export const REFERENCE_STALE_TIME = 1000 * 60 * 60 * 24; // 24 hours

const REFERENCE_QUERY_PREFIXES: ReadonlyArray<readonly unknown[]> = [
  ['trainers'],
  ['versions'],
  ['generations'],
  ['pokemon', 'info'],
  ['routes', 'encounters'],
  ['gyms', 'version'],
  ['moves', 'detail'],
];

export function createAppQueryClient(): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5, // 5 minutes
        // Never garbage-collect in-memory — persistence (maxAge 30d in main.tsx)
        // governs expiry. WARNING: do NOT use a large finite value here: anything
        // over ~24.8 days (2^31-1 ms) overflows setTimeout and fires IMMEDIATELY,
        // so every query was GC'd the instant it lost its last observer — page
        // navigation wiped the cache and setQueryData-created entries (offline
        // optimistic patches) vanished on creation. Infinity skips GC entirely
        // (query-core's isValidTimeout special-cases it).
        gcTime: Infinity,
        refetchOnWindowFocus: false,
        // One retry for most errors; a 429 waits out a short Retry-After (or
        // backs off) up to three times, and the daily game cap isn't retried.
        retry: retryOn429(1),
        retryDelay,
        // Default 'online' pauses queries offline, which blanks any view whose
        // data wasn't already cached. 'offlineFirst' always attempts the first
        // fetch (the Axios timeout keeps a dead network from hanging it) and
        // only pauses retries, so persisted/cached data renders instead.
        networkMode: 'offlineFirst',
      },
      mutations: {
        // Default 'online' PAUSES mutationFn while navigator.onLine is false —
        // runOfflineCapable (which enqueues to the outbox) lives inside
        // mutationFn, so it would never run and mutateAsync would never
        // resolve (the stuck catch modal). 'always' hands control to our
        // offline wrapper unconditionally.
        networkMode: 'always',
      },
    },
  });
  for (const prefix of REFERENCE_QUERY_PREFIXES) {
    client.setQueryDefaults(prefix, { staleTime: REFERENCE_STALE_TIME });
  }
  return client;
}
