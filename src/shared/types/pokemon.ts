import type { NatureValue, StatusValue } from './enums';

// Matches PokemonResponse schema shape (snake_case fields)

export interface Pokemon {
  id: number;
  game_file_id: number;

  poke_id: number;
  name: string;
  nickname?: string | null;
  nature?: NatureValue | string | null;
  ability?: string | null;
  types: string[];
  level: number;
  gender?: string | null;
  status: StatusValue | string;
  caught_on?: string | null;
  evolution_data?: EvolutionData[] | null;
  ivs?: IVData | null;
  evs?: EVData | null;
  moves?: string[] | null;
  held_item?: string | null;
  past_types?: { generation: string | number; past_types: string[] } | null;
  created_at?: string | null;
  /** The rom hack's base stats, when they aren't the official ones. */
  base_stats?: Record<string, number> | null;
}

export interface EvolutionData {
  // Very loosely typed – matches evolution_data JSON structure from backend
  evolves_to: {
    species: string;
    evolution_details?: Array<Record<string, unknown>>;
  };
}

// View model for AllPokemon when needed in UI
export interface BasePokemon {
  id: number;
  poke_id: number;
  name: string;
  types: string[];
  past_types?: { generation: string | number; past_types: string[] } | null;
  abilities: string[];
  weight: number;
  base_hp: number;
  base_attack: number;
  base_defense: number;
  base_special_attack: number;
  base_special_defense: number;
  base_speed: number;
  evolution_data?: EvolutionData[] | null;
  created_at: string;
}

export interface IVRangeValue {
  min: number | null;
  max: number | null;
  pinned: number | null;
}

export interface IVData {
  system: 'iv' | 'dv';
  values: Record<string, IVRangeValue>;
}

export interface EVData {
  system: 'ev' | 'stat_exp';
  values: Record<string, number>;
}

interface TeamSynergyEntry {
  type: string;
  multiplier: number;
  contributors: string[];
}

export interface TeamSynergySection {
  strengths: TeamSynergyEntry[];
  weaknesses: TeamSynergyEntry[];
  immunities: TeamSynergyEntry[];
}

export interface TeamSynergySummary {
  generation: number;
  team_types: string[];
  offense: TeamSynergySection;
  defense: TeamSynergySection;
}


export interface StatSpreadValue {
  base: number;
  iv_min: number;
  iv_max: number;
  ev: number;
  total_min: number;
  total_max: number;
  nature_effect: 'up' | 'down' | null;
}

export interface StatSpread {
  system: 'iv' | 'dv';
  level: number;
  nature: string | null;
  values: Record<string, StatSpreadValue>;
}
