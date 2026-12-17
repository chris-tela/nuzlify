import { describe, expect, it } from 'vitest';
import { readTrainerStat, trainerToSmogon } from './damageCalc';
import type { TrainerPokemon } from '../types/trainer';

// Real rows from the trainers API; `stats` is the game-data ground truth.
const lenoraHerdier: TrainerPokemon = {
  name: 'Herdier', poke_id: 507, level: 18, ability: 'Intimidate', item: null, nature: 'Adamant',
  ivs: { hp: 6, at: 6, df: 6, sa: 6, sd: 6, sp: 6 }, dvs: null, evs: null,
  moves: ['Take Down', 'Bite', 'Retaliate', 'Leer'],
  stats: { hp: 52, attack: 37, defense: 29, special_attack: 16, special_defense: 29, speed: 27 },
};

const redLickitung: TrainerPokemon = {
  name: 'Lickitung', poke_id: 108, level: 30, ivs: null, evs: null,
  dvs: { hp: 8, at: 9, df: 8, sl: 8, sd: 8, sp: 8 },
  moves: [],
  stats: { hp: 98, attack: 43, defense: 54, special_attack: 45, special_defense: 54, speed: 27 },
};

describe('readTrainerStat', () => {
  it('reads short and long keys', () => {
    expect(readTrainerStat({ at: 4 }, 'attack')).toBe(4);
    expect(readTrainerStat({ attack: 5, at: 4 }, 'attack')).toBe(5);
    expect(readTrainerStat({ sp: 9 }, 'speed')).toBe(9);
    expect(readTrainerStat({ sl: 3 }, 'sp_attack')).toBe(3);
    expect(readTrainerStat(null, 'hp')).toBeUndefined();
  });
});

describe('trainerToSmogon stats', () => {
  it('matches game stats for short-keyed Gen 5 IVs', () => {
    const s = trainerToSmogon(lenoraHerdier, 5).rawStats;
    expect(s).toEqual({ hp: 52, atk: 37, def: 29, spa: 16, spd: 29, spe: 27 });
  });

  it('feeds Gen 1 DVs through unhalved', () => {
    // @smogon/calc's Gen 1-2 formula always adds max stat exp (+63), so it
    // cannot reproduce the game's 98 HP; with DV 8 it yields 117. Passing the
    // raw DV (halved to 4 inside the calc) would give 115.
    const mon = trainerToSmogon(redLickitung, 1);
    expect(mon.rawStats.hp).toBe(117);
    expect(mon.rawStats.atk).toBe(Math.floor((((55 + 9) * 2 + 63) * 30) / 100) + 5);
  });

  it('uses the Special DV, including 0 (the calc drops a 0 given as spc)', () => {
    const special = (dv: number) => Math.floor((((60 + dv) * 2 + 63) * 30) / 100) + 5;
    const mon = trainerToSmogon(redLickitung, 1);
    expect(mon.rawStats.spa).toBe(special(8));
    expect(mon.rawStats.spd).toBe(special(8));
    const zero = trainerToSmogon({ ...redLickitung, dvs: { ...redLickitung.dvs, sl: 0 } }, 1);
    expect(zero.rawStats.spa).toBe(special(0));
  });

  it('uses long-keyed IVs from a user edit over the original DVs', () => {
    const edited = { ...redLickitung, ivs: { hp: 15, attack: 15, defense: 15, sp_attack: 15, speed: 15 } };
    expect(trainerToSmogon(edited, 1).rawStats.atk).toBe(Math.floor((((55 + 15) * 2 + 63) * 30) / 100) + 5);
  });
});
