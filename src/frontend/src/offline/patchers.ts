import type { Pokemon } from '../types';

export const PARTY_CAP = 6;

interface CatchLists {
  pokemon: Pokemon[];
  party: Pokemon[];
  stored: Pokemon[];
  fainted: Pokemon[];
}

export function applyCatch(lists: CatchLists, mon: Pokemon): CatchLists {
  const wantsParty = mon.status === 'Party';
  const hasRoom = lists.party.length < PARTY_CAP;
  const placed: Pokemon = (wantsParty && hasRoom) || mon.status === 'Fainted' ? mon : { ...mon, status: 'Stored' as Pokemon['status'] };
  return {
    pokemon: [...lists.pokemon, placed],
    party: placed.status === 'Party' ? [...lists.party, placed] : lists.party,
    stored: placed.status === 'Stored' ? [...lists.stored, placed] : lists.stored,
    fainted: placed.status === 'Fainted' ? [...lists.fainted, placed] : lists.fainted,
  };
}

export function applyStatusChange(
  lists: { party: Pokemon[]; stored: Pokemon[]; fainted: Pokemon[] },
  pokemonId: number,
  nextStatus: string,
): { party: Pokemon[]; stored: Pokemon[]; fainted: Pokemon[] } {
  const all = [...lists.party, ...lists.stored, ...lists.fainted];
  const target = all.find((m) => m.id === pokemonId);
  if (!target) return lists;
  const updated: Pokemon = { ...target, status: nextStatus as Pokemon['status'] };
  const without = (arr: Pokemon[]) => arr.filter((m) => m.id !== pokemonId);
  return {
    party: nextStatus === 'Party' ? [...without(lists.party), updated] : without(lists.party),
    stored: nextStatus === 'Stored' ? [...without(lists.stored), updated] : without(lists.stored),
    fainted: nextStatus === 'Fainted' ? [...without(lists.fainted), updated] : without(lists.fainted),
  };
}

export function applyEvolve(
  lists: { pokemon: Pokemon[]; party: Pokemon[]; stored: Pokemon[] },
  pokemonId: number,
  evolvedName: string,
  evolvedTypes: string[],
): { pokemon: Pokemon[]; party: Pokemon[]; stored: Pokemon[] } {
  const patch = (arr: Pokemon[]) =>
    arr.map((m) => (m.id === pokemonId ? { ...m, name: evolvedName, types: evolvedTypes } : m));
  return { pokemon: patch(lists.pokemon), party: patch(lists.party), stored: patch(lists.stored) };
}
