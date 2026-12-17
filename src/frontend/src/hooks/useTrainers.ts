import { useQuery } from '@tanstack/react-query';
import {
  getTrainersByGame,
  getImportantTrainers,
} from '../services/trainerService';
import { queryKeys } from './queryKeys';

export const useTrainersByGame = (gameName: string | null, difficulty?: string) => {
  return useQuery({
    queryKey: gameName
      ? queryKeys.trainers(gameName, difficulty)
      : ['trainers', 'disabled'],
    queryFn: () => getTrainersByGame(gameName!, difficulty),
    enabled: !!gameName,
  });
};

export const useImportantTrainers = (gameName: string | null, difficulty?: string) => {
  return useQuery({
    queryKey: gameName
      ? [...queryKeys.importantTrainers(gameName), difficulty ?? 'all']
      : ['trainers', 'important', 'disabled'],
    queryFn: () => getImportantTrainers(gameName!, difficulty),
    enabled: !!gameName,
  });
};
