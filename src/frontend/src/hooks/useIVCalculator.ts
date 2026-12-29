import { useMutation, useQueryClient } from '@tanstack/react-query';
import { calculateIVs, saveIVs } from '../services/pokemonService';
import type { IVCalculateRequest, IVSaveRequest } from '../services/pokemonService';
import type { IVData } from '../types/pokemon';
import { refreshPokemonLists } from './pokemonLists';

export const useCalculateIVs = (gameFileId: number, pokemonId: number) => {
  return useMutation<IVData, Error, IVCalculateRequest>({
    mutationFn: (request) => calculateIVs(gameFileId, pokemonId, request),
  });
};

export const useSaveIVs = (gameFileId: number, pokemonId: number) => {
  const queryClient = useQueryClient();

  return useMutation<{ message: string; ivs: IVData }, Error, IVSaveRequest>({
    mutationFn: (request) => saveIVs(gameFileId, pokemonId, request),
    onSuccess: () => refreshPokemonLists(queryClient, gameFileId),
  });
};
