import Dexie, { type Table } from 'dexie';
import { getStoredUser } from '../services/api';
import type { User } from '../types';
import type { Operation, IdMapEntry } from './operations';

class OfflineDB extends Dexie {
  outbox!: Table<Operation, string>; // keyed by clientOpId
  idMap!: Table<IdMapEntry, number>; // keyed by localId

  constructor() {
    super('nuzlocke-offline');
    this.version(1).stores({
      outbox: 'clientOpId, seq, status, gameFileId',
      idMap: 'localId',
    });
    // v2 adds an index on targetLocalId so dependencyFor() can look up the
    // create op that produced a given temp id via `.where('targetLocalId')`.
    this.version(2).stores({
      outbox: 'clientOpId, seq, status, gameFileId, targetLocalId',
      idMap: 'localId',
    });
  }
}

export const db = new OfflineDB();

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
      const last = await db.outbox.orderBy('seq').last();
      seeded = true;
      prev = last ? last.seq : 0;
    }
    return prev + 1;
  });
  return seqChain;
}

type EnqueueInput = Omit<Operation, 'seq' | 'status' | 'retryCount' | 'createdAt' | 'userId'> &
  Partial<Pick<Operation, 'createdAt'>>;

export async function enqueue(input: EnqueueInput): Promise<Operation> {
  const op: Operation = {
    ...input,
    userId: getStoredUser<User>()?.id,
    seq: await nextSeq(),
    createdAt: input.createdAt ?? Date.now(),
    status: 'pending',
    retryCount: 0,
  };
  await db.outbox.put(op);
  // Fire-and-forget: notify the sync status store so any subscribed UI
  // updates the instant an op is queued offline. Lazy import avoids a
  // static import cycle (syncStatus.ts imports db.ts).
  void import('./syncStatus').then((m) => m.syncStatus.refreshCounts());
  return op;
}

/** The signed-in person's queue. Another account's changes wait until that account is back. */
export async function listPending(): Promise<Operation[]> {
  const userId = getStoredUser<User>()?.id;
  const ops = await db.outbox.where('status').notEqual('failed').sortBy('seq');
  return ops.filter((op) => op.userId === undefined || op.userId === userId);
}

export async function markStatus(clientOpId: string, status: Operation['status']): Promise<void> {
  await db.outbox.update(clientOpId, { status });
}

export async function incrementRetry(clientOpId: string): Promise<void> {
  const op = await db.outbox.get(clientOpId);
  if (op) await db.outbox.update(clientOpId, { retryCount: op.retryCount + 1 });
}

export async function remove(clientOpId: string): Promise<void> {
  await db.outbox.delete(clientOpId);
}

export async function countPending(): Promise<number> {
  return (await listPending()).length;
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
  const createOp = await db.outbox.where('targetLocalId').equals(localId).first();
  return createOp ? [createOp.clientOpId] : [];
}
