/** Keeping a run's cached Pokemon lists right after a change. */
import type { QueryClient } from '@tanstack/react-query';
import { applyCatch } from '../offline/patchers';
import type { Pokemon } from '../types';
import { queryKeys } from './queryKeys';

/** After a change reached the server: refetch the lists, and the stats and "owned" labels that follow from them. */
export function refreshPokemonLists(queryClient: QueryClient, gid: number): void {
  for (const queryKey of [
    queryKeys.pokemon(gid),
    queryKeys.partyPokemon(gid),
    queryKeys.storedPokemon(gid),
    queryKeys.faintedPokemon(gid),
    queryKeys.teamSynergy(gid),
  ]) {
    void queryClient.invalidateQueries({ queryKey, exact: true });
  }
  void queryClient.invalidateQueries({ queryKey: ['pokemon', gid, 'stats'] });
  void queryClient.invalidateQueries({ queryKey: queryKeys.ownedEvolutionFamilies(gid) });
}

/** Show a catch made offline in every cached list. */
export function showCatch(queryClient: QueryClient, gid: number, mon: Pokemon): void {
  const cached = (key: readonly unknown[]) => queryClient.getQueryData<Pokemon[]>(key) ?? [];
  const next = applyCatch(
    {
      pokemon: cached(queryKeys.pokemon(gid)),
      party: cached(queryKeys.partyPokemon(gid)),
      stored: cached(queryKeys.storedPokemon(gid)),
      fainted: cached(queryKeys.faintedPokemon(gid)),
    },
    mon,
  );
  queryClient.setQueryData(queryKeys.pokemon(gid), next.pokemon);
  queryClient.setQueryData(queryKeys.partyPokemon(gid), next.party);
  queryClient.setQueryData(queryKeys.storedPokemon(gid), next.stored);
  queryClient.setQueryData(queryKeys.faintedPokemon(gid), next.fainted);
}
