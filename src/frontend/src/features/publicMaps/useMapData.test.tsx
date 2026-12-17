import { afterEach, describe, expect, test, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useMapData, useVersionChoice } from './useMapData';
import { fixtureSnapshot } from './fixture';

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('useMapData', () => {
  test('fetches the snapshot for a known map', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(fixtureSnapshot), { headers: { 'content-type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useMapData('heartgold-soulsilver'), { wrapper });
    await waitFor(() => expect(result.current.data?.title).toBe('HeartGold & SoulSilver'));
    expect(fetchMock).toHaveBeenCalledWith('/map-data/heartgold-soulsilver.json');
  });

  test('an unknown map id resolves to null without a request', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { result } = renderHook(() => useMapData('not-a-map'), { wrapper });
    await waitFor(() => expect(result.current.data).toBeNull());
    expect(fetchMock).not.toHaveBeenCalled();
  });

  test('an HTML fallback (dev server) reads as missing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })));
    const { result } = renderHook(() => useMapData('platinum'), { wrapper });
    await waitFor(() => expect(result.current.data).toBeNull());
  });
});

describe('useVersionChoice', () => {
  const versions = fixtureSnapshot.versions;
  test('defaults to the first version and remembers the pick per map', () => {
    const { result, unmount } = renderHook(() => useVersionChoice('heartgold-soulsilver', versions));
    expect(result.current[0]).toBe('heartgold');
    act(() => result.current[1]('soulsilver'));
    expect(result.current[0]).toBe('soulsilver');
    unmount();
    const again = renderHook(() => useVersionChoice('heartgold-soulsilver', versions));
    expect(again.result.current[0]).toBe('soulsilver');
  });

  test('ignores a stored value that is not one of the versions', () => {
    localStorage.setItem('nuzlify.mapVersion.heartgold-soulsilver', 'red');
    const { result } = renderHook(() => useVersionChoice('heartgold-soulsilver', versions));
    expect(result.current[0]).toBe('heartgold');
  });

  test('works when storage throws', () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const { result } = renderHook(() => useVersionChoice('heartgold-soulsilver', versions));
    expect(result.current[0]).toBe('heartgold');
    spy.mockRestore();
  });
});
