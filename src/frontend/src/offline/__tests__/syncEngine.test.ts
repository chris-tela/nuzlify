import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, enqueue, listPending } from '../db';
import { removeStoredUser, setStoredUser } from '../../services/api';
import { drainOnce } from '../syncEngine';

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

  it.each([401, 408, 429, 503])('keeps every change, in order, when the server answers %i', async (status) => {
    await enqueue({ clientOpId: 'a', type: 'ADD_GYM', gameFileId: 1, payload: {}, targetLocalId: null, dependsOn: [] });
    await enqueue({ clientOpId: 'b', type: 'ADD_GYM', gameFileId: 1, payload: {}, targetLocalId: null, dependsOn: [] });
    let calls = 0;
    await drainOnce({ runOp: async () => { calls += 1; throw { isAxiosError: true, response: { status } }; }, onDrained: () => {} });
    expect(calls).toBe(1);
    expect((await listPending()).map((op) => op.clientOpId)).toEqual(['a', 'b']);
  });

  it("never sends one person's changes as another, and still has them when they return", async () => {
    const pending = async () => (await listPending()).map((op) => op.clientOpId);
    setStoredUser({ id: 1 });
    await enqueue({ clientOpId: 'ash', type: 'ADD_GYM', gameFileId: 1, payload: {}, targetLocalId: null, dependsOn: [] });
    removeStoredUser();
    expect(await pending()).toEqual([]);
    setStoredUser({ id: 2 });
    expect(await pending()).toEqual([]);
    setStoredUser({ id: 1 });
    expect(await pending()).toEqual(['ash']);
    removeStoredUser();
  });
});
