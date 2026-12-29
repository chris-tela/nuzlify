import { describe, expect, it } from 'vitest';
import { resolvePokemonSpriteUrl } from './spriteResolvers';

describe('resolvePokemonSpriteUrl', () => {
  it('draws a transformed boss Pokémon as its species', () => {
    expect(resolvePokemonSpriteUrl('Kecleon (Battle Bond)')).toBe('/assets/sprites/pokemon/kecleon.webp');
  });

  it('still spells the awkward names as before', () => {
    expect(resolvePokemonSpriteUrl("Farfetch'd")).toBe('/assets/sprites/pokemon/farfetchd.webp');
    expect(resolvePokemonSpriteUrl('Mr. Mime')).toBe('/assets/sprites/pokemon/mr-mime.webp');
    expect(resolvePokemonSpriteUrl('Nidoran♀')).toBe('/assets/sprites/pokemon/nidoran-f.webp');
  });
});
