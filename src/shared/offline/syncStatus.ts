import { countFailed, countPending } from './outbox';

type Status = { state: 'idle' | 'syncing'; pending: number; failed: number };
let status: Status = { state: 'idle', pending: 0, failed: 0 };
const listeners = new Set<() => void>();

function emit() { listeners.forEach((l) => l()); }

export const syncStatus = {
  getState: (): Status => status,
  subscribe(cb: () => void) { listeners.add(cb); return () => listeners.delete(cb); },
  setSyncing(v: boolean) { status = { ...status, state: v ? 'syncing' : 'idle' }; emit(); },
  async refreshCounts() {
    const [pending, failed] = await Promise.all([
      countPending(),
      countFailed(),
    ]);
    status = { ...status, pending, failed };
    emit();
  },
};
