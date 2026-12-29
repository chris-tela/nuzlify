import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getGymProgress,
  getUpcomingGyms,
  addGym,
  getVersionGyms,
} from '../services/gymService';
import type { GymProgressEntry } from '../types/gym';
import { platform } from '../platform';
import { queryKeys } from './queryKeys';
import { runOfflineCapable } from '../offline/offlineCapable';
import { enqueue } from '../offline/outbox';

export const useGymProgress = (gameFileId: number | null) => {
  return useQuery({
    queryKey: gameFileId ? queryKeys.gymProgress(gameFileId) : ['gyms', 'progress', 'disabled'],
    queryFn: () => getGymProgress(gameFileId!),
    enabled: !!gameFileId,
  });
};

export const useUpcomingGyms = (gameFileId: number | null) => {
  return useQuery({
    queryKey: gameFileId ? queryKeys.upcomingGyms(gameFileId) : ['gyms', 'upcoming', 'disabled'],
    queryFn: () => getUpcomingGyms(gameFileId!),
    enabled: !!gameFileId,
  });
};

export const useVersionGyms = (versionName: string | null, difficulty?: string) => {
  return useQuery({
    queryKey: versionName ? queryKeys.versionGyms(versionName, difficulty) : ['gyms', 'version', 'disabled'],
    queryFn: () => getVersionGyms(versionName!, difficulty),
    enabled: !!versionName,
  });
};

export const useAddGym = (gameFileId: number | null) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (gymNumber: number) => {
      const gid = gameFileId!;
      return runOfflineCapable<unknown>({
        online: () => addGym(gid, gymNumber),
        enqueueOp: async () => {
          await enqueue({
            clientOpId: platform().randomUUID(),
            type: 'ADD_GYM',
            gameFileId: gid,
            payload: { gymNumber },
            targetLocalId: null,
            dependsOn: [],
          });
          // Optimistically append to gymProgress and drop from upcomingGyms.
          const progress = queryClient.getQueryData<GymProgressEntry[]>(queryKeys.gymProgress(gid)) ?? [];
          if (!progress.some((g) => g.gym_number === String(gymNumber))) {
            queryClient.setQueryData<GymProgressEntry[]>(queryKeys.gymProgress(gid), [
              ...progress,
              { gym_number: String(gymNumber), location: '', badge_name: '' },
            ]);
          }
        },
        offlineResult: () => ({ message: 'queued' }),
      });
    },
    onSuccess: () => {
      if (gameFileId && platform().isOnline()) {
        queryClient.invalidateQueries({ queryKey: queryKeys.gymProgress(gameFileId) });
        queryClient.invalidateQueries({ queryKey: queryKeys.upcomingGyms(gameFileId) });
      }
    },
  });
};

