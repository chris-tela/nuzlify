import { describe, expect, it } from 'vitest';
import type { TrainerPokemon } from '../types/trainer';
import {
  applyTrainerOverride,
  buildTrainerOverride,
  overrideKey,
  loadTrainerOverrides,
  saveTrainerOverrides,
  TRAINER_OVERRIDES_KEY,
} from './trainerOverrides';

const base: TrainerPokemon = {
  name: 'onix',
  poke_id: 95,
  level: 14,
  ability: 'Sturdy',
  item: null,
  nature: 'Hardy',
  ivs: { hp: 12, attack: 12, defense: 12, sp_attack: 12, sp_defense: 12, speed: 12 },
  evs: null,
  moves: ['Tackle', 'Rock Throw'],
  stats: { hp: 40, attack: 25, defense: 60, special_attack: 15, special_defense: 20, speed: 30 },
};

describe('overrideKey', () => {
  it('combines trainer id and slot index', () => {
    expect(overrideKey(7, 2)).toBe('7:2');
  });
});

describe('buildTrainerOverride', () => {
  it('returns null when nothing differs from the original', () => {
    expect(buildTrainerOverride(base, { ...base, moves: [...base.moves] })).toBeNull();
  });

  it('keeps only the fields that changed', () => {
    expect(buildTrainerOverride(base, { ...base, level: 16, ability: 'Rock Head' }))
      .toEqual({ level: 16, ability: 'Rock Head' });
  });

  it('treats a changed move list as an override', () => {
    expect(buildTrainerOverride(base, { ...base, moves: ['Tackle', 'Bind'] }))
      .toEqual({ moves: ['Tackle', 'Bind'] });
  });

  it('records IV changes as the full table', () => {
    const ivs = { ...base.ivs!, speed: 31 };
    expect(buildTrainerOverride(base, { ...base, ivs })).toEqual({ ivs });
  });
});

describe('applyTrainerOverride', () => {
  it('returns the same object when there is no override', () => {
    expect(applyTrainerOverride(base, undefined)).toBe(base);
  });

  it('keeps precomputed stats when only moves, ability or item change', () => {
    const out = applyTrainerOverride(base, { moves: ['Bind'], ability: 'Rock Head', item: 'oran-berry' });
    expect(out.moves).toEqual(['Bind']);
    expect(out.ability).toBe('Rock Head');
    expect(out.item).toBe('oran-berry');
    expect(out.stats).toBe(base.stats);
  });

  it('drops precomputed stats when a stat-affecting field changes', () => {
    for (const override of [{ level: 20 }, { nature: 'Adamant' }, { ivs: { hp: 31 } }, { evs: { hp: 4 } }]) {
      expect(applyTrainerOverride(base, override).stats).toBeNull();
    }
  });
});

describe('load/save overrides', () => {
  it('round-trips through storage and tolerates junk', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
      removeItem: (k: string) => { store.delete(k); },
    };
    saveTrainerOverrides({ '1:0': { level: 5 } }, storage);
    expect(loadTrainerOverrides(storage)).toEqual({ '1:0': { level: 5 } });

    store.set(TRAINER_OVERRIDES_KEY, 'not json');
    expect(loadTrainerOverrides(storage)).toEqual({});

    saveTrainerOverrides({}, storage);
    expect(store.has(TRAINER_OVERRIDES_KEY)).toBe(false);
  });
});
