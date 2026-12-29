import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getRoutes,
  getRouteProgress,
  getUpcomingRoutes,
  getRouteEncounters,
  addRouteProgress,
  addPokemonFromRoute,
  getDerivedRoutes,
  getPokemonRouteIndex,
} from '../services/routeService';
import { platform } from '../platform';
import { queryKeys } from './queryKeys';
import { retryOn429 } from '../services/rateLimit';
import { getErrorStatus } from '../utils/errorHandler';
import type { PokemonCreate } from '../services/pokemonService';
import type { Pokemon, BasePokemon } from '../types';
import { useVersion } from './useVersions';
import { useOpenRun } from '../contexts/GameFileContext';
import { speciesScope } from '../utils/speciesScope';
import { runOfflineCapable } from '../offline/offlineCapable';
import { enqueue } from '../offline/outbox';
import { nextTempId } from '../offline/idMap';
import { applyCatch } from '../offline/patchers';

export const useRoutes = (gameFileId: number | null) => {
  return useQuery({
    queryKey: gameFileId ? queryKeys.routes(gameFileId) : ['routes', 'disabled'],
    queryFn: () => getRoutes(gameFileId!),
    enabled: !!gameFileId,
  });
};

export const useRouteProgress = (gameFileId: number | null) => {
  return useQuery({
    queryKey: gameFileId ? queryKeys.routeProgress(gameFileId) : ['routes', 'progress', 'disabled'],
    queryFn: () => getRouteProgress(gameFileId!),
    enabled: !!gameFileId,
  });
};

export const useUpcomingRoutes = (gameFileId: number | null) => {
  return useQuery({
    queryKey: gameFileId ? queryKeys.upcomingRoutes(gameFileId) : ['routes', 'upcoming', 'disabled'],
    queryFn: () => getUpcomingRoutes(gameFileId!),
    enabled: !!gameFileId,
  });
};

export const useRouteEncounters = (route: string | number | null, gameName: string | null) => {
  const { data: version, isLoading: isLoadingVersion } = useVersion(gameName);
  
  return useQuery({
    queryKey: route && version ? queryKeys.routeEncounters(version.version_id, route) : ['routes', 'encounters', 'disabled'],
    queryFn: async () => {
      if (!version) {
        throw new Error('Version not found');
      }
      try {
        return await getRouteEncounters(version.version_id, route!);
      } catch (error) {
        // Some routes (gyms, special locations) have no encounter data and 404
        if (getErrorStatus(error) === 404) {
          return { route: route as string, data: [], route_id: null as number | null };
        }
        throw error;
      }
    },
    enabled: !!route && !!version && !isLoadingVersion,
    retry: retryOn429(0), // Don't retry 404s; only wait out a short 429
  });
};

/**
 * Pokemon found on each route of the game, for filtering routes by Pokemon.
 * Only fetched once the filter is used (`enabled`). Encounter tables are static
 * per version, so the result never goes stale.
 */
export const usePokemonRouteIndex = (versionId: number | null, enabled: boolean) => {
  return useQuery({
    queryKey: versionId ? queryKeys.pokemonRouteIndex(versionId) : ['routes', 'pokemon-index', 'disabled'],
    queryFn: () => getPokemonRouteIndex(versionId!),
    enabled: !!versionId && enabled,
    staleTime: Infinity,
  });
};

/**
 * Optimistically move a route from the "upcoming" list into the "encountered"
 * list in the React Query cache, without waiting for the network. Returns a
 * snapshot for rollback on error. Shared by the mark-as-seen and
 * catch-a-Pokemon mutations so both feel instant.
 */
const optimisticallyEncounterRoute = async (
  queryClient: ReturnType<typeof useQueryClient>,
  gameFileId: number,
  route: string
) => {
  const progressKey = queryKeys.routeProgress(gameFileId);
  const upcomingKey = queryKeys.upcomingRoutes(gameFileId);

  // Cancel in-flight refetches so they can't clobber the optimistic write.
  await queryClient.cancelQueries({ queryKey: progressKey });
  await queryClient.cancelQueries({ queryKey: upcomingKey });

  const prevProgress = queryClient.getQueryData<string[]>(progressKey);
  const prevUpcoming = queryClient.getQueryData<string[]>(upcomingKey);

  queryClient.setQueryData<string[]>(progressKey, (old = []) =>
    old.includes(route) ? old : [...old, route]
  );
  queryClient.setQueryData<string[]>(upcomingKey, (old = []) =>
    old.filter((r) => r !== route)
  );

  return { prevProgress, prevUpcoming, progressKey, upcomingKey };
};

type EncounterRouteContext = Awaited<ReturnType<typeof optimisticallyEncounterRoute>>;

const rollbackEncounterRoute = (
  queryClient: ReturnType<typeof useQueryClient>,
  context: EncounterRouteContext | undefined
) => {
  if (!context) return;
  if (context.prevProgress !== undefined) {
    queryClient.setQueryData(context.progressKey, context.prevProgress);
  }
  if (context.prevUpcoming !== undefined) {
    queryClient.setQueryData(context.upcomingKey, context.prevUpcoming);
  }
};

export const useAddRouteProgress = (gameFileId: number | null) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ route, includeParent }: { route: string; includeParent?: boolean }) => {
      const gid = gameFileId!;
      return runOfflineCapable<unknown>({
        online: () => addRouteProgress(gid, route, includeParent || false),
        enqueueOp: async () => {
          await enqueue({
            clientOpId: platform().randomUUID(),
            type: 'ADD_ROUTE_PROGRESS',
            gameFileId: gid,
            payload: { route, includeParent: includeParent || false },
            targetLocalId: null,
            dependsOn: [],
          });
        },
        offlineResult: () => ({ message: 'queued', route_progress: [] }),
      });
    },
    onMutate: async ({ route }) => {
      if (!gameFileId) return undefined;
      return optimisticallyEncounterRoute(queryClient, gameFileId, route);
    },
    onError: (_err, _vars, context) => {
      rollbackEncounterRoute(queryClient, context);
    },
    onSettled: () => {
      // Reconcile with the server (e.g. newly revealed/derived routes) in the
      // background. Existing data stays on screen, so there's no flash.
      if (gameFileId && platform().isOnline()) {
        queryClient.invalidateQueries({ queryKey: queryKeys.routes(gameFileId) });
      }
    },
  });
};

export const useAddPokemonFromRoute = (gameFileId: number | null) => {
  const queryClient = useQueryClient();
  const species = speciesScope(useOpenRun());

  return useMutation({
    // pokemonName is UI-only: it lets the offline optimistic card render a
    // real name and sprite instead of a blank entry. Not sent to the API.
    mutationFn: ({ routeName, pokemon, allowOffRoute, pokemonName }: { routeName: string; pokemon: PokemonCreate; allowOffRoute?: boolean; pokemonName?: string }) => {
      const gid = gameFileId!;
      const tempId = nextTempId();
      const clientOpId = platform().randomUUID();
      return runOfflineCapable<Pokemon>({
        online: () => addPokemonFromRoute(gid, routeName, pokemon, allowOffRoute || false),
        enqueueOp: async () => {
          await enqueue({
            clientOpId,
            type: 'ADD_POKEMON_FROM_ROUTE',
            gameFileId: gid,
            payload: { routeName, pokemon, allowOffRoute: allowOffRoute || false },
            targetLocalId: tempId,
            dependsOn: [],
          });
          // Optimistically place the caught mon into the caches under its temp
          // id. Types come from the pokédex-by-name cache when it's warm.
          const displayName = (pokemonName ?? '').toLowerCase();
          const info = displayName
            ? queryClient.getQueryData<BasePokemon>(queryKeys.pokemonInfoByName(displayName, species.key))
            : undefined;
          const optimistic = {
            id: tempId,
            poke_id: pokemon.poke_id,
            name: displayName,
            nickname: pokemon.nickname ?? null,
            level: pokemon.level,
            status: (pokemon.status as Pokemon['status']) ?? 'Party',
            types: info?.types ?? [],
            caught_on: routeName,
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
    onMutate: async ({ routeName }) => {
      // Adding a Pokemon also moves its route to "encountered" server-side, so
      // reflect that instantly in the cache alongside the mark-as-seen path.
      if (!gameFileId) return undefined;
      return optimisticallyEncounterRoute(queryClient, gameFileId, routeName);
    },
    onError: (_err, _vars, context) => {
      rollbackEncounterRoute(queryClient, context);
    },
    onSettled: () => {
      if (gameFileId && platform().isOnline()) {
        queryClient.invalidateQueries({ queryKey: queryKeys.pokemon(gameFileId), exact: true });
        queryClient.invalidateQueries({ queryKey: queryKeys.partyPokemon(gameFileId), exact: true });
        queryClient.invalidateQueries({ queryKey: queryKeys.storedPokemon(gameFileId), exact: true });
        queryClient.invalidateQueries({ queryKey: queryKeys.faintedPokemon(gameFileId), exact: true });
        queryClient.invalidateQueries({ queryKey: queryKeys.teamSynergy(gameFileId), exact: true });
        queryClient.invalidateQueries({ queryKey: queryKeys.routes(gameFileId) });
      }
    },
  });
};

export const useDerivedRoutes = (gameFileId: number | null, routeName: string | null) => {
  return useQuery({
    queryKey: gameFileId && routeName ? ['derivedRoutes', gameFileId, routeName] : ['derivedRoutes', 'disabled'],
    queryFn: () => getDerivedRoutes(gameFileId!, routeName!),
    enabled: !!gameFileId && !!routeName,
  });
};

