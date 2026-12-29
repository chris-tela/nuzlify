import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '../../platform/offlineDb';
import { enqueue } from '@nuzlify/shared/offline/outbox';
import { drainOnce } from '@nuzlify/shared/offline/syncEngine';

async function reset() { await db.outbox.clear(); await db.idMap.clear(); }

describe('drainOnce', () => {
  beforeEach(reset);

  it('processes ops in seq order and removes them on success', async () => {
    await enqueue({ clientOpId: 'a', type: 'ADD_GYM', gameFileId: 1, payload: { gymNumber: 1 }, targetLocalId: null, dependsOn: [] });
    await enqueue({ clientOpId: 'b', type: 'ADD_GYM', gameFileId: 1, payload: { gymNumber: 2 }, targetLocalId: null, dependsOn: [] });
    const seen: string[] = [];
    const res = await drainOnce({
      runOp: async (op) => { seen.push(op.clientOpId); return {}; },
      onDrained: () => {},
    });
    expect(seen).toEqual(['a', 'b']);
    expect(res.synced).toBe(2);
    expect(await db.outbox.count()).toBe(0);
  });

  it('stops on a network error and leaves the op pending', async () => {
    await enqueue({ clientOpId: 'a', type: 'ADD_GYM', gameFileId: 1, payload: {}, targetLocalId: null, dependsOn: [] });
    const res = await drainOnce({
      runOp: async () => { throw { isAxiosError: true, request: {}, response: undefined }; },
      onDrained: () => {},
    });
    expect(res.synced).toBe(0);
    expect((await db.outbox.get('a'))?.status).toBe('pending');
  });

  it('drops a 4xx server rejection (never retried) and continues', async () => {
    await enqueue({ clientOpId: 'a', type: 'ADD_GYM', gameFileId: 1, payload: {}, targetLocalId: null, dependsOn: [] });
    await enqueue({ clientOpId: 'b', type: 'ADD_GYM', gameFileId: 1, payload: {}, targetLocalId: null, dependsOn: [] });
    const res = await drainOnce({
      runOp: async (op) => { if (op.clientOpId === 'a') throw { isAxiosError: true, response: { status: 409 } }; return {}; },
      onDrained: () => {},
    });
    expect(await db.outbox.get('a')).toBeUndefined();
    expect(res.failed).toBe(1);
    expect(res.synced).toBe(1);
    expect(await db.outbox.count()).toBe(0);
  });

  it('remaps temp id to server id on create success', async () => {
    await enqueue({ clientOpId: 'c', type: 'CREATE_POKEMON', gameFileId: 1, payload: {}, targetLocalId: -5, dependsOn: [] });
    await drainOnce({ runOp: async () => ({ serverId: 900 }), onDrained: () => {} });
    expect(await db.idMap.get(-5)).toEqual({ localId: -5, serverId: 900 });
  });
});
