/** The queue of changes made offline, replayed in order by syncEngine.ts. */
import { platform } from '../platform';
import type { Operation } from './operations';

const store = () => platform().offlineStore;

// Serialize seq assignment through a promise chain so concurrent enqueues
// (e.g. Promise.all([...])) can't read the same counter before the await
// resolves and hand out duplicate seqs. Each call chains onto the previous,
// so values stay strictly increasing even without awaiting between calls.
let seeded = false;
let seqChain: Promise<number> = Promise.resolve(0);
function nextSeq(): Promise<number> {
  seqChain = seqChain.then(async (prev) => {
    if (!seeded) {
      // Seed from the max persisted seq once, so ordering survives reloads.
      const ops = await store().all();
      seeded = true;
      prev = Math.max(0, ...ops.map((op) => op.seq));
    }
    return prev + 1;
  });
  return seqChain;
}

type EnqueueInput = Omit<Operation, 'seq' | 'status' | 'retryCount' | 'createdAt'> &
  Partial<Pick<Operation, 'createdAt'>>;

export async function enqueue(input: EnqueueInput): Promise<Operation> {
  const op: Operation = {
    ...input,
    seq: await nextSeq(),
    createdAt: input.createdAt ?? Date.now(),
    status: 'pending',
    retryCount: 0,
  };
  await store().put(op);
  // Fire-and-forget: notify the sync status store so any subscribed UI
  // updates the instant an op is queued offline. Lazy import avoids a
  // static import cycle (syncStatus.ts imports outbox.ts).
  void import('./syncStatus').then((m) => m.syncStatus.refreshCounts());
  return op;
}

export async function listPending(): Promise<Operation[]> {
  return (await store().all()).filter((op) => op.status !== 'failed').sort((a, b) => a.seq - b.seq);
}

export async function markStatus(clientOpId: string, status: Operation['status']): Promise<void> {
  await store().update(clientOpId, { status });
}

export async function incrementRetry(op: Operation): Promise<void> {
  await store().update(op.clientOpId, { retryCount: op.retryCount + 1 });
}

export async function remove(clientOpId: string): Promise<void> {
  await store().remove(clientOpId);
}

/** Forget every queued change. For a deleted account, whose changes have nowhere to go. */
export async function clearOfflineData(): Promise<void> {
  await store().clear();
}

export async function countPending(): Promise<number> {
  return (await listPending()).length;
}

export async function countFailed(): Promise<number> {
  return (await store().all()).filter((op) => op.status === 'failed').length;
}

/** Drop ops stuck in 'failed' from older builds, which had no way to review them. */
export async function removeFailed(): Promise<void> {
  const failed = (await store().all()).filter((op) => op.status === 'failed');
  await Promise.all(failed.map((op) => store().remove(op.clientOpId)));
}

/** Whether any of these operations is still queued. */
export async function anyQueued(clientOpIds: string[]): Promise<boolean> {
  return clientOpIds.length > 0 && (await store().all()).some((op) => clientOpIds.includes(op.clientOpId));
}

/**
 * Resolve the `dependsOn` list for an op that references `localId`. If
 * `localId` is a real (non-temp) server id there's nothing to depend on. If
 * it's a temp id, find the pending op that created it (the one whose
 * `targetLocalId` equals it) and depend on that op's clientOpId, so replay
 * ordering (create-before-use) holds even if the outbox is replayed
 * out of enqueue order.
 */
export async function dependencyFor(localId: number): Promise<string[]> {
  if (localId >= 0) return [];
  const createOp = (await store().all()).find((op) => op.targetLocalId === localId);
  return createOp ? [createOp.clientOpId] : [];
}
