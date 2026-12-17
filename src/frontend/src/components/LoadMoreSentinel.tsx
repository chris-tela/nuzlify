import { useEffect, useRef } from 'react';

/**
 * "Loading more routes..." that asks for the next batch when it scrolls into
 * view. Watching the loader itself, not the bottom of the page, means a list
 * with another section below it still loads. ``shown`` re-arms the watcher
 * after each batch, so a loader that is still visible keeps loading.
 */
export const LoadMoreSentinel = ({ onVisible, shown }: { onVisible: () => void; shown: number }) => {
  const ref = useRef<HTMLDivElement>(null);
  const callback = useRef(onVisible);
  useEffect(() => {
    callback.current = onVisible;
  });

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) callback.current();
      },
      { rootMargin: '200px' },
    );
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [shown]);

  return (
    <div ref={ref} style={{ textAlign: 'center', padding: '20px', color: 'var(--color-text-secondary)' }}>
      Loading more routes...
    </div>
  );
};
