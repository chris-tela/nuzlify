import { useEffect, useRef, useState } from 'react';
import { useKeyChange } from './useKeyChange';

interface SearchResponse<T> {
  key: string;
  results: T[];
  failed: boolean;
}

/**
 * Runs `search` while `active`, again whenever `key` changes, and keeps only
 * the response for the latest key. `loading` stays true until that response
 * arrives. Each time `active` turns back on the previous results are dropped,
 * so a reopened dropdown shows its loading state rather than stale rows.
 */
export function useAsyncSearch<T>(key: string, active: boolean, search: () => Promise<T[]>) {
  const [response, setResponse] = useState<SearchResponse<T> | null>(null);

  if (useKeyChange(active) && active) setResponse(null);

  // The search closure changes every render; only `key` should trigger a request.
  const searchRef = useRef(search);
  useEffect(() => {
    searchRef.current = search;
  });

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    searchRef.current().then(
      (results) => {
        if (!cancelled) setResponse({ key, results, failed: false });
      },
      () => {
        if (!cancelled) setResponse({ key, results: [], failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [key, active]);

  const current = response?.key === key ? response : null;
  return {
    loading: active && !current,
    results: current?.results ?? [],
    failed: current?.failed ?? false,
  };
}
