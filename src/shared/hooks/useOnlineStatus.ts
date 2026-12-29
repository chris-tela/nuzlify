/**
 * Tracks connectivity. "Online" only means the device has a network, not that
 * the backend is reachable, but "offline" is reliable, and that is what the
 * offline UX keys off of. The sync engine's requests confirm reachability.
 */
import { useSyncExternalStore } from 'react';
import { platform } from '../platform';

const subscribe = (callback: () => void) => platform().onConnectivityChange(callback);
const getSnapshot = () => platform().isOnline();
// Assume online in the build-time render.
const getServerSnapshot = () => true;

export function useOnlineStatus(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
