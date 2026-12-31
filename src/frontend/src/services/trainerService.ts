import { apiHelpers } from './api';
import { withHackAbilities, withHackMoveDetails, withHackMoveResults, withHackItems, withHackItemResults } from '../utils/romhackBattle';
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

/** `gameName` swaps in the moves a rom hack added or changed; same for the two below. */
export const getTrainerMoveDetails = async (
  moveNames: string[],
  gameName?: string | null,
): Promise<TrainerMoveDetail[]> => {
  const details = await apiHelpers.post<TrainerMoveDetail[]>(
    '/api/trainers/moves/details',
    { names: moveNames }
  );
  return withHackMoveDetails(gameName, details);
};

export const getAbilityDescriptions = async (
  names: string[],
  gameName?: string | null,
): Promise<{ name: string; description: string | null }[]> => {
  if (!names.length) return [];
  const results = await apiHelpers.post<{ name: string; description: string | null }[]>(
    '/api/abilities/batch',
    { names },
  );
  return withHackAbilities(gameName, results);
};

export const getItemDescriptions = async (
  names: string[],
  gameName?: string | null,
): Promise<{ name: string; description: string | null; sprite: string | null }[]> => {
  if (!names.length) return [];
  const results = await apiHelpers.post<{ name: string; description: string | null; sprite: string | null }[]>(
    '/api/items/batch',
    { names },
  );
  return withHackItems(gameName, results);
};

export interface ItemSearchResult {
  name: string;
  description: string | null;
  sprite: string | null;
}

export const searchItems = async (
  q: string,
  limit: number = 20,
  gameName?: string | null,
): Promise<ItemSearchResult[]> => {
  const params = new URLSearchParams();
  params.set('q', q);
  params.set('limit', String(limit));
  const results = await apiHelpers.get<ItemSearchResult[]>(
    `/api/items/search?${params.toString()}`,
  );
  return withHackItemResults(gameName, q, results);
};

export const searchTrainerMoves = async (
  q: string,
  generation: number,
  limit: number = 50,
  gameName?: string | null,
): Promise<{ name: string; type_name: string }[]> => {
  const params = new URLSearchParams();
  params.set('q', q);
  params.set('generation', String(generation));
  params.set('limit', String(limit));
  const results = await apiHelpers.get<{ name: string; type_name: string }[]>(
    `/api/moves/search?${params.toString()}`,
  );
  return withHackMoveResults(gameName, q, results);
};
