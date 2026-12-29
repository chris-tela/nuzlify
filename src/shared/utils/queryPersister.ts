/**
 * Keeps the React Query cache on the device, so run data (pokemon/routes/gyms/
 * game-files) survives restarts and renders offline from a cold start. It is
 * one serialized blob in platform().queryCache; the structured offline outbox
 * lives in offline/outbox.ts.
 *
 * Writes are throttled and pruned. PersistQueryClientProvider calls
 * persistClient on every cache event (each fetch start, success and update),
 * and writing the blob structured-clones all of it on the main thread. A
 * cache that had grown to ~10 MB froze the page ~250 ms per write, and a
 * dashboard refetch fired 21 writes in a row: over 5 s of frozen UI. Now the
 * latest snapshot is written at most once per throttle window, when the
 * browser is idle, and only the current run's data plus recently fetched
 * reference data is kept.
 */
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';
import { platform } from '../platform';

// Bump when the persisted cache shape changes; also fed to PersistQueryClient's
// `buster` so old caches are discarded on deploy.
export const APP_CACHE_VERSION = 'v3';

const CACHE_KEY = 'nuzlocke-rq-cache';

/** Minimum gap between two writes. */
const PERSIST_THROTTLE_MS = 2000;

/** Non-run data older than this is not written (it refetches when next used). */
export const PERSIST_MAX_AGE_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

// Keys shaped [prefix, gameFileId, ...] belong to a single run (see queryKeys.ts).
const RUN_SCOPED_PREFIXES = new Set(['pokemon', 'routes', 'gyms']);

type DehydratedQuery = PersistedClient['clientState']['queries'][number];

/**
 * Decide whether one dehydrated query is worth keeping on disk.
 *
 * - The current run's queries are always kept: that is the data needed offline.
 * - Other runs' queries are dropped. They refetch when that run is opened.
 * - Everything else (pokedex info, move details, trainers, encounters) is kept
 *   only while it was fetched within maxAgeMs, so it stops piling up forever.
 */
export function shouldKeepPersistedQuery(
  query: Pick<DehydratedQuery, 'queryKey' | 'state'>,
  opts: { currentGameFileId: number | null; now: number; maxAgeMs?: number },
): boolean {
  const [prefix, scope] = query.queryKey as readonly unknown[];
  if (typeof prefix === 'string' && RUN_SCOPED_PREFIXES.has(prefix) && typeof scope === 'number') {
    return opts.currentGameFileId == null || scope === opts.currentGameFileId;
  }
  const updatedAt = query.state.dataUpdatedAt ?? 0;
  return opts.now - updatedAt <= (opts.maxAgeMs ?? PERSIST_MAX_AGE_MS);
}

/**
 * A failed refetch leaves its Axios error on the query, next to the good data.
 * The error holds functions, which IndexedDB refuses to store, and one of them
 * makes the whole write fail.
 */
function withoutErrors(query: DehydratedQuery): DehydratedQuery {
  return { ...query, state: { ...query.state, error: null, fetchFailureCount: 0, fetchFailureReason: null } };
}

function prunePersistedClient(
  client: PersistedClient,
  opts: { currentGameFileId: number | null; now: number; maxAgeMs?: number },
): PersistedClient {
  return {
    ...client,
    clientState: {
      ...client.clientState,
      queries: client.clientState.queries.filter((q) => shouldKeepPersistedQuery(q, opts)).map(withoutErrors),
    },
  };
}

// Module-level so clearPersistedQueryCache can cancel a write that is queued
// but not yet started (otherwise logout could be followed by a stale write).
let pendingClient: PersistedClient | null = null;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;
let cancelIdle: (() => void) | null = null;
let readCurrentGameFileId: () => number | null = () => null;

function cancelPending(): void {
  if (pendingTimer !== null) clearTimeout(pendingTimer);
  cancelIdle?.();
  pendingTimer = null;
  cancelIdle = null;
}

/** Write the latest snapshot now, if one is waiting. */
export async function flushPersistedQueryCache(): Promise<void> {
  cancelPending();
  const client = pendingClient;
  pendingClient = null;
  if (!client) return;
  await platform().queryCache.set(
    CACHE_KEY,
    prunePersistedClient(client, { currentGameFileId: readCurrentGameFileId(), now: Date.now() }),
  );
}

function scheduleFlush(throttleMs: number): void {
  if (pendingTimer !== null || cancelIdle !== null) return; // a write is already queued
  pendingTimer = setTimeout(() => {
    pendingTimer = null;
    cancelIdle = platform().runWhenIdle(() => {
      cancelIdle = null;
      void flushPersistedQueryCache();
    }, { timeout: throttleMs, fallbackDelay: 0 });
  }, throttleMs);
}

let lifecycleListenersAdded = false;

/**
 * A React Query persister backed by platform().queryCache.
 *
 * getCurrentGameFileId tells the pruner which run is open; its data is kept and
 * other runs' data is dropped from disk.
 */
export function createCachePersister(opts: {
  getCurrentGameFileId?: () => number | null;
  throttleMs?: number;
} = {}): Persister {
  const throttleMs = opts.throttleMs ?? PERSIST_THROTTLE_MS;
  if (opts.getCurrentGameFileId) readCurrentGameFileId = opts.getCurrentGameFileId;

  // Don't lose the last few seconds of changes when the app is hidden or closed.
  if (!lifecycleListenersAdded) {
    lifecycleListenersAdded = true;
    platform().onBackground(() => void flushPersistedQueryCache());
  }

  return {
    persistClient: async (client: PersistedClient) => {
      pendingClient = client; // keep only the newest snapshot
      // Offline, nothing is fetching, so the cache only changes when the user
      // edits something (an optimistic patch for a queued mutation). Write
      // those through at once: a write still waiting in the throttle window
      // is lost if the page reloads or closes, and IndexedDB does not reliably
      // finish a write started during unload.
      if (!platform().isOnline()) {
        await flushPersistedQueryCache();
        return;
      }
      scheduleFlush(throttleMs);
    },
    restoreClient: async () => {
      return await platform().queryCache.get(CACHE_KEY);
    },
    removeClient: async () => {
      cancelPending();
      pendingClient = null;
      await platform().queryCache.del(CACHE_KEY);
    },
  };
}

/**
 * Drop the persisted cache. Call on logout, or when the signed-in
 * user changes on a shared device, to avoid one account seeing another's runs.
 */
export async function clearPersistedQueryCache(): Promise<void> {
  cancelPending();
  pendingClient = null;
  await platform().queryCache.del(CACHE_KEY);
}
