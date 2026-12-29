import { useSyncExternalStore } from 'react';
import { syncStatus } from '../offline/syncStatus';

export function useSyncStatus() {
  return useSyncExternalStore(syncStatus.subscribe, syncStatus.getState, syncStatus.getState);
}
