import { describe, expect, it } from 'vitest';
import type { Trainer, TrainerPokemon } from '../types/trainer';
import { hasScaledLevels, highestLevel, levelRule, scaleTrainer, statsAtLevel } from './scaledLevels';

// Garchomp's official base stats; the Lv. 78 spread below is Bulbapedia's worked example.
const garchomp: TrainerPokemon = {
  name: 'Garchomp', poke_id: 445, level: 78, level_offset: -2, nature: 'Adamant', moves: [],
  base_stats: { hp: 108, attack: 130, defense: 95, special_attack: 80, special_defense: 85, speed: 102 },
  ivs: { hp: 24, at: 12, df: 30, sa: 16, sd: 23, sp: 5 },
  evs: { hp: 74, at: 190, df: 91, sa: 48, sd: 84, sp: 23 },
  stats: null,
};
const fixed: TrainerPokemon = { ...garchomp, level: 50, level_offset: undefined };
const trainer = (...pokemon: TrainerPokemon[]) => ({ id: 1, pokemon }) as unknown as Trainer;

describe('scaled trainer levels', () => {
  it('computes stats as the games do', () => {
    expect(statsAtLevel(garchomp, 78)).toEqual({
      hp: 289, attack: 278, defense: 193, special_attack: 135, special_defense: 171, speed: 171,
    });
    expect(statsAtLevel({ ...garchomp, base_stats: null }, 78)).toBeNull();
    const shedinja = { ...garchomp, base_stats: { ...garchomp.base_stats!, hp: 1 } };
    expect(statsAtLevel(shedinja, 78)?.hp).toBe(1);
  });

  it('follows the highest level of the team', () => {
    const [p] = scaleTrainer(trainer(garchomp), 42).pokemon;
    expect(p.level).toBe(40);
    expect(p.stats).toEqual(statsAtLevel(garchomp, 40));
  });

  it('is one under the cap without a team level', () => {
    expect(scaleTrainer(trainer(garchomp), null).pokemon[0].level).toBe(77);
  });

  it('stays between 1 and 100', () => {
    expect(scaleTrainer(trainer(garchomp), 1).pokemon[0].level).toBe(1);
    expect(scaleTrainer(trainer({ ...garchomp, level_offset: 0 }), 100).pokemon[0].level).toBe(100);
  });

  it('leaves fixed levels alone', () => {
    const t = trainer(fixed);
    expect(scaleTrainer(t, 10)).toBe(t);
    expect(scaleTrainer(trainer(garchomp, fixed), 10).pokemon[1]).toBe(fixed);
    expect(hasScaledLevels([t])).toBe(false);
    expect(hasScaledLevels([t, trainer(garchomp)])).toBe(true);
  });

  it('describes the rule', () => {
    expect([garchomp, { ...garchomp, level_offset: 0 }, fixed].map(levelRule))
      .toEqual(['highest level − 2', 'highest level', null]);
    expect(highestLevel([{ level: 12 }, { level: 30 }])).toBe(30);
    expect(highestLevel([])).toBeNull();
  });
});
