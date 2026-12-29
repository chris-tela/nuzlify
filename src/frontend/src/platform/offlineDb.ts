import Dexie, { type Table } from 'dexie';
import type { Operation, IdMapEntry, OfflineStore } from '@nuzlify/shared/offline/operations';

class OfflineDB extends Dexie {
  outbox!: Table<Operation, string>; // keyed by clientOpId
  idMap!: Table<IdMapEntry, number>; // keyed by localId

  constructor() {
    super('nuzlocke-offline');
    this.version(1).stores({
      outbox: 'clientOpId, seq, status, gameFileId',
      idMap: 'localId',
    });
    this.version(2).stores({
      outbox: 'clientOpId, seq, status, gameFileId, targetLocalId',
      idMap: 'localId',
    });
  }
}

export const db = new OfflineDB();

export const dexieStore: OfflineStore = {
  all: () => db.outbox.toArray(),
  put: async (op) => { await db.outbox.put(op); },
  update: async (clientOpId, changes) => { await db.outbox.update(clientOpId, changes); },
  remove: (clientOpId) => db.outbox.delete(clientOpId),
  getServerId: async (localId) => (await db.idMap.get(localId))?.serverId,
  setServerId: async (localId, serverId) => { await db.idMap.put({ localId, serverId }); },
  clear: async () => { await Promise.all([db.outbox.clear(), db.idMap.clear()]); },
};
