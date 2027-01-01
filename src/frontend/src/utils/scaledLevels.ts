/**
 * Trainers whose levels follow the player's: a hack's data gives each such
 * Pokemon a `level_offset` from the player's highest level (Radical Red's boss
 * sheets: "Highest Lv -2"). Its stored `level` is for a player at the level cap
 * of that fight, so the cap is `level - level_offset`.
 */
import type { Pokemon } from '../types/pokemon';
import type { Trainer, TrainerPokemon, TrainerPokemonStats } from '../types/trainer';

/** Whose level the trainers follow: the player's team, or a team one level under the cap. */
export type LevelBasis = 'team' | 'cap';

const MAX_LEVEL = 100;

export const isScaled = (pokemon: TrainerPokemon) => typeof pokemon.level_offset === 'number';

export const hasScaledLevels = (trainers: Trainer[]) => trainers.some((t) => t.pokemon.some(isScaled));

/** The highest level on a team, or null for an empty one. */
export function highestLevel(team: Pick<Pokemon, 'level'>[]): number | null {
  return team.length > 0 ? Math.max(...team.map((p) => p.level)) : null;
}

// Rows are the raised stat and columns the lowered one, both in this order.
const NATURE_STATS = ['attack', 'defense', 'speed', 'special_attack', 'special_defense'];
const NATURES = [
  'hardy', 'lonely', 'brave', 'adamant', 'naughty',
  'bold', 'docile', 'relaxed', 'impish', 'lax',
  'timid', 'hasty', 'serious', 'jolly', 'naive',
  'modest', 'mild', 'quiet', 'bashful', 'rash',
  'calm', 'gentle', 'sassy', 'careful', 'quirky',
];

/** Stat -> its key in a trainer Pokemon's ivs and evs. */
const SPREAD_KEYS: Record<keyof TrainerPokemonStats, string> = {
  hp: 'hp', attack: 'at', defense: 'df', special_attack: 'sa', special_defense: 'sd', speed: 'sp',
};

/** Percent, so the result stays a whole-number calculation as in the games. */
function naturePercent(nature: string | null | undefined, stat: string): number {
  const at = NATURES.indexOf((nature ?? '').toLowerCase());
  if (at < 0) return 100;
  const raised = NATURE_STATS[Math.floor(at / 5)];
  const lowered = NATURE_STATS[at % 5];
  if (raised === lowered) return 100;
  return stat === raised ? 110 : stat === lowered ? 90 : 100;
}

/** Gen 3+ stats at a level. Null when the data has no base stats. */
export function statsAtLevel(pokemon: TrainerPokemon, level: number): TrainerPokemonStats | null {
  const base = pokemon.base_stats;
  if (!base) return null;
  const stat = (key: keyof TrainerPokemonStats) => {
    if (key === 'hp' && base.hp === 1) return 1; // Shedinja
    const spread = SPREAD_KEYS[key];
    const total = 2 * base[key] + (pokemon.ivs?.[spread] ?? 0) + Math.floor((pokemon.evs?.[spread] ?? 0) / 4);
    const grown = Math.floor((total * level) / 100);
    if (key === 'hp') return grown + level + 10;
    return Math.floor(((grown + 5) * naturePercent(pokemon.nature, key)) / 100);
  };
  return {
    hp: stat('hp'), attack: stat('attack'), defense: stat('defense'),
    special_attack: stat('special_attack'), special_defense: stat('special_defense'), speed: stat('speed'),
  };
}

/**
 * The trainer as met by a player whose highest level is `highest`, or who is one
 * level under the cap when it's null. Trainers with fixed levels come back as they are.
 */
export function scaleTrainer(trainer: Trainer, highest: number | null): Trainer {
  if (!trainer.pokemon.some(isScaled)) return trainer;
  return {
    ...trainer,
    pokemon: trainer.pokemon.map((p) => {
      if (typeof p.level_offset !== 'number') return p;
      const cap = p.level - p.level_offset;
      const level = Math.min(MAX_LEVEL, Math.max(1, (highest ?? cap - 1) + p.level_offset));
      return level === p.level ? p : { ...p, level, stats: statsAtLevel(p, level) };
    }),
  };
}

/** "highest level − 2", or null for a fixed level. */
export function levelRule(pokemon: TrainerPokemon): string | null {
  if (typeof pokemon.level_offset !== 'number') return null;
  return `highest level${pokemon.level_offset ? ` − ${-pokemon.level_offset}` : ''}`;
}
