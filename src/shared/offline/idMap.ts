import { platform } from '../platform';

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
  await platform().offlineStore.setServerId(localId, serverId);
}

export async function resolveId(id: number): Promise<number> {
  if (!isTempId(id)) return id;
  const mapped = await platform().offlineStore.getServerId(id);
  if (mapped == null) {
    throw new Error(`No server id mapping for temp id ${id}`);
  }
  return mapped;
}
