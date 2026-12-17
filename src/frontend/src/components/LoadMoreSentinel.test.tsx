import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { LoadMoreSentinel } from './LoadMoreSentinel';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

function stubObserver() {
  const callbacks: IntersectionObserverCallback[] = [];
  vi.stubGlobal('IntersectionObserver', class {
    constructor(cb: IntersectionObserverCallback) { callbacks.push(cb); }
    observe() {}
    disconnect() {}
  });
  return (isIntersecting: boolean) =>
    callbacks[callbacks.length - 1]([{ isIntersecting } as IntersectionObserverEntry], {} as IntersectionObserver);
}

test('loads more when the loader scrolls into view, not at the page bottom', () => {
  const fire = stubObserver();
  const onVisible = vi.fn();
  render(<LoadMoreSentinel onVisible={onVisible} shown={15} />);
  expect(screen.getByText('Loading more routes...')).toBeInTheDocument();
  fire(false);
  expect(onVisible).not.toHaveBeenCalled();
  fire(true);
  expect(onVisible).toHaveBeenCalledTimes(1);
});

test('watches again after each batch so a still-visible loader keeps loading', () => {
  const fire = stubObserver();
  const onVisible = vi.fn();
  const { rerender } = render(<LoadMoreSentinel onVisible={onVisible} shown={15} />);
  fire(true);
  rerender(<LoadMoreSentinel onVisible={onVisible} shown={30} />);
  fire(true);
  expect(onVisible).toHaveBeenCalledTimes(2);
});
