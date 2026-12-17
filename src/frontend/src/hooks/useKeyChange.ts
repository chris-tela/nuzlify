import { useState } from 'react';

const UNSET = Symbol('unset');

/**
 * True for the render in which `key` differs (by Object.is) from the one it last saw, so a
 * component can reset local state when a prop changes without an extra effect
 * pass (https://react.dev/learn/you-might-not-need-an-effect#adjusting-some-state-when-a-prop-changes).
 * With `onMount`, the first render counts as a change too.
 */
export function useKeyChange(key: unknown, { onMount = false } = {}): boolean {
  const [seen, setSeen] = useState<unknown>(onMount ? UNSET : key);
  if (!Object.is(seen, key)) {
    setSeen(key);
    return true;
  }
  return false;
}
