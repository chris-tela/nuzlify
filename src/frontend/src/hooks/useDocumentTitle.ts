import { useEffect } from 'react';

/**
 * Sets document.title on mount. Reverts to the default on unmount.
 */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    const prev = document.title;
    document.title = title;
    return () => {
      document.title = prev;
    };
  }, [title]);
}
