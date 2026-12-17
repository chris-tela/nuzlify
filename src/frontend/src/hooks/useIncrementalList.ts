import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Show a long list a batch at a time: the first `batch` items render at once,
 * and the next batch renders when the returned sentinel scrolls near view.
 * Big imported saves can hold hundreds of stored or fainted Pokémon.
 */
export function useIncrementalList<T>(items: T[], batch = 24) {
  const [count, setCount] = useState(batch);
  const observer = useRef<IntersectionObserver | null>(null);

  const hasMore = count < items.length;

  const setSentinel = useCallback(
    (node: HTMLElement | null) => {
      observer.current?.disconnect();
      if (!node || !hasMore) return;
      if (typeof IntersectionObserver === 'undefined') {
        setCount(items.length);
        return;
      }
      observer.current = new IntersectionObserver(
        entries => {
          if (entries.some(e => e.isIntersecting)) setCount(c => c + batch);
        },
        { rootMargin: '400px 0px' }
      );
      observer.current.observe(node);
    },
    [hasMore, items.length, batch]
  );

  useEffect(() => () => observer.current?.disconnect(), []);

  return { visible: items.slice(0, count), hasMore, setSentinel, showAll: () => setCount(items.length) };
}
