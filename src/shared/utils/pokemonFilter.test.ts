import { describe, expect, test } from 'vitest';
import {
  buildPokemonOptions,
  findPokemonOption,
  pokemonKey,
  suggestPokemonOptions,
  trainersWithPokemon,
} from './pokemonFilter';
import type { Trainer } from '../types/trainer';

function trainer(id: number, species: string[]): Trainer {
  return {
    id,
    generation: 1,
    game_names: ['red'],
    trainer_name: `Trainer ${id}`,
    trainer_image: '',
    location: 'Somewhere',
    route_id: null,
    is_important: false,
    importance_reason: null,
    starter_filter: null,
    battle_order: id * 10,
    difficulty: null,
    pokemon: species.map((name) => ({
      name,
      poke_id: null,
      level: 5,
      moves: [],
      stats: null,
    })),
  };
}

describe('pokemonKey', () => {
  test('ignores case, punctuation and gender symbols', () => {
    expect(pokemonKey('Mr. Mime')).toBe(pokemonKey('mr-mime'));
    expect(pokemonKey('Nidoran ♀')).toBe(pokemonKey('nidoran-f'));
    expect(pokemonKey('Nidoran ♀')).not.toBe(pokemonKey('Nidoran ♂'));
  });
});

describe('buildPokemonOptions', () => {
  test('counts trainers, not Pokemon, and sorts most-used first', () => {
    const options = buildPokemonOptions([
      trainer(1, ['Pikachu', 'Pikachu', 'Rattata']),
      trainer(2, ['pikachu']),
      trainer(3, ['Zubat', 'Rattata']),
      trainer(4, ['Pikachu']),
    ]);

    expect(options.map((o) => [o.label, o.trainerCount])).toEqual([
      ['Pikachu', 3],
      ['Rattata', 2],
      ['Zubat', 1],
    ]);
  });

  test('title-cases all-lowercase names', () => {
    const [option] = buildPokemonOptions([trainer(1, ['mr-mime'])]);
    expect(option.label).toBe('Mr-Mime');
  });

  test('skips blank names and trainers without a roster', () => {
    const empty = { ...trainer(2, []), pokemon: undefined as never };
    expect(buildPokemonOptions([trainer(1, ['', '  ']), empty])).toEqual([]);
  });
});

describe('trainersWithPokemon', () => {
  const trainers = [
    trainer(1, ['Mew']),
    trainer(2, ['Mewtwo']),
    trainer(3, ['Pikachu']),
  ];
  const options = buildPokemonOptions(trainers);

  test('returns everything for an empty query', () => {
    expect(trainersWithPokemon(trainers, options, '  ')).toBe(trainers);
  });

  test('an exact species name matches only that species', () => {
    expect(trainersWithPokemon(trainers, options, 'mew').map((t) => t.id)).toEqual([1]);
  });

  test('a partial name matches every species containing it', () => {
    expect(trainersWithPokemon(trainers, options, 'me').map((t) => t.id)).toEqual([1, 2]);
  });

  test('keeps the incoming order', () => {
    const reversed = [...trainers].reverse();
    expect(trainersWithPokemon(reversed, options, 'me').map((t) => t.id)).toEqual([2, 1]);
  });

  test('findPokemonOption resolves loose spellings', () => {
    expect(findPokemonOption(options, 'PIKACHU')?.label).toBe('Pikachu');
    expect(findPokemonOption(options, 'pika')).toBeNull();
  });
});

describe('suggestPokemonOptions', () => {
  const options = buildPokemonOptions([
    trainer(1, ['Pikachu', 'Pidgey']),
    trainer(2, ['Pikachu', 'Mew']),
    trainer(3, ['Mewtwo']),
  ]);
  const suggested = (query: string) =>
    suggestPokemonOptions(options, query).map((o) => o.label);

  test('suggests nothing for a short or empty query', () => {
    expect(suggested('')).toEqual([]);
    expect(suggested('p')).toEqual([]);
    expect(suggested('pi')).toEqual([]);
  });

  test('waits until most of the name is typed', () => {
    expect(suggested('pika')).toEqual([]);
    expect(suggested('pikac')).toEqual(['Pikachu']);
    expect(suggested('PIKACHU')).toEqual(['Pikachu']);
  });

  test('matches from the start of the name only', () => {
    expect(suggested('achu')).toEqual([]);
  });

  test('a short full name is suggested without its longer relatives', () => {
    expect(suggested('mew')).toEqual(['Mew']);
    expect(suggested('mewtw')).toEqual(['Mewtwo']);
  });
});
