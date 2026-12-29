import { useMutation, useQueryClient } from '@tanstack/react-query';
import { calculateIVs, saveIVs } from '../services/pokemonService';
import type { IVCalculateRequest, IVSaveRequest } from '../services/pokemonService';
import type { IVData } from '../types/pokemon';
import { queryKeys } from './queryKeys';

export const useCalculateIVs = (gameFileId: number, pokemonId: number) => {
  return useMutation<IVData, Error, IVCalculateRequest>({
    mutationFn: (request) => calculateIVs(gameFileId, pokemonId, request),
  });
};

export const useSaveIVs = (gameFileId: number, pokemonId: number) => {
  const queryClient = useQueryClient();

  return useMutation<{ message: string; ivs: IVData }, Error, IVSaveRequest>({
    mutationFn: (request) => saveIVs(gameFileId, pokemonId, request),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.partyPokemon(gameFileId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.storedPokemon(gameFileId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.faintedPokemon(gameFileId) });
    },
  });
};
