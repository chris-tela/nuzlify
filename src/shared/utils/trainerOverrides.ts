import { platform, type KeyValueStore } from '../platform';
import type { TrainerPokemon } from '../types/trainer';

/**
 * User edits to a trainer's pokemon in the damage calculator. Trainer data is
 * scraped and sometimes wrong, so the calc lets users correct a slot locally.
 * Only the fields that differ from the original are stored.
 */
export type TrainerPokemonOverride = Partial<
  Pick<TrainerPokemon, 'level' | 'nature' | 'ability' | 'item' | 'moves' | 'ivs' | 'evs'>
>;

export type TrainerOverrides = Record<string, TrainerPokemonOverride>;

export const TRAINER_OVERRIDES_KEY = 'calc-trainer-overrides';

const EDITABLE_FIELDS = ['level', 'nature', 'ability', 'item', 'moves', 'ivs', 'evs'] as const;

/** Fields that change the pokemon's raw stats, making the precomputed `stats` stale. */
const STAT_FIELDS = new Set<keyof TrainerPokemonOverride>(['level', 'nature', 'ivs', 'evs']);

export function overrideKey(trainerId: number, slot: number): string {
  return `${trainerId}:${slot}`;
}

function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/** Diff an edited pokemon against the original; null means no override is needed. */
export function buildTrainerOverride(
  original: TrainerPokemon,
  edited: TrainerPokemon,
): TrainerPokemonOverride | null {
  const override: Record<string, unknown> = {};
  for (const field of EDITABLE_FIELDS) {
    if (!sameValue(original[field], edited[field])) override[field] = edited[field];
  }
  return Object.keys(override).length ? (override as TrainerPokemonOverride) : null;
}

export function applyTrainerOverride(
  pokemon: TrainerPokemon,
  override: TrainerPokemonOverride | undefined,
): TrainerPokemon {
  if (!override) return pokemon;
  const touchesStats = Object.keys(override).some(k => STAT_FIELDS.has(k as keyof TrainerPokemonOverride));
  // Precomputed stats come from the original data; once level/nature/IVs/EVs
  // change, drop them so the calc derives stats from the edited values.
  return { ...pokemon, ...override, stats: touchesStats ? null : pokemon.stats };
}

export function loadTrainerOverrides(storage: KeyValueStore = platform().storage): TrainerOverrides {
  try {
    const raw = storage.getItem(TRAINER_OVERRIDES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function saveTrainerOverrides(overrides: TrainerOverrides, storage: KeyValueStore = platform().storage): void {
  try {
    if (Object.keys(overrides).length === 0) storage.removeItem(TRAINER_OVERRIDES_KEY);
    else storage.setItem(TRAINER_OVERRIDES_KEY, JSON.stringify(overrides));
  } catch {
    // Storage can be unavailable (private mode, quota); edits still apply for this session.
  }
}
