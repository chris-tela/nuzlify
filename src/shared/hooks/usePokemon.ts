import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getPokemon,
  getPartyPokemon,
  getStoredPokemon,
  getFaintedPokemon,
  getPokemonInfo,
  getPokemonInfoByName,
  searchPokemon,
  addPokemon,
  updatePokemon,
  evolvePokemon,
  swapPokemon,
  removePokemon,
  getTeamSynergy,
  getStarters,
  getOwnedEvolutionFamilies,
  getOwnedFamilyMap,
} from '../services/pokemonService';
import { platform } from '../platform';
import { queryKeys } from './queryKeys';
import { useOpenRun } from '../contexts/GameFileContext';
import { speciesScope } from '../utils/speciesScope';
import type { PokemonCreate, PokemonUpdate } from '../services/pokemonService';
import type { Pokemon, BasePokemon } from '../types';
import { runOfflineCapable } from '../offline/offlineCapable';
import { enqueue, dependencyFor } from '../offline/outbox';
import { nextTempId } from '../offline/idMap';
import { applyCatch, applyStatusChange, applyEvolve } from '../offline/patchers';

const POKEMON_STALE_TIME = 5 * 60 * 1000; // 5 minutes

export const usePokemon = (gameFileId: number | null) => {
  return useQuery({
    queryKey: gameFileId ? queryKeys.pokemon(gameFileId) : ['pokemon', 'disabled'],
    queryFn: () => getPokemon(gameFileId!),
    enabled: !!gameFileId,
    staleTime: POKEMON_STALE_TIME,
  });
};

export const usePartyPokemon = (gameFileId: number | null) => {
  return useQuery({
    queryKey: gameFileId ? queryKeys.partyPokemon(gameFileId) : ['pokemon', 'party', 'disabled'],
    queryFn: () => getPartyPokemon(gameFileId!),
    enabled: !!gameFileId,
    staleTime: POKEMON_STALE_TIME,
  });
};

export const useStoredPokemon = (gameFileId: number | null) => {
  return useQuery({
    queryKey: gameFileId ? queryKeys.storedPokemon(gameFileId) : ['pokemon', 'stored', 'disabled'],
    queryFn: () => getStoredPokemon(gameFileId!),
    enabled: !!gameFileId,
    staleTime: POKEMON_STALE_TIME,
  });
};

export const useFaintedPokemon = (gameFileId: number | null) => {
  return useQuery({
    queryKey: gameFileId ? queryKeys.faintedPokemon(gameFileId) : ['pokemon', 'fainted', 'disabled'],
    queryFn: () => getFaintedPokemon(gameFileId!),
    enabled: !!gameFileId,
    staleTime: POKEMON_STALE_TIME,
  });
};

export const useTeamSynergy = (gameFileId: number | null) => {
  return useQuery({
    queryKey: gameFileId ? queryKeys.teamSynergy(gameFileId) : ['pokemon', 'team-synergy', 'disabled'],
    queryFn: () => getTeamSynergy(gameFileId!),
    enabled: !!gameFileId,
    staleTime: POKEMON_STALE_TIME,
  });
};

export const useOwnedEvolutionFamilies = (gameFileId: number | null) => {
  return useQuery({
    queryKey: gameFileId
      ? queryKeys.ownedEvolutionFamilies(gameFileId)
      : ['pokemon', 'evolution-families', 'disabled'],
    queryFn: () => getOwnedEvolutionFamilies(gameFileId!),
    enabled: !!gameFileId,
  });
};

export const useOwnedFamilyMap = (gameFileId: number | null) => {
  return useQuery({
    queryKey: gameFileId
      ? queryKeys.ownedFamilyMap(gameFileId)
      : ['pokemon', 'evolution-families', 'by-owned', 'disabled'],
    queryFn: () => getOwnedFamilyMap(gameFileId!),
    enabled: !!gameFileId,
  });
};

export const usePokemonInfo = (pokeId: number | null) => {
  const { query: gameQuery, key } = speciesScope(useOpenRun());
  return useQuery({
    queryKey: pokeId ? queryKeys.pokemonInfo(pokeId, key) : ['pokemon', 'info', 'disabled'],
    queryFn: () => getPokemonInfo(pokeId!, gameQuery),
    enabled: !!pokeId,
  });
};

/** `official` ignores the open run, for pages about another game (the guides). */
export const usePokemonInfoByName = (pokemonName: string | null, { official = false } = {}) => {
  const run = useOpenRun();
  const { query: gameQuery, key } = speciesScope(official ? null : run);
  return useQuery({
    queryKey: pokemonName ? queryKeys.pokemonInfoByName(pokemonName, key) : ['pokemon', 'info', 'name', 'disabled'],
    queryFn: () => getPokemonInfoByName(pokemonName!, gameQuery),
    enabled: !!pokemonName,
  });
};

export const useSearchPokemon = (query: string | null, limit: number = 10) => {
  const { query: gameQuery, key } = speciesScope(useOpenRun());
  return useQuery({
    queryKey: query ? ['pokemon', 'search', query, limit, ...key] : ['pokemon', 'search', 'disabled'],
    queryFn: () => searchPokemon(query!, limit, gameQuery),
    enabled: !!query && query.length >= 1,
    staleTime: 30000, // Cache for 30 seconds
  });
};

export const useVersionStarters = (versionName: string | null) => {
  return useQuery({
    queryKey: versionName ? queryKeys.versionStarters(versionName) : ['starters', 'disabled'],
    queryFn: () => getStarters(versionName!),
    enabled: !!versionName,
  });
};

function invalidatePokemonLists(queryClient: ReturnType<typeof useQueryClient>, gid: number) {
  queryClient.invalidateQueries({ queryKey: queryKeys.pokemon(gid), exact: true });
  queryClient.invalidateQueries({ queryKey: queryKeys.partyPokemon(gid), exact: true });
  queryClient.invalidateQueries({ queryKey: queryKeys.storedPokemon(gid), exact: true });
  queryClient.invalidateQueries({ queryKey: queryKeys.faintedPokemon(gid), exact: true });
  queryClient.invalidateQueries({ queryKey: queryKeys.teamSynergy(gid), exact: true });
}

export const useAddPokemon = (gameFileId: number | null) => {
  const queryClient = useQueryClient();

  return useMutation({
    // displayName/displayTypes are UI-only: they let the offline optimistic
    // card render a real name, sprite, and type badges. Stripped before send.
    mutationFn: (input: PokemonCreate & { displayName?: string; displayTypes?: string[] }) => {
      const { displayName, displayTypes, ...pokemon } = input;
      const gid = gameFileId!;
      const tempId = nextTempId();
      const clientOpId = platform().randomUUID();
      return runOfflineCapable<Pokemon>({
        online: () => addPokemon(gid, pokemon),
        enqueueOp: async () => {
          await enqueue({
            clientOpId,
            type: 'CREATE_POKEMON',
            gameFileId: gid,
            payload: { pokemon },
            targetLocalId: tempId,
            dependsOn: [],
          });
          // Optimistically place the new mon into the caches under its temp id.
          const optimistic = {
            id: tempId,
            poke_id: pokemon.poke_id,
            name: displayName ?? '',
            nickname: pokemon.nickname ?? null,
            level: pokemon.level,
            status: (pokemon.status as Pokemon['status']) ?? 'Party',
            types: displayTypes ?? [],
            caught_on: pokemon.caught_on ?? null,
          } as unknown as Pokemon;
          const lists = {
            pokemon: queryClient.getQueryData<Pokemon[]>(queryKeys.pokemon(gid)) ?? [],
            party: queryClient.getQueryData<Pokemon[]>(queryKeys.partyPokemon(gid)) ?? [],
            stored: queryClient.getQueryData<Pokemon[]>(queryKeys.storedPokemon(gid)) ?? [],
          };
          const next = applyCatch(lists, optimistic);
          queryClient.setQueryData(queryKeys.pokemon(gid), next.pokemon);
          queryClient.setQueryData(queryKeys.partyPokemon(gid), next.party);
          queryClient.setQueryData(queryKeys.storedPokemon(gid), next.stored);
        },
        offlineResult: () => ({ id: tempId } as unknown as Pokemon),
      });
    },
    onSuccess: () => {
      if (gameFileId && platform().isOnline()) {
        invalidatePokemonLists(queryClient, gameFileId);
      }
    },
  });
};

export const useUpdatePokemon = (gameFileId: number | null) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ pokemonId, update }: { pokemonId: number; update: PokemonUpdate }) => {
      const gid = gameFileId!;
      return runOfflineCapable<Pokemon>({
        online: () => updatePokemon(gid, pokemonId, update),
        enqueueOp: async () => {
          await enqueue({
            clientOpId: platform().randomUUID(),
            type: 'UPDATE_POKEMON',
            gameFileId: gid,
            payload: { pokemonId, update },
            targetLocalId: null,
            dependsOn: await dependencyFor(pokemonId),
          });
          // Merge every edited field into the cached lists so the edit is
          // visible immediately offline (null means "no change", matching the
          // backend's partial-update semantics).
          const fields: Partial<Pokemon> = {};
          if (update.nickname != null) fields.nickname = update.nickname;
          if (update.level != null) fields.level = update.level;
          if (update.nature != null) fields.nature = update.nature as Pokemon['nature'];
          if (update.ability != null) fields.ability = update.ability;
          if (update.moves != null) fields.moves = update.moves;
          if (Object.keys(fields).length > 0) {
            for (const key of [
              queryKeys.pokemon(gid),
              queryKeys.partyPokemon(gid),
              queryKeys.storedPokemon(gid),
              queryKeys.faintedPokemon(gid),
            ]) {
              const arr = queryClient.getQueryData<Pokemon[]>(key);
              if (arr) {
                queryClient.setQueryData(
                  key,
                  arr.map((m) => (m.id === pokemonId ? { ...m, ...fields } : m)),
                );
              }
            }
          }
          // If this update changes status, mirror the move across the
          // party/stored/fainted lists so the UI reflects it immediately.
          if (update.status) {
            const lists = {
              party: queryClient.getQueryData<Pokemon[]>(queryKeys.partyPokemon(gid)) ?? [],
              stored: queryClient.getQueryData<Pokemon[]>(queryKeys.storedPokemon(gid)) ?? [],
              fainted: queryClient.getQueryData<Pokemon[]>(queryKeys.faintedPokemon(gid)) ?? [],
            };
            const next = applyStatusChange(lists, pokemonId, update.status);
            queryClient.setQueryData(queryKeys.partyPokemon(gid), next.party);
            queryClient.setQueryData(queryKeys.storedPokemon(gid), next.stored);
            queryClient.setQueryData(queryKeys.faintedPokemon(gid), next.fainted);
            // Also reflect the status change in the top-level pokemon(gid) list
            // so consumers reading usePokemon(gid) (e.g. DashboardPage) don't
            // show a stale status while offline.
            const status = update.status;
            const pokemonList = queryClient.getQueryData<Pokemon[]>(queryKeys.pokemon(gid)) ?? [];
            queryClient.setQueryData(
              queryKeys.pokemon(gid),
              pokemonList.map((m) => (m.id === pokemonId ? { ...m, status: status as Pokemon['status'] } : m)),
            );
          }
        },
        offlineResult: () => ({ id: pokemonId } as unknown as Pokemon),
      });
    },
    onSuccess: () => {
      if (gameFileId && platform().isOnline()) {
        invalidatePokemonLists(queryClient, gameFileId);
      }
    },
  });
};

/** Update when `gameFileId` comes from the Pokemon row (e.g. damage calculator) — avoids stale context. */
export const useUpdatePokemonInGameFile = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      gameFileId,
      pokemonId,
      update,
    }: {
      gameFileId: number;
      pokemonId: number;
      update: PokemonUpdate;
    }) => updatePokemon(gameFileId, pokemonId, update),
    onSuccess: (_data, variables) => {
      invalidatePokemonLists(queryClient, variables.gameFileId);
    },
  });
};

export const useEvolvePokemon = (gameFileId: number | null) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ pokemonId, evolvedPokemonName }: { pokemonId: number; evolvedPokemonName: string }) => {
      const gid = gameFileId!;
      return runOfflineCapable<Pokemon>({
        online: () => evolvePokemon(gid, pokemonId, evolvedPokemonName),
        enqueueOp: async () => {
          await enqueue({
            clientOpId: platform().randomUUID(),
            type: 'EVOLVE_POKEMON',
            gameFileId: gid,
            payload: { pokemonId, evolvedPokemonName },
            targetLocalId: null,
            dependsOn: await dependencyFor(pokemonId),
          });
          // Look up the evolved species' types from the pokedex-by-name
          // cache (see usePokemonInfoByName); fall back to [] and let the
          // eventual refetch fill it in.
          const info = queryClient.getQueryData<BasePokemon>([
            'pokemon',
            'info',
            'name',
            evolvedPokemonName,
          ]);
          const lists = {
            pokemon: queryClient.getQueryData<Pokemon[]>(queryKeys.pokemon(gid)) ?? [],
            party: queryClient.getQueryData<Pokemon[]>(queryKeys.partyPokemon(gid)) ?? [],
            stored: queryClient.getQueryData<Pokemon[]>(queryKeys.storedPokemon(gid)) ?? [],
          };
          const next = applyEvolve(lists, pokemonId, evolvedPokemonName, info?.types ?? []);
          queryClient.setQueryData(queryKeys.pokemon(gid), next.pokemon);
          queryClient.setQueryData(queryKeys.partyPokemon(gid), next.party);
          queryClient.setQueryData(queryKeys.storedPokemon(gid), next.stored);
        },
        offlineResult: () => ({ id: pokemonId } as unknown as Pokemon),
      });
    },
    onSuccess: () => {
      if (gameFileId && platform().isOnline()) {
        invalidatePokemonLists(queryClient, gameFileId);
      }
    },
  });
};

export const useSwapPokemon = (gameFileId: number | null) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ pokemonPartyId, pokemonSwitchId }: { pokemonPartyId: number; pokemonSwitchId: number }) => {
      const gid = gameFileId!;
      return runOfflineCapable<unknown>({
        online: () => swapPokemon(gid, pokemonPartyId, pokemonSwitchId),
        enqueueOp: async () => {
          const [depsA, depsB] = await Promise.all([
            dependencyFor(pokemonPartyId),
            dependencyFor(pokemonSwitchId),
          ]);
          await enqueue({
            clientOpId: platform().randomUUID(),
            type: 'SWAP_POKEMON',
            gameFileId: gid,
            payload: { pokemonPartyId, pokemonSwitchId },
            targetLocalId: null,
            dependsOn: Array.from(new Set([...depsA, ...depsB])),
          });
          // Optimistically swap the two mons' status between party/stored.
          const lists = {
            party: queryClient.getQueryData<Pokemon[]>(queryKeys.partyPokemon(gid)) ?? [],
            stored: queryClient.getQueryData<Pokemon[]>(queryKeys.storedPokemon(gid)) ?? [],
            fainted: queryClient.getQueryData<Pokemon[]>(queryKeys.faintedPokemon(gid)) ?? [],
          };
          const afterFirst = applyStatusChange(lists, pokemonPartyId, 'Stored');
          const afterSecond = applyStatusChange(afterFirst, pokemonSwitchId, 'Party');
          queryClient.setQueryData(queryKeys.partyPokemon(gid), afterSecond.party);
          queryClient.setQueryData(queryKeys.storedPokemon(gid), afterSecond.stored);
          queryClient.setQueryData(queryKeys.faintedPokemon(gid), afterSecond.fainted);
          // Also reflect both status changes in the top-level pokemon(gid) list.
          const pokemonList = queryClient.getQueryData<Pokemon[]>(queryKeys.pokemon(gid)) ?? [];
          queryClient.setQueryData(
            queryKeys.pokemon(gid),
            pokemonList.map((m) => {
              if (m.id === pokemonPartyId) return { ...m, status: 'Stored' as Pokemon['status'] };
              if (m.id === pokemonSwitchId) return { ...m, status: 'Party' as Pokemon['status'] };
              return m;
            }),
          );
        },
        offlineResult: () => ({ message: 'queued' }),
      });
    },
    onSuccess: () => {
      if (gameFileId && platform().isOnline()) {
        invalidatePokemonLists(queryClient, gameFileId);
      }
    },
  });
};

export const useRemovePokemon = (gameFileId: number | null) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (pokemonId: number) => {
      const gid = gameFileId!;
      return runOfflineCapable<{ message: string }>({
        online: () => removePokemon(gid, pokemonId),
        enqueueOp: async () => {
          await enqueue({
            clientOpId: platform().randomUUID(),
            type: 'REMOVE_POKEMON',
            gameFileId: gid,
            payload: { pokemonId },
            targetLocalId: null,
            dependsOn: await dependencyFor(pokemonId),
          });
          // Optimistically remove the mon from every list it might be in.
          const without = (arr: Pokemon[] | undefined) => (arr ?? []).filter((m) => m.id !== pokemonId);
          queryClient.setQueryData(queryKeys.pokemon(gid), without(queryClient.getQueryData<Pokemon[]>(queryKeys.pokemon(gid))));
          queryClient.setQueryData(queryKeys.partyPokemon(gid), without(queryClient.getQueryData<Pokemon[]>(queryKeys.partyPokemon(gid))));
          queryClient.setQueryData(queryKeys.storedPokemon(gid), without(queryClient.getQueryData<Pokemon[]>(queryKeys.storedPokemon(gid))));
          queryClient.setQueryData(queryKeys.faintedPokemon(gid), without(queryClient.getQueryData<Pokemon[]>(queryKeys.faintedPokemon(gid))));
        },
        offlineResult: () => ({ message: 'queued' }),
      });
    },
    onSuccess: () => {
      if (gameFileId && platform().isOnline()) {
        invalidatePokemonLists(queryClient, gameFileId);
      }
    },
  });
};

