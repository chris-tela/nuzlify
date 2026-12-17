import { db } from './db';

// Session-local decreasing counter, seeded below the current epoch so temp ids
// are effectively unique per device without coordination.
let counter = -Date.now();

export function nextTempId(): number {
  counter -= 1;
  return counter;
}

export function isTempId(id: number): boolean {
  return id < 0;
}

export async function setIdMapping(localId: number, serverId: number): Promise<void> {
  await db.idMap.put({ localId, serverId });
}

async function getMapping(localId: number): Promise<number | undefined> {
  const row = await db.idMap.get(localId);
  return row?.serverId;
}

export async function resolveId(id: number): Promise<number> {
  if (!isTempId(id)) return id;
  const mapped = await getMapping(id);
  if (mapped == null) {
    throw new Error(`No server id mapping for temp id ${id}`);
  }
  return mapped;
}
