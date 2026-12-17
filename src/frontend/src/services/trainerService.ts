import { apiHelpers } from './api';
import type { Trainer, TrainerMatchupResponse, TrainerMoveDetail } from '../types/trainer';

export const getTrainersByGame = async (
  gameName: string,
  difficulty?: string,
): Promise<Trainer[]> => {
  const params = difficulty ? `?difficulty=${encodeURIComponent(difficulty)}` : '';
  return await apiHelpers.get<Trainer[]>(`/api/trainers/${encodeURIComponent(gameName)}${params}`);
};

export const getImportantTrainers = async (
  gameName: string,
  difficulty?: string,
): Promise<Trainer[]> => {
  const params = difficulty ? `?difficulty=${encodeURIComponent(difficulty)}` : '';
  return await apiHelpers.get<Trainer[]>(
    `/api/trainers/${encodeURIComponent(gameName)}/important${params}`
  );
};

export const getTrainerMatchupSynergy = async (
  trainerId: number,
  gameFileId: number
): Promise<TrainerMatchupResponse> => {
  return await apiHelpers.get<TrainerMatchupResponse>(
    `/api/trainers/matchup/${trainerId}?gameFileId=${gameFileId}`
  );
};

export const getTrainerMoveDetails = async (
  moveNames: string[]
): Promise<TrainerMoveDetail[]> => {
  return await apiHelpers.post<TrainerMoveDetail[]>(
    '/api/trainers/moves/details',
    { names: moveNames }
  );
};

export const getAbilityDescriptions = async (
  names: string[],
): Promise<{ name: string; description: string | null }[]> => {
  if (!names.length) return [];
  return await apiHelpers.post<{ name: string; description: string | null }[]>(
    '/api/abilities/batch',
    { names },
  );
};

export const getItemDescriptions = async (
  names: string[],
): Promise<{ name: string; description: string | null; sprite: string | null }[]> => {
  if (!names.length) return [];
  return await apiHelpers.post<{ name: string; description: string | null; sprite: string | null }[]>(
    '/api/items/batch',
    { names },
  );
};

export interface ItemSearchResult {
  name: string;
  description: string | null;
  sprite: string | null;
}

export const searchItems = async (
  q: string,
  limit: number = 20,
): Promise<ItemSearchResult[]> => {
  const params = new URLSearchParams();
  params.set('q', q);
  params.set('limit', String(limit));
  return await apiHelpers.get<ItemSearchResult[]>(
    `/api/items/search?${params.toString()}`,
  );
};

export const searchTrainerMoves = async (
  q: string,
  generation: number,
  limit: number = 50,
): Promise<{ name: string; type_name: string }[]> => {
  const params = new URLSearchParams();
  params.set('q', q);
  params.set('generation', String(generation));
  params.set('limit', String(limit));
  return await apiHelpers.get<{ name: string; type_name: string }[]>(
    `/api/moves/search?${params.toString()}`,
  );
};
