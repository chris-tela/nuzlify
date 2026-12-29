import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../../platform/offlineDb';
import { enqueue, listPending, markStatus, remove, countPending } from '@nuzlify/shared/offline/outbox';

async function reset() {
  await db.outbox.clear();
  await db.idMap.clear();
}

describe('outbox', () => {
  beforeEach(reset);

  it('assigns increasing seq and lists in order', async () => {
    const a = await enqueue({ clientOpId: 'a', type: 'ADD_GYM', gameFileId: 1, payload: { gymNumber: 1 }, targetLocalId: null, dependsOn: [] });
    const b = await enqueue({ clientOpId: 'b', type: 'ADD_GYM', gameFileId: 1, payload: { gymNumber: 2 }, targetLocalId: null, dependsOn: [] });
    expect(b.seq).toBeGreaterThan(a.seq);
    const ordered = await listPending();
    expect(ordered.map((o) => o.clientOpId)).toEqual(['a', 'b']);
    expect(await countPending()).toBe(2);
  });

  it('assigns distinct seqs to concurrent enqueues', async () => {
    const [a, b, c] = await Promise.all([
      enqueue({ clientOpId: 'a', type: 'ADD_GYM', gameFileId: 1, payload: {}, targetLocalId: null, dependsOn: [] }),
      enqueue({ clientOpId: 'b', type: 'ADD_GYM', gameFileId: 1, payload: {}, targetLocalId: null, dependsOn: [] }),
      enqueue({ clientOpId: 'c', type: 'ADD_GYM', gameFileId: 1, payload: {}, targetLocalId: null, dependsOn: [] }),
    ]);
    const seqs = [a.seq, b.seq, c.seq];
    expect(new Set(seqs).size).toBe(3); // no duplicates
    expect(await countPending()).toBe(3);
  });

  it('markStatus and remove work', async () => {
    await enqueue({ clientOpId: 'x', type: 'ADD_GYM', gameFileId: 1, payload: {}, targetLocalId: null, dependsOn: [] });
    await markStatus('x', 'inflight');
    expect((await db.outbox.get('x'))?.status).toBe('inflight');
    await remove('x');
    expect(await db.outbox.get('x')).toBeUndefined();
  });
});
