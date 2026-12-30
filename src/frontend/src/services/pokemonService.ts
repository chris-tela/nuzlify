import { apiHelpers } from './api';
import type { Pokemon, BasePokemon, TeamSynergySummary } from '../types';
import type { StatusValue } from '../types/enums';
import type { IVData, IVRangeValue, StatSpread } from '../types/pokemon';

export interface PokemonCreate {
  poke_id: number;
  nickname?: string | null;
  nature?: string | null;
  ability?: string | null;
  level: number;
  gender?: string | null;
  status?: StatusValue | string;
  caught_on?: string | null;
}

export interface PokemonUpdate {
  level?: number;
  nickname?: string | null;
  status?: StatusValue | string | null;
  nature?: string | null;
  ability?: string | null;
  gender?: string | null;
  moves?: string[] | null;
  held_item?: string | null;
}

export interface SwapResponse {
  message: string;
  partied_pokemon: Pokemon;
  swap_pokemon: Pokemon;
}

export interface StartersResponse {
  starters: BasePokemon[];
}

export const getPokemon = async (gameFileId: number): Promise<Pokemon[]> => {
  return await apiHelpers.get<Pokemon[]>(`/api/pokemon/game-files/${gameFileId}/pokemon`);
};

export const getPartyPokemon = async (gameFileId: number): Promise<Pokemon[]> => {
  return await apiHelpers.get<Pokemon[]>(`/api/pokemon/game-files/${gameFileId}/pokemon/party`);
};

export const getStoredPokemon = async (gameFileId: number): Promise<Pokemon[]> => {
  return await apiHelpers.get<Pokemon[]>(`/api/pokemon/game-files/${gameFileId}/pokemon/storage`);
};

export const getFaintedPokemon = async (gameFileId: number): Promise<Pokemon[]> => {
  return await apiHelpers.get<Pokemon[]>(`/api/pokemon/game-files/${gameFileId}/pokemon/fainted`);
};

/**
 * Get every species name in the evolution families of a game file's owned
 * Pokemon (dupes clause). Used to grey out un-catchable family members on
 * upcoming routes. Names are lowercased.
 */
/** Each owned species -> its own evolution family (lowercased names). */
export const getOwnedFamilyMap = async (gameFileId: number): Promise<Record<string, string[]>> => {
  const res = await apiHelpers.get<{ families?: Record<string, string[]> }>(
    `/api/pokemon/game-files/${gameFileId}/owned-evolution-families`
  );
  return res.families ?? {};
};

export const getOwnedEvolutionFamilies = async (gameFileId: number): Promise<string[]> => {
  const res = await apiHelpers.get<{ names: string[] }>(
    `/api/pokemon/game-files/${gameFileId}/owned-evolution-families`
  );
  return res.names;
};

/**
 * Get party team synergy summary
 */
export const getTeamSynergy = async (gameFileId: number): Promise<TeamSynergySummary> => {
  return await apiHelpers.get<TeamSynergySummary>(
    `/api/pokemon/game-files/${gameFileId}/team-synergy`
  );
};

export const addPokemon = async (
  gameFileId: number,
  pokemon: PokemonCreate,
  idempotencyKey?: string,
): Promise<Pokemon> => {
  return await apiHelpers.post<Pokemon>(
    `/api/pokemon/game-files/${gameFileId}/pokemon`,
    pokemon,
    idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined,
  );
};

/**
 * Update a pokemon (level, nickname, status)
 */
export const updatePokemon = async (
  gameFileId: number,
  pokemonId: number,
  update: PokemonUpdate
): Promise<Pokemon> => {
  return await apiHelpers.put<Pokemon>(
    `/api/pokemon/game-files/${gameFileId}/pokemon/${pokemonId}/update`,
    update
  );
};

export const evolvePokemon = async (
  gameFileId: number,
  pokemonId: number,
  evolvedPokemonName: string
): Promise<Pokemon> => {
  return await apiHelpers.post<Pokemon>(
    `/api/pokemon/game-files/${gameFileId}/pokemon/${pokemonId}/evolve/${evolvedPokemonName}`
  );
};

/**
 * Swap pokemon between party and storage
 */
export const swapPokemon = async (
  gameFileId: number,
  pokemonPartyId: number,
  pokemonSwitchId: number
): Promise<SwapResponse> => {
  return await apiHelpers.post<SwapResponse>(
    `/api/pokemon/game-files/${gameFileId}/pokemon_party/${pokemonPartyId}/pokemon/${pokemonSwitchId}/swap`
  );
};

/**
 * Delete a pokemon entirely from the game file
 */
export const removePokemon = async (
  gameFileId: number,
  pokemonId: number
): Promise<{ message: string }> => {
  return await apiHelpers.delete<{ message: string }>(
    `/api/pokemon/game-files/${gameFileId}/pokemon/${pokemonId}`
  );
};

// `gameQuery` is speciesScope(run).query. With it, types, abilities and base stats are the ones that ROM hack gives the species.
export const getPokemonInfo = async (pokeId: number, gameQuery = ''): Promise<BasePokemon> => {
  return await apiHelpers.get<BasePokemon>(`/api/pokemon/${pokeId}${gameQuery && `?${gameQuery}`}`);
};

export const getPokemonInfoByName = async (pokemonName: string, gameQuery = ''): Promise<BasePokemon> => {
  return await apiHelpers.get<BasePokemon>(`/api/pokemon/name/${pokemonName}${gameQuery && `?${gameQuery}`}`);
};

export const searchPokemon = async (query: string, limit: number = 10, gameQuery = ''): Promise<BasePokemon[]> => {
  const game = gameQuery && `&${gameQuery}`;
  return await apiHelpers.get<BasePokemon[]>(`/api/pokemon/search?query=${encodeURIComponent(query)}&limit=${limit}${game}`);
};

export const getStarters = async (versionName: string): Promise<BasePokemon[]> => {
  const response = await apiHelpers.get<StartersResponse>(
    `/api/pokemon/versions/${versionName}/starters`
  );
  return response.starters;
};

export interface IVCalculateRequest {
  observed_stats: Record<string, number>;
  evs: Record<string, number>;
}

export interface IVSaveRequest {
  values: Record<string, IVRangeValue>;
  evs?: Record<string, number>;
}

export const calculateIVs = async (
  gameFileId: number,
  pokemonId: number,
  request: IVCalculateRequest
): Promise<IVData> => {
  return await apiHelpers.post<IVData>(
    `/api/pokemon/game-files/${gameFileId}/pokemon/${pokemonId}/calculate-ivs`,
    request
  );
};

export const saveIVs = async (
  gameFileId: number,
  pokemonId: number,
  request: IVSaveRequest
): Promise<{ message: string; ivs: IVData }> => {
  return await apiHelpers.put<{ message: string; ivs: IVData }>(
    `/api/pokemon/game-files/${gameFileId}/pokemon/${pokemonId}/ivs`,
    request
  );
};

export interface EVCalculateRequest {
  observed_stats: Record<string, number>;
  ivs: Record<string, number>;
}

export interface EVSaveRequest {
  system: string;
  values: Record<string, number>;
}

export const calculateEVs = async (
  gameFileId: number,
  pokemonId: number,
  request: EVCalculateRequest
): Promise<{ system: string; values: Record<string, number> }> => {
  return await apiHelpers.post(
    `/api/pokemon/game-files/${gameFileId}/pokemon/${pokemonId}/calculate-evs`,
    request
  );
};

export const saveEVs = async (
  gameFileId: number,
  pokemonId: number,
  request: EVSaveRequest
): Promise<{ message: string; evs: { system: string; values: Record<string, number> } }> => {
  return await apiHelpers.put(
    `/api/pokemon/game-files/${gameFileId}/pokemon/${pokemonId}/evs`,
    request
  );
};


export const getPokemonStats = async (
  gameFileId: number,
  pokemonId: number
): Promise<StatSpread> => {
  return await apiHelpers.get<StatSpread>(
    `/api/pokemon/game-files/${gameFileId}/pokemon/${pokemonId}/stats`
  );
};
