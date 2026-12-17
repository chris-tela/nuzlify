import type { QueryClient } from '@tanstack/react-query';
import { listPending, markStatus, incrementRetry, remove, db, countPending } from './db';
import type { Operation } from './operations';
import { setIdMapping, resolveId, isTempId } from './idMap';
import { isNetworkError } from './offlineCapable';
import { syncStatus } from './syncStatus';
import { queryKeys } from '../hooks/queryKeys';
import {
  addPokemon, updatePokemon, evolvePokemon, swapPokemon, removePokemon,
} from '../services/pokemonService';
import { addRouteProgress, addPokemonFromRoute } from '../services/routeService';
import { addGym } from '../services/gymService';
import type { PokemonCreate } from '../services/pokemonService';
import type { PokemonUpdate } from '../services/pokemonService';

interface SyncDeps {
  runOp: (op: Operation) => Promise<{ serverId?: number }>;
  onDrained: () => void;
}

/** Transient failures worth retrying: no response at all, or a 5xx (server
 *  restarting / deploying). A 4xx is a definitive rejection — never retried. */
function isTransientError(err: unknown): boolean {
  if (isNetworkError(err)) return true;
  const e = err as { isAxiosError?: boolean; response?: { status?: number } };
  return !!e && e.isAxiosError === true && (e.response?.status ?? 0) >= 500;
}

/** Process the outbox once, in seq order, one op at a time. */
export async function drainOnce(deps: SyncDeps): Promise<{ synced: number; failed: number }> {
  let synced = 0;
  let failed = 0;
  const pending = await listPending();
  for (const op of pending) {
    // Skip ops still waiting on an unresolved dependency.
    if (op.dependsOn.length && (await db.outbox.where('clientOpId').anyOf(op.dependsOn).count()) > 0) {
      continue;
    }
    await markStatus(op.clientOpId, 'inflight');
    try {
      const { serverId } = await deps.runOp(op);
      if (serverId != null && op.targetLocalId != null && isTempId(op.targetLocalId)) {
        await setIdMapping(op.targetLocalId, serverId);
      }
      await remove(op.clientOpId);
      synced += 1;
    } catch (err) {
      if (isTransientError(err)) {
        // Network error / 5xx: stop; keep order; retry next drain.
        await markStatus(op.clientOpId, 'pending');
        await incrementRetry(op.clientOpId);
        break;
      }
      // Definitive rejection (4xx) or an op that can't be replayed (e.g. its
      // create was dropped): retrying will never succeed. Drop it — the
      // post-drain refetch reconciles the UI with server truth.
      console.warn('[sync] dropping unsyncable op', op.type, op.clientOpId, err);
      await remove(op.clientOpId);
      failed += 1;
      continue;
    }
  }
  deps.onDrained();
  return { synced, failed };
}

interface CreatePokemonPayload {
  pokemon?: PokemonCreate;
  [key: string]: unknown;
}

interface AddPokemonFromRoutePayload {
  routeName: string;
  pokemon: PokemonCreate;
  allowOffRoute?: boolean;
}

interface UpdatePokemonPayload {
  pokemonId: number;
  update: PokemonUpdate;
}

interface EvolvePokemonPayload {
  pokemonId: number;
  evolvedPokemonName: string;
}

interface SwapPokemonPayload {
  pokemonPartyId: number;
  pokemonSwitchId: number;
}

interface RemovePokemonPayload {
  pokemonId: number;
}

interface AddRouteProgressPayload {
  route: string;
  includeParent?: boolean;
}

interface AddGymPayload {
  gymNumber: number;
}

/** Build the real op executor: resolve ids and call the matching service. */
function makeRunOp(): SyncDeps['runOp'] {
  return async (op: Operation) => {
    switch (op.type) {
      case 'CREATE_POKEMON': {
        const p = op.payload as CreatePokemonPayload;
        const pokemon = (p.pokemon ?? (p as unknown as PokemonCreate));
        const mon = await addPokemon(op.gameFileId, pokemon, op.clientOpId);
        return { serverId: mon.id };
      }
      case 'ADD_POKEMON_FROM_ROUTE': {
        const p = op.payload as AddPokemonFromRoutePayload;
        const mon = await addPokemonFromRoute(
          op.gameFileId,
          p.routeName,
          p.pokemon,
          p.allowOffRoute ?? false,
          op.clientOpId,
        );
        return { serverId: mon.id };
      }
      case 'UPDATE_POKEMON': {
        const p = op.payload as UpdatePokemonPayload;
        await updatePokemon(op.gameFileId, await resolveId(p.pokemonId), p.update);
        return {};
      }
      case 'EVOLVE_POKEMON': {
        const p = op.payload as EvolvePokemonPayload;
        await evolvePokemon(op.gameFileId, await resolveId(p.pokemonId), p.evolvedPokemonName);
        return {};
      }
      case 'SWAP_POKEMON': {
        const p = op.payload as SwapPokemonPayload;
        await swapPokemon(
          op.gameFileId,
          await resolveId(p.pokemonPartyId),
          await resolveId(p.pokemonSwitchId),
        );
        return {};
      }
      case 'REMOVE_POKEMON': {
        const p = op.payload as RemovePokemonPayload;
        await removePokemon(op.gameFileId, await resolveId(p.pokemonId));
        return {};
      }
      case 'ADD_ROUTE_PROGRESS': {
        const p = op.payload as AddRouteProgressPayload;
        await addRouteProgress(op.gameFileId, p.route, p.includeParent ?? false);
        return {};
      }
      case 'ADD_GYM': {
        const p = op.payload as AddGymPayload;
        await addGym(op.gameFileId, p.gymNumber);
        return {};
      }
      default: {
        const _exhaustive: never = op.type;
        throw new Error(`Unhandled operation type: ${String(_exhaustive)}`);
      }
    }
  };
}

let started = false;
let draining = false;
let drainFn: (() => Promise<void>) | null = null;

export function startSyncEngine(queryClient: QueryClient): void {
  if (started) return;
  started = true;
  const runOp = makeRunOp();

  const drain = async () => {
    if (draining || !navigator.onLine) return;
    draining = true;
    syncStatus.setSyncing(true);
    try {
      const affected = new Set((await listPending()).map((o) => o.gameFileId));
      const res = await drainOnce({ runOp, onDrained: () => {} });
      if (res.synced > 0) {
        for (const gid of affected) {
          queryClient.invalidateQueries({ queryKey: queryKeys.pokemon(gid), exact: true });
          queryClient.invalidateQueries({ queryKey: queryKeys.partyPokemon(gid), exact: true });
          queryClient.invalidateQueries({ queryKey: queryKeys.storedPokemon(gid), exact: true });
          queryClient.invalidateQueries({ queryKey: queryKeys.faintedPokemon(gid), exact: true });
          queryClient.invalidateQueries({ queryKey: queryKeys.teamSynergy(gid), exact: true });
          queryClient.invalidateQueries({ queryKey: queryKeys.routes(gid) });
          queryClient.invalidateQueries({ queryKey: ['gyms', gid] });
        }
      }
    } finally {
      draining = false;
      await syncStatus.refreshCounts();
      syncStatus.setSyncing(false);
    }
  };

  drainFn = drain;

  window.addEventListener('online', drain);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') drain();
  });
  setInterval(() => {
    void countPending().then((n: number) => {
      if (n > 0) void drain();
    });
  }, 60_000);
  // Purge ops stuck in 'failed' from older builds (they were kept forever
  // with no way to review them), then publish accurate counts.
  void db.outbox.where('status').equals('failed').delete()
    .then(() => syncStatus.refreshCounts());
}

/** Call once after auth hydration confirms a valid session. */
export function notifyAuthReady(): void {
  if (drainFn) void drainFn();
}
