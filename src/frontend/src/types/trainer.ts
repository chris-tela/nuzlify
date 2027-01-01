export interface TrainerPokemonStats {
  hp: number;
  attack: number;
  defense: number;
  special_attack: number;
  special_defense: number;
  speed: number;
}

export interface TrainerPokemon {
  name: string;
  poke_id: number | null;
  index?: string | null;
  level: number;
  /** Its level minus the player's highest level, for trainers that scale (utils/scaledLevels). */
  level_offset?: number | null;
  types?: string[] | null;
  ability?: string | null;
  item?: string | null;
  nature?: string | null;
  ivs?: Record<string, number> | null;
  dvs?: Record<string, number> | null;
  evs?: Record<string, number> | null;
  moves: string[];
  stats: TrainerPokemonStats | null;
  /** The rom hack's base stats, when they aren't the official ones. */
  base_stats?: Record<string, number> | null;
  [key: string]: unknown;
}

export interface Trainer {
  id: number;
  generation: number;
  game_names: string[];
  trainer_name: string;
  trainer_image: string;
  location: string;
  route_id: number | null;
  is_important: boolean;
  importance_reason: string | null;
  /** A level-cap boss in a hack that marks them (Run & Bun), whatever its importance reason. */
  is_boss?: boolean;
  starter_filter: string | null;
  /** The one version this fight happens in (e.g. "black"); null when it's in every version. */
  version_filter?: string | null;
  battle_order: number;
  difficulty: string | null;
  pokemon: TrainerPokemon[];
}

export interface TrainerMatchupResponse {
  score_percent: number;
}

export interface TrainerMoveDetail {
  requested_name: string;
  name?: string | null;
  type_name?: string | null;
  pp?: number | null;
  power?: number | null;
  damage_class?: string | null;
  effect?: string | null;
}
