import { describe, it, expect } from 'vitest';
import { applyCatch, applyStatusChange, applyEvolve, PARTY_CAP } from '../patchers';
import type { Pokemon } from '../../types';

const mon = (id: number, status: string): Pokemon =>
  ({ id, name: 'x', status, level: 5, types: ['Normal'] } as unknown as Pokemon);

describe('patchers', () => {
  it('applyCatch adds to party when there is room', () => {
    const res = applyCatch({ pokemon: [], party: [], stored: [], fainted: [] }, mon(-1, 'Party'));
    expect(res.party.map((p) => p.id)).toEqual([-1]);
    expect(res.pokemon.map((p) => p.id)).toEqual([-1]);
  });

  it('applyCatch overflows to stored when party is full', () => {
    const party = Array.from({ length: PARTY_CAP }, (_, i) => mon(i + 1, 'Party'));
    const res = applyCatch({ pokemon: [...party], party, stored: [], fainted: [] }, mon(-1, 'Party'));
    expect(res.party).toHaveLength(PARTY_CAP);
    expect(res.stored.map((p) => p.id)).toEqual([-1]);
  });

  it('applyCatch keeps a Pokemon that was logged as fainted out of the box', () => {
    const res = applyCatch({ pokemon: [], party: [], stored: [], fainted: [] }, mon(-1, 'Fainted'));
    expect(res.fainted.map((p) => p.id)).toEqual([-1]);
    expect(res.stored).toEqual([]);
  });

  it('applyStatusChange moves a mon from party to fainted', () => {
    const p = mon(7, 'Party');
    const res = applyStatusChange({ party: [p], stored: [], fainted: [] }, 7, 'Fainted');
    expect(res.party).toHaveLength(0);
    expect(res.fainted.map((m) => m.id)).toEqual([7]);
  });

  it('applyEvolve renames/retypes a matched mon across pokemon, party, and stored lists', () => {
    const boxedTarget = mon(3, 'Stored');
    const untouched = mon(4, 'Party');
    const lists = {
      pokemon: [boxedTarget, untouched],
      party: [untouched],
      stored: [boxedTarget],
    };
    const res = applyEvolve(lists, 3, 'Ivysaur', ['Grass', 'Poison']);

    const patchedInPokemon = res.pokemon.find((m) => m.id === 3);
    expect(patchedInPokemon?.name).toBe('Ivysaur');
    expect(patchedInPokemon?.types).toEqual(['Grass', 'Poison']);

    const patchedInStored = res.stored.find((m) => m.id === 3);
    expect(patchedInStored?.name).toBe('Ivysaur');
    expect(patchedInStored?.types).toEqual(['Grass', 'Poison']);

    // Not matched (different id) — left unchanged in every list, including party.
    const unmatchedInPokemon = res.pokemon.find((m) => m.id === 4);
    expect(unmatchedInPokemon?.name).toBe('x');
    expect(unmatchedInPokemon?.types).toEqual(['Normal']);
    expect(res.party.find((m) => m.id === 4)).toEqual(untouched);
  });
});
