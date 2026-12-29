/**
 * "Which trainers use Pikachu?" for the trainers page.
 *
 * Species names arrive in whatever form the source used — "Mr. Mime",
 * "mr-mime", "Nidoran ♀", "nidoran-f" — so matching goes through a key that
 * ignores case, punctuation and the gender symbols.
 */
import type { Trainer } from '../types/trainer';

interface PokemonOption {
  key: string;
  label: string;
  /** Trainers with at least one of this species; duplicates count once. */
  trainerCount: number;
}

export function pokemonKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/♀/g, 'f')
    .replace(/♂/g, 'm')
    .replace(/[^a-z0-9]/g, '');
}

function toLabel(name: string): string {
  const trimmed = name.trim();
  if (trimmed !== trimmed.toLowerCase()) return trimmed;
  return trimmed.replace(/\b\w/g, (char) => char.toUpperCase());
}

/** Every species on the given trainers, most-used first, then by name. */
export function buildPokemonOptions(trainers: Trainer[]): PokemonOption[] {
  const byKey = new Map<string, PokemonOption>();

  for (const trainer of trainers) {
    const seen = new Set<string>();
    for (const pokemon of trainer.pokemon ?? []) {
      if (!pokemon?.name?.trim()) continue;
      const key = pokemonKey(pokemon.name);
      if (!key || seen.has(key)) continue;
      seen.add(key);

      const existing = byKey.get(key);
      if (existing) {
        existing.trainerCount += 1;
      } else {
        byKey.set(key, { key, label: toLabel(pokemon.name), trainerCount: 1 });
      }
    }
  }

  return Array.from(byKey.values()).sort(
    (a, b) => b.trainerCount - a.trainerCount || a.label.localeCompare(b.label)
  );
}

/** Shortest query, in letters, that can bring up a suggestion. */
const MIN_SUGGEST_LENGTH = 3;
/** Share of the name that must already be typed before it is suggested. */
const MIN_SUGGEST_COVERAGE = 0.7;

/**
 * Suggestions only once the query is nearly a full name: it must start the
 * name and cover most of it, so "pikac" brings up Pikachu but "p" brings up
 * nothing. Order follows `options` (most-used first).
 */
export function suggestPokemonOptions(
  options: PokemonOption[],
  query: string
): PokemonOption[] {
  const key = pokemonKey(query);
  if (key.length < MIN_SUGGEST_LENGTH) return [];

  return options.filter(
    (option) =>
      option.key.startsWith(key) &&
      key.length >= option.key.length * MIN_SUGGEST_COVERAGE
  );
}

/**
 * The option the query names exactly, if any. Lets "Mew" mean Mew rather than
 * also sweeping in Mewtwo.
 */
export function findPokemonOption(
  options: PokemonOption[],
  query: string
): PokemonOption | null {
  const key = pokemonKey(query);
  if (!key) return null;
  return options.find((option) => option.key === key) ?? null;
}

/**
 * Trainers carrying the queried species. An exact species name matches only
 * that species; anything else is treated as a partial name so the list narrows
 * while typing.
 */
export function trainersWithPokemon(
  trainers: Trainer[],
  options: PokemonOption[],
  query: string
): Trainer[] {
  const key = pokemonKey(query);
  if (!key) return trainers;

  const exact = findPokemonOption(options, query) != null;
  const matches = (name: string) => {
    const candidate = pokemonKey(name);
    return exact ? candidate === key : candidate.includes(key);
  };

  return trainers.filter((trainer) =>
    (trainer.pokemon ?? []).some((pokemon) => pokemon?.name && matches(pokemon.name))
  );
}
