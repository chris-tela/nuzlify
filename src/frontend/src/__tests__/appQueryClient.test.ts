import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { onlineManager, MutationObserver } from '@tanstack/react-query';
import { createAppQueryClient, REFERENCE_STALE_TIME } from '../appQueryClient';

// React Query v5's default networkMode is 'online': when onlineManager says
// we're offline it PAUSES mutations (mutationFn never runs) and pauses
// queries. Our offline layer (runOfflineCapable + the outbox) lives INSIDE
// mutationFn, so mutations must always execute; queries should attempt the
// fetch (cache-first) so cached data renders instead of a paused blank view.

describe('createAppQueryClient offline behavior', () => {
  beforeEach(() => onlineManager.setOnline(false));
  afterEach(() => onlineManager.setOnline(true));

  it('still invokes mutationFn while offline (networkMode always)', async () => {
    const client = createAppQueryClient();
    const mutationFn = vi.fn().mockResolvedValue('queued-offline');
    const observer = new MutationObserver(client, { mutationFn });

    const result = observer.mutate(undefined);
    // Give the mutation a macrotask to start; if paused it never will.
    await new Promise((r) => setTimeout(r, 25));
    expect(mutationFn).toHaveBeenCalledOnce();
    await expect(result).resolves.toBe('queued-offline');
  });

  it('does not garbage-collect observer-less queries (setTimeout overflow guard)', async () => {
    // gcTime values over 2^31-1 ms (~24.8 days) overflow setTimeout and fire
    // IMMEDIATELY — with the old 30-day gcTime every query was collected the
    // moment it lost its last observer, wiping the cache on page navigation
    // and deleting optimistic setQueryData entries on creation.
    const client = createAppQueryClient();
    const gcTime = client.getDefaultOptions().queries?.gcTime;
    expect(gcTime === Infinity || (typeof gcTime === 'number' && gcTime <= 2 ** 31 - 1)).toBe(true);

    // Behavioral check: a query created by setQueryData (zero observers — the
    // optimistic offline-catch path) must still be in the cache afterwards.
    client.setQueryData(['optimistic', 'party'], [{ id: -1 }]);
    await new Promise((r) => setTimeout(r, 30));
    expect(client.getQueryData(['optimistic', 'party'])).toEqual([{ id: -1 }]);
  });

  it('attempts the first query fetch while offline (networkMode offlineFirst)', async () => {
    const client = createAppQueryClient();
    const queryFn = vi.fn().mockResolvedValue(['cached']);

    const fetching = client.fetchQuery({ queryKey: ['t'], queryFn, retry: false });
    await new Promise((r) => setTimeout(r, 25));
    expect(queryFn).toHaveBeenCalledOnce();
    await expect(fetching).resolves.toEqual(['cached']);
  });
});

describe('createAppQueryClient stale times', () => {
  const staleTimeFor = (queryKey: unknown[]) =>
    createAppQueryClient().defaultQueryOptions({ queryKey }).staleTime;

  it('keeps game reference data for a day', () => {
    for (const key of [
      ['trainers', 'platinum', 'default'],
      ['trainers', 'platinum', 'important', 'all'],
      ['versions'],
      ['versions', 'platinum'],
      ['generations', 4],
      ['pokemon', 'info', 'name', 'pikachu'],
      ['pokemon', 'info', 25],
      ['routes', 'encounters', 12, 'route-201'],
      ['gyms', 'version', 'platinum', 'default'],
      ['moves', 'detail', 'thunderbolt'],
    ]) {
      expect(staleTimeFor(key), JSON.stringify(key)).toBe(REFERENCE_STALE_TIME);
    }
  });

  it('keeps the 5-minute default for per-run data', () => {
    for (const key of [
      ['pokemon', 12],
      ['pokemon', 12, 'party'],
      ['routes', 12, 'progress'],
      ['gyms', 12, 'upcoming'],
      ['gameFiles'],
    ]) {
      expect(staleTimeFor(key), JSON.stringify(key)).toBe(1000 * 60 * 5);
    }
  });
});
