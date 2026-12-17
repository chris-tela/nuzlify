import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { useNearTop } from './useNearTop';

function scrollTo(y: number) {
  act(() => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    window.dispatchEvent(new Event('scroll'));
  });
}

afterEach(() => {
  Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
});

test('hides only past hideAbove and shows only under showBelow', () => {
  const { result } = renderHook(() => useNearTop(20, 120));
  expect(result.current).toBe(true);

  scrollTo(80);
  expect(result.current).toBe(true);

  scrollTo(130);
  expect(result.current).toBe(false);
});

test('a header-sized jump back after hiding does not bring it back (no flicker)', () => {
  const { result } = renderHook(() => useNearTop(20, 120));
  scrollTo(125);
  expect(result.current).toBe(false);

  // the header shrank ~50px and the browser clamped/anchored scrollY down
  scrollTo(75);
  expect(result.current).toBe(false);

  scrollTo(10);
  expect(result.current).toBe(true);

  // and the header growing back ~50px does not hide it again
  scrollTo(60);
  expect(result.current).toBe(true);
});
