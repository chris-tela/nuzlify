import { apiHelpers } from './api';
import type { GymProgressResponse, GymProgressEntry, VersionGym } from '../types/gym';

export interface GymProgressApiResponse {
  Progress: GymProgressEntry[];
}

export interface AddGymResponse {
  created: GymProgressEntry;
}

export interface VersionGymsResponse {
  gyms: VersionGym[];
}

export const getGymProgress = async (gameFileId: number): Promise<GymProgressEntry[]> => {
  const response = await apiHelpers.get<GymProgressApiResponse>(
    `/api/gyms/game-files/${gameFileId}/gym-progress`
  );
  return response.Progress;
};

export const getUpcomingGyms = async (gameFileId: number): Promise<GymProgressResponse> => {
  return await apiHelpers.get<GymProgressResponse>(
    `/api/gyms/game-files/${gameFileId}/upcoming-gyms`
  );
};

/**
 * Mark a gym as completed
 */
export const addGym = async (
  gameFileId: number,
  gymNumber: number
): Promise<AddGymResponse> => {
  return await apiHelpers.post<AddGymResponse>(
    `/api/gyms/game-files/${gameFileId}/add-gym/${gymNumber}`
  );
};

export const getVersionGyms = async (versionName: string, difficulty?: string): Promise<VersionGym[]> => {
  const params = difficulty ? `?difficulty=${encodeURIComponent(difficulty)}` : '';
  const response = await apiHelpers.get<VersionGymsResponse>(
    `/api/gyms/version/${versionName}/gyms${params}`
  );
  return response.gyms;
};

