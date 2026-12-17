/**
 * Tracks browser connectivity via navigator.onLine + the online/offline events.
 *
 * `navigator.onLine` only tells us the device has *a* network interface, not
 * that the backend is reachable — but it's a reliable "definitely offline"
 * signal, which is what the offline UX keys off of. Reachability is confirmed
 * separately by the sync engine's actual requests (Phase 2).
 */
import { useSyncExternalStore } from 'react';

function subscribe(callback: () => void): () => void {
  window.addEventListener('online', callback);
  window.addEventListener('offline', callback);
  return () => {
    window.removeEventListener('online', callback);
    window.removeEventListener('offline', callback);
  };
}

function getSnapshot(): boolean {
  return navigator.onLine;
}

// Assume online during SSR/tests where navigator is unavailable.
function getServerSnapshot(): boolean {
  return true;
}

export function useOnlineStatus(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
