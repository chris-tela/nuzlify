import { useMutation, useQueryClient } from '@tanstack/react-query';
import { calculateEVs, saveEVs } from '../services/pokemonService';
import type { EVCalculateRequest, EVSaveRequest } from '../services/pokemonService';
import { refreshPokemonLists } from './pokemonLists';

export const useCalculateEVs = (gameFileId: number, pokemonId: number) => {
  return useMutation<{ system: string; values: Record<string, number> }, Error, EVCalculateRequest>({
    mutationFn: (request) => calculateEVs(gameFileId, pokemonId, request),
  });
};

export const useSaveEVs = (gameFileId: number, pokemonId: number) => {
  const queryClient = useQueryClient();

  return useMutation<{ message: string; evs: { system: string; values: Record<string, number> } }, Error, EVSaveRequest>({
    mutationFn: (request) => saveEVs(gameFileId, pokemonId, request),
    onSuccess: () => refreshPokemonLists(queryClient, gameFileId),
  });
};
