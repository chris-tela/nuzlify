import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { PersistedClient } from '@tanstack/react-query-persist-client';

const store = vi.hoisted(() => ({
  set: vi.fn(async () => {}),
  get: vi.fn(async () => undefined),
  del: vi.fn(async () => {}),
}));

import {
  shouldKeepPersistedQuery,
  createCachePersister,
  clearPersistedQueryCache,
  flushPersistedQueryCache,
  PERSIST_MAX_AGE_MS,
} from './queryPersister';
import { configurePlatform, platform } from '../platform';

configurePlatform({ ...platform(), queryCache: store });

const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

const q = (queryKey: unknown[], dataUpdatedAt = NOW) =>
  ({ queryKey, queryHash: JSON.stringify(queryKey), state: { dataUpdatedAt } }) as never;

const client = (queries: unknown[], timestamp = NOW): PersistedClient =>
  ({ timestamp, buster: 'v2', clientState: { queries, mutations: [] } }) as never;

describe('shouldKeepPersistedQuery', () => {
  const opts = { currentGameFileId: 4044, now: NOW };

  it('keeps the current run regardless of age', () => {
    expect(shouldKeepPersistedQuery(q(['pokemon', 4044]), opts)).toBe(true);
    expect(shouldKeepPersistedQuery(q(['routes', 4044, 'progress'], NOW - 60 * DAY), opts)).toBe(true);
    expect(shouldKeepPersistedQuery(q(['gyms', 4044, 'upcoming']), opts)).toBe(true);
  });

  it('drops other runs', () => {
    expect(shouldKeepPersistedQuery(q(['pokemon', 3910, 'party']), opts)).toBe(false);
    expect(shouldKeepPersistedQuery(q(['gyms', 2535, 'progress']), opts)).toBe(false);
  });

  it('keeps every run when no run is selected', () => {
    expect(shouldKeepPersistedQuery(q(['pokemon', 3910]), { ...opts, currentGameFileId: null })).toBe(true);
  });

  it('keeps shared data only while recent', () => {
    const fresh = NOW - DAY;
    const stale = NOW - PERSIST_MAX_AGE_MS - 1;
    for (const key of [['pokemon', 'info', 'name', 'pikachu'], ['moves', 'detail', 'tackle'], ['trainers', 'black', 'default'], ['gameFiles']]) {
      expect(shouldKeepPersistedQuery(q(key, fresh), opts)).toBe(true);
      expect(shouldKeepPersistedQuery(q(key, stale), opts)).toBe(false);
    }
  });
});

describe('createCachePersister', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    store.set.mockClear();
    store.del.mockClear();
  });
  afterEach(async () => {
    await clearPersistedQueryCache();
    vi.useRealTimers();
  });

  it('writes a query whose last refetch failed, without the error object', async () => {
    const failed = {
      queryKey: ['pokemon', 4044],
      queryHash: 'x',
      state: { data: ['bulbasaur'], dataUpdatedAt: NOW, status: 'success', fetchFailureCount: 1, fetchFailureReason: { config: { validateStatus: () => true } } },
    };
    await createCachePersister().persistClient(client([failed]));
    await flushPersistedQueryCache();
    const written = (store.set.mock.calls as unknown[][])[0][1] as PersistedClient;
    // What IndexedDB does to every write; it throws on functions.
    expect(structuredClone(written).clientState.queries[0].state.data).toEqual(['bulbasaur']);
  });

  it('coalesces a burst of saves into one write of the newest snapshot', async () => {
    const persister = createCachePersister({ getCurrentGameFileId: () => 4044, throttleMs: 2000 });
    for (let i = 0; i < 21; i++) {
      await persister.persistClient(client([q(['pokemon', 4044])], NOW + i));
    }
    expect(store.set).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(2000); // throttle window
    await vi.advanceTimersByTimeAsync(2000); // idle-callback timeout (or immediate without rIC)
    expect(store.set).toHaveBeenCalledTimes(1);
    expect((store.set.mock.calls[0] as unknown[])[1]).toMatchObject({ timestamp: NOW + 20 });
  });

  it('prunes other runs and stale shared data from what it writes', async () => {
    const persister = createCachePersister({ getCurrentGameFileId: () => 4044 });
    await persister.persistClient(
      client([
        q(['pokemon', 4044]),
        q(['pokemon', 3910]),
        q(['moves', 'detail', 'tackle'], NOW - 30 * DAY),
        q(['moves', 'detail', 'surf']),
      ]),
    );
    await flushPersistedQueryCache();
    const written = (store.set.mock.calls[0] as unknown[])[1] as PersistedClient;
    expect(written.clientState.queries.map((x) => x.queryKey)).toEqual([
      ['pokemon', 4044],
      ['moves', 'detail', 'surf'],
    ]);
  });

  it('writes immediately when the tab is hidden', async () => {
    const persister = createCachePersister({ getCurrentGameFileId: () => 4044 });
    await persister.persistClient(client([q(['pokemon', 4044])]));
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
    expect(store.set).toHaveBeenCalledTimes(1);
  });

  it('writes through immediately while offline (queued edits must survive a reload)', async () => {
    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    try {
      const persister = createCachePersister({ getCurrentGameFileId: () => 4044 });
      await persister.persistClient(client([q(['gyms', 4044, 'progress'])]));
      expect(store.set).toHaveBeenCalledTimes(1);
    } finally {
      onLine.mockRestore();
    }
  });

  it('clearing the cache cancels a queued write', async () => {
    const persister = createCachePersister({ getCurrentGameFileId: () => 4044 });
    await persister.persistClient(client([q(['pokemon', 4044])]));
    await clearPersistedQueryCache();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(store.set).not.toHaveBeenCalled();
    expect(store.del).toHaveBeenCalled();
  });
});
