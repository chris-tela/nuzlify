/**
 * IndexedDB persister for the React Query cache.
 *
 * Lets run data (pokemon/routes/gyms/game-files) survive reloads and render
 * offline from a cold start. Backed by idb-keyval (tiny) rather than Dexie —
 * the cache is a single serialized blob, so a key/value store is all we need.
 * Dexie is reserved for the structured offline outbox (Phase 2).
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
import { get, set, del } from 'idb-keyval';
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';

// Bump when the persisted cache shape changes; also fed to PersistQueryClient's
// `buster` so old caches are discarded on deploy.
export const APP_CACHE_VERSION = 'v3';

const IDB_KEY = 'nuzlocke-rq-cache';

/** Minimum gap between two IndexedDB writes. */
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

function prunePersistedClient(
  client: PersistedClient,
  opts: { currentGameFileId: number | null; now: number; maxAgeMs?: number },
): PersistedClient {
  return {
    ...client,
    clientState: {
      ...client.clientState,
      queries: client.clientState.queries.filter((q) => shouldKeepPersistedQuery(q, opts)),
    },
  };
}

// Module-level so clearPersistedQueryCache can cancel a write that is queued
// but not yet started (otherwise logout could be followed by a stale write).
let pendingClient: PersistedClient | null = null;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;
let pendingIdle: number | null = null;
let readCurrentGameFileId: () => number | null = () => null;

function cancelPending(): void {
  if (pendingTimer !== null) clearTimeout(pendingTimer);
  if (pendingIdle !== null && typeof cancelIdleCallback === 'function') cancelIdleCallback(pendingIdle);
  pendingTimer = null;
  pendingIdle = null;
}

/** Write the latest snapshot now, if one is waiting. */
export async function flushPersistedQueryCache(): Promise<void> {
  cancelPending();
  const client = pendingClient;
  pendingClient = null;
  if (!client) return;
  await set(
    IDB_KEY,
    prunePersistedClient(client, { currentGameFileId: readCurrentGameFileId(), now: Date.now() }),
  );
}

function scheduleFlush(throttleMs: number): void {
  if (pendingTimer !== null || pendingIdle !== null) return; // a write is already queued
  pendingTimer = setTimeout(() => {
    pendingTimer = null;
    if (typeof requestIdleCallback === 'function') {
      pendingIdle = requestIdleCallback(
        () => {
          pendingIdle = null;
          void flushPersistedQueryCache();
        },
        { timeout: throttleMs },
      );
    } else {
      void flushPersistedQueryCache();
    }
  }, throttleMs);
}

let lifecycleListenersAdded = false;

/**
 * A React Query persister backed by IndexedDB via idb-keyval.
 *
 * getCurrentGameFileId tells the pruner which run is open; its data is kept and
 * other runs' data is dropped from disk.
 */
export function createIDBPersister(opts: {
  getCurrentGameFileId?: () => number | null;
  throttleMs?: number;
} = {}): Persister {
  const throttleMs = opts.throttleMs ?? PERSIST_THROTTLE_MS;
  if (opts.getCurrentGameFileId) readCurrentGameFileId = opts.getCurrentGameFileId;

  // Don't lose the last few seconds of changes when the tab is hidden or
  // closed. set() starts its transaction synchronously, so the write is queued
  // before the page goes away.
  if (!lifecycleListenersAdded && typeof window !== 'undefined') {
    lifecycleListenersAdded = true;
    window.addEventListener('pagehide', () => void flushPersistedQueryCache());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') void flushPersistedQueryCache();
    });
  }

  return {
    persistClient: async (client: PersistedClient) => {
      pendingClient = client; // keep only the newest snapshot
      // Offline, nothing is fetching, so the cache only changes when the user
      // edits something (an optimistic patch for a queued mutation). Write
      // those through at once: a write still waiting in the throttle window
      // is lost if the page reloads or closes, and IndexedDB does not reliably
      // finish a write started during unload.
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        await flushPersistedQueryCache();
        return;
      }
      scheduleFlush(throttleMs);
    },
    restoreClient: async () => {
      return await get<PersistedClient>(IDB_KEY);
    },
    removeClient: async () => {
      cancelPending();
      pendingClient = null;
      await del(IDB_KEY);
    },
  };
}

/**
 * Drop the persisted cache from IndexedDB. Call on logout, or when the signed-in
 * user changes on a shared device, to avoid one account seeing another's runs.
 */
export async function clearPersistedQueryCache(): Promise<void> {
  cancelPending();
  pendingClient = null;
  await del(IDB_KEY);
}
