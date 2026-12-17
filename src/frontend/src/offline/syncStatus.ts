import { db } from './db';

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
      db.outbox.where('status').notEqual('failed').count(),
      db.outbox.where('status').equals('failed').count(),
    ]);
    status = { ...status, pending, failed };
    emit();
  },
};
