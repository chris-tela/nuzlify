import type { BasePokemon } from '../types';
import { normalizeTypeName } from './spriteResolvers';

/**
 * Design-system colour token for a Pokemon type, e.g. poison -> purple.
 *
 * Accepts either shape the API stores ("Poison type Pokémon" or "Poison").
 * Returns null for unknown or missing types so callers can fall back — an
 * undefined CSS var voids the whole declaration, which would silently drop a
 * border rather than just leave it uncoloured.
 */
export function getTypeAccent(typeName?: string | null): string | null {
  const normalized = normalizeTypeName(typeName);
  return normalized ? `var(--color-type-${normalized})` : null;
}

/**
 * Resolve the correct types for a Pokemon based on the game's generation.
 *
 * past_types stores the types that applied UP TO (and including) the listed generation.
 * Example: Clefairy has past_types: { generation: 5, past_types: ["normal"] }
 *   - In gen 1-5: returns ["normal"]
 *   - In gen 6+:  returns current types (["fairy"])
 *
 * Returns current types if past_types is missing/empty or generation is unavailable.
 */
export function resolveTypes(
  pokemon: Pick<BasePokemon, 'types' | 'past_types'> | null | undefined,
  generation: number | null | undefined,
): string[] {
  if (!pokemon) return [];
  if (!generation || !pokemon.past_types?.generation || !pokemon.past_types?.past_types?.length) {
    return pokemon.types;
  }
  const pastGen = Number(pokemon.past_types.generation);
  return generation <= pastGen ? pokemon.past_types.past_types : pokemon.types;
}
