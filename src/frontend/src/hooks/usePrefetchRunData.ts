/**
 * Prefetch every run page's data as soon as a game file is selected, so a
 * user who loads a run online and then goes offline can open /team, /routes,
 * /gyms, and /trainers without ever having visited them. The queries land in
 * the React Query cache under the same keys the pages use, which also means
 * they're picked up by the IndexedDB persister and survive reloads offline.
 *
 * `prefetchQuery` respects staleTime, so re-mounts within 5 minutes are free;
 * failures are swallowed (offline selection just skips the warm-up).
 */
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useGameFile } from '../contexts/GameFileContext';
import { queryKeys } from './queryKeys';
import {
  getPokemon,
  getPartyPokemon,
  getStoredPokemon,
  getFaintedPokemon,
  getTeamSynergy,
  getOwnedEvolutionFamilies,
  getPokemonInfoByName,
} from '../services/pokemonService';
import { getPokemonSpritePath } from '../utils/pokemonSprites';
import { getRouteProgress, getUpcomingRoutes } from '../services/routeService';
import { getGymProgress, getUpcomingGyms, getVersionGyms } from '../services/gymService';
import { getTrainersByGame } from '../services/trainerService';
import { getVersion } from '../services/versionService';
import { fetchMoveDetailsCached } from '../utils/moveDetailsCache';
import { speciesScope } from '../utils/speciesScope';
import type { Trainer } from '../types/trainer';

export function usePrefetchRunData(): void {
  const queryClient = useQueryClient();
  const { currentGameFile } = useGameFile();
  const gameFileId = currentGameFile?.id ?? null;
  const gameName = currentGameFile?.game_name ?? null;
  const variant = currentGameFile?.romhack_variant ?? null;

  useEffect(() => {
    if (!gameFileId || !gameName) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) return; // nothing to warm offline

    const gid = gameFileId;
    const species = speciesScope({ game_name: gameName, romhack_variant: variant });

    // Critical prefetches: data the user sees immediately (dashboard, team)
    const criticalPrefetches: Array<Promise<unknown>> = [
      // /team
      queryClient.prefetchQuery({ queryKey: queryKeys.partyPokemon(gid), queryFn: () => getPartyPokemon(gid) }),
      queryClient.prefetchQuery({ queryKey: queryKeys.storedPokemon(gid), queryFn: () => getStoredPokemon(gid) }),
      queryClient.prefetchQuery({ queryKey: queryKeys.faintedPokemon(gid), queryFn: () => getFaintedPokemon(gid) }),
      queryClient.prefetchQuery({ queryKey: queryKeys.teamSynergy(gid), queryFn: () => getTeamSynergy(gid) }),
      // /routes
      queryClient.prefetchQuery({ queryKey: queryKeys.pokemon(gid), queryFn: () => getPokemon(gid) }),
      queryClient.prefetchQuery({ queryKey: queryKeys.routeProgress(gid), queryFn: () => getRouteProgress(gid) }),
      queryClient.prefetchQuery({ queryKey: queryKeys.upcomingRoutes(gid), queryFn: () => getUpcomingRoutes(gid) }),
      // /gyms
      queryClient.prefetchQuery({ queryKey: queryKeys.gymProgress(gid), queryFn: () => getGymProgress(gid) }),
      queryClient.prefetchQuery({ queryKey: queryKeys.upcomingGyms(gid), queryFn: () => getUpcomingGyms(gid) }),
      queryClient.prefetchQuery({ queryKey: queryKeys.versionGyms(gameName), queryFn: () => getVersionGyms(gameName) }),
      // shared reference
      queryClient.prefetchQuery({ queryKey: queryKeys.version(gameName), queryFn: () => getVersion(gameName) }),
    ];
    void Promise.allSettled(criticalPrefetches);

    // Deferred prefetches: heavy data the user won't need immediately
    // Yield to the main thread first so the dashboard renders without competing
    // with trainers (100+ rows) + move details (300-500 moves) + evolution
    // family species info. requestIdleCallback fires when the browser is idle;
    // the 8s timeout ensures it still runs on busy pages.
    const scheduleDeferred = (fn: () => void) => {
      if (typeof requestIdleCallback === 'function') {
        return requestIdleCallback(fn, { timeout: 8000 });
      }
      return setTimeout(fn, 2000) as unknown as number;
    };

    const deferredId = scheduleDeferred(() => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;

      const deferredPrefetches: Array<Promise<unknown>> = [
        // Owned evolution families — warm pokédex info + sprites for offline evolving
        queryClient
          .prefetchQuery({
            queryKey: queryKeys.ownedEvolutionFamilies(gid),
            queryFn: () => getOwnedEvolutionFamilies(gid),
          })
          .then(async () => {
            const names = queryClient.getQueryData<string[]>(queryKeys.ownedEvolutionFamilies(gid)) ?? [];
            const BATCH_SIZE = 5;
            for (let i = 0; i < names.length; i += BATCH_SIZE) {
              const batch = names.slice(i, i + BATCH_SIZE);
              await Promise.allSettled(
                batch.map((name) => {
                  const lower = name.toLowerCase();
                  const img = new Image();
                  img.src = getPokemonSpritePath(lower);
                  return queryClient.prefetchQuery({
                    queryKey: queryKeys.pokemonInfoByName(lower, species.key),
                    queryFn: () => getPokemonInfoByName(lower, species.query),
                  });
                }),
              );
            }
          }),
        // /trainers — after the roster loads, seed the per-move detail cache
        queryClient
          .prefetchQuery({ queryKey: queryKeys.trainers(gameName), queryFn: () => getTrainersByGame(gameName) })
          .then(() => {
            const trainers = queryClient.getQueryData<Trainer[]>(queryKeys.trainers(gameName));
            if (!trainers) return;
            const moveNames = trainers.flatMap((t) =>
              t.pokemon.flatMap((p) => p.moves ?? []),
            );
            return fetchMoveDetailsCached(queryClient, moveNames).then(() => undefined);
          }),
      ];
      void Promise.allSettled(deferredPrefetches);
    });

    return () => {
      if (typeof cancelIdleCallback === 'function') {
        cancelIdleCallback(deferredId);
      } else {
        clearTimeout(deferredId);
      }
    };
  }, [queryClient, gameFileId, gameName, variant]);
}
