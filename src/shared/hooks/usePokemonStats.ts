import { useQuery } from '@tanstack/react-query';
import { getPokemonStats } from '../services/pokemonService';
import type { StatSpread } from '../types/pokemon';
import { queryKeys } from './queryKeys';

export const usePokemonStats = (gameFileId: number | null, pokemonId: number | null) => {
  return useQuery<StatSpread>({
    queryKey: queryKeys.pokemonStats(gameFileId ?? 0, pokemonId ?? 0),
    queryFn: () => getPokemonStats(gameFileId as number, pokemonId as number),
    enabled: gameFileId !== null && pokemonId !== null,
  });
};
