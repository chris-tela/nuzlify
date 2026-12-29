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
  /** Whose change this is. Missing on ones queued by older versions. */
  userId?: number;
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
