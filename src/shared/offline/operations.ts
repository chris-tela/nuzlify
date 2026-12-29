export type OperationType =
  | 'CREATE_POKEMON'
  | 'UPDATE_POKEMON'
  | 'EVOLVE_POKEMON'
  | 'SWAP_POKEMON'
  | 'REMOVE_POKEMON'
  | 'ADD_ROUTE_PROGRESS'
  | 'ADD_POKEMON_FROM_ROUTE'
  | 'ADD_GYM';

export type OperationStatus = 'pending' | 'inflight' | 'failed';

export interface Operation {
  clientOpId: string;
  seq: number;
  type: OperationType;
  gameFileId: number;
  payload: unknown;
  /** Temp (negative) id of the entity this op creates or targets, if any. */
  targetLocalId: number | null;
  /** clientOpIds that must succeed before this op replays (e.g. create-before-update). */
  dependsOn: string[];
  createdAt: number;
  status: OperationStatus;
  retryCount: number;
}

export interface IdMapEntry {
  localId: number; // negative temp id
  serverId: number;
}

/** Where queued changes and temp-id mappings are kept: IndexedDB on the web, SQLite in the app. */
export interface OfflineStore {
  /** Every queued operation, in any order. */
  all(): Promise<Operation[]>;
  put(op: Operation): Promise<void>;
  /** Does nothing if the operation is gone. */
  update(clientOpId: string, changes: Partial<Operation>): Promise<void>;
  remove(clientOpId: string): Promise<void>;
  getServerId(localId: number): Promise<number | undefined>;
  setServerId(localId: number, serverId: number): Promise<void>;
  clear(): Promise<void>;
}
