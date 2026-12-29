import { describe, expect, it } from 'vitest';
import {
  findExactPokemon,
  formatPokemonName,
  MAX_SUGGESTIONS,
  suggestPokemon,
} from './pokemonRouteFilter';

const POKEMON = ['pidgey', 'pidgeotto', 'pikachu', 'pinsir', 'raichu', 'mew', 'mewtwo', 'mr-mime', 'farfetchd'];

describe('suggestPokemon', () => {
  it('suggests nothing for a short, ambiguous query', () => {
    expect(suggestPokemon('pi', POKEMON)).toEqual([]);
    expect(suggestPokemon('pik', POKEMON)).toEqual([]);
  });

  it('suggests once the query is specific enough', () => {
    expect(suggestPokemon('pikac', POKEMON)).toEqual(['pikachu']);
    expect(suggestPokemon('pidge', POKEMON)).toEqual(['pidgey', 'pidgeotto']);
  });

  it('still matches a short name typed in full', () => {
    expect(suggestPokemon('mew', POKEMON)).toEqual(['mew']);
    expect(suggestPokemon('Mew', POKEMON)).toEqual(['mew']);
  });

  it('ignores case, spaces and punctuation', () => {
    expect(suggestPokemon('Mr. Mi', POKEMON)).toEqual(['mr-mime']);
    expect(suggestPokemon("farfetch'd", POKEMON)).toEqual(['farfetchd']);
  });

  it('ranks prefix matches ahead of mid-word matches', () => {
    expect(suggestPokemon('achu', ['pikachu', 'machump', 'achuxy'])).toEqual(['achuxy', 'machump', 'pikachu']);
  });

  it('caps the number of suggestions', () => {
    const many = Array.from({ length: 20 }, (_, i) => `testmon${i}`);
    expect(suggestPokemon('testmon', many)).toHaveLength(MAX_SUGGESTIONS);
  });

  it('returns nothing for an empty query', () => {
    expect(suggestPokemon('   ', POKEMON)).toEqual([]);
  });
});

describe('findExactPokemon', () => {
  it('finds a full name regardless of formatting', () => {
    expect(findExactPokemon('Mr Mime', POKEMON)).toBe('mr-mime');
    expect(findExactPokemon('pikachu', POKEMON)).toBe('pikachu');
  });

  it('does not treat a partial name as exact', () => {
    expect(findExactPokemon('pikac', POKEMON)).toBeNull();
  });
});

describe('formatPokemonName', () => {
  it('title-cases and replaces hyphens', () => {
    expect(formatPokemonName('mr-mime')).toBe('Mr Mime');
  });
});
