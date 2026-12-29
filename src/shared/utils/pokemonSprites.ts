import { platform } from '../platform';

/**
 * Utility function to generate sprite path for a Pokemon
 * @param pokemonName - The name of the Pokemon (will be lowercased)
 * @returns The sprite path in format /assets/sprites/pokemon/{pokemon_name}.webp
 */
const normalizePokemonName = (name: string): string => {
  return name
    .trim()
    .toLowerCase()
    .replace(/♀/g, '-f')
    .replace(/♂/g, '-m')
    .replace(/['’]/g, '')
    .replace(/[.\s]/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
};

export const getPokemonSpritePath = (pokemonName: string): string => {
  return `${platform().artBaseUrl}/assets/sprites/pokemon/${normalizePokemonName(pokemonName)}.webp`;
};

