import { useEffect, useState } from 'react';

/**
 * True while the page is scrolled near the top, with hysteresis.
 *
 * Callers hide parts of a sticky header once this goes false, which shortens
 * the page. A single threshold flickers: the shorter page clamps or
 * scroll-anchors window.scrollY back under it, the parts come back, and the
 * page grows again. Keeping `showBelow` and `hideAbove` further apart than the
 * header can change height means one toggle can never trigger the next.
 */
export function useNearTop(showBelow = 20, hideAbove = 120): boolean {
  const [nearTop, setNearTop] = useState(true);

  useEffect(() => {
    const update = () => {
      const y = window.scrollY;
      setNearTop(prev => (prev ? y < hideAbove : y < showBelow));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, [showBelow, hideAbove]);

  return nearTop;
}
