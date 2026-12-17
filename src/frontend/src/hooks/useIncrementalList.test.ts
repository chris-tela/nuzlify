import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useIncrementalList } from './useIncrementalList';

let fire: ((visible: boolean) => void) | null = null;

class FakeObserver {
  constructor(cb: IntersectionObserverCallback) {
    fire = visible => cb([{ isIntersecting: visible } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
  }
  observe() {}
  disconnect() {}
}

afterEach(() => {
  vi.unstubAllGlobals();
  fire = null;
});

const items = Array.from({ length: 60 }, (_, i) => i);

test('renders the first batch, then more as the end scrolls into view', () => {
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  const { result } = renderHook(() => useIncrementalList(items, 24));
  expect(result.current.visible).toHaveLength(24);
  expect(result.current.hasMore).toBe(true);

  act(() => result.current.setSentinel(document.createElement('div')));
  act(() => fire!(true));
  expect(result.current.visible).toHaveLength(48);

  act(() => result.current.setSentinel(document.createElement('div')));
  act(() => fire!(true));
  expect(result.current.visible).toHaveLength(60);
  expect(result.current.hasMore).toBe(false);
});

test('a short list renders in full with nothing to load', () => {
  const { result } = renderHook(() => useIncrementalList(items.slice(0, 5), 24));
  expect(result.current.visible).toHaveLength(5);
  expect(result.current.hasMore).toBe(false);
});

test('falls back to everything without IntersectionObserver', () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  const { result } = renderHook(() => useIncrementalList(items, 24));
  act(() => result.current.setSentinel(document.createElement('div')));
  expect(result.current.visible).toHaveLength(60);
});
