import { describe, expect, test } from 'vitest';
import { calcDamage, ownedToSmogon, trainerToSmogon } from './damageCalc';
import {
  battleRulesFor,
  withHackAbilities,
  withHackMoveDetails,
  withHackMoveResults,
} from './romhackBattle';
import type { TrainerPokemon } from '../types/trainer';
import type { Pokemon } from '../types/pokemon';

const GAME = { gameName: 'odyssey' };
const FLAT = { hp: 100, attack: 100, defense: 100, special_attack: 100, special_defense: 100, speed: 100 };

function mon(overrides: Partial<TrainerPokemon>): TrainerPokemon {
  return {
    name: 'Mew', poke_id: 151, level: 50, ability: null, item: null, nature: 'Hardy', moves: [], stats: null,
    types: ['normal'], base_stats: FLAT,
    ...overrides,
  };
}

const calc = (move: string, attacker: Partial<TrainerPokemon>, defender: Partial<TrainerPokemon>, status?: 'brn') =>
  calcDamage(
    9, trainerToSmogon(mon(attacker), 9, GAME), trainerToSmogon(mon(defender), 9, GAME), move,
    undefined, false, undefined, undefined, undefined, undefined, status,
  );

describe('Odyssey type chart', () => {
  const effectiveness = (move: string, types: string[]) => calc(move, {}, { types }).typeEffectiveness;

  test.each([
    ['Dark Pulse', ['ice'], 0.5],      // new resistance
    ['Sludge Bomb', ['water'], 2],     // new weakness
    ['Sludge Bomb', ['steel', 'aether'], 0],
    ['Flamethrower', ['aether'], 0.5],
    ['Moonblast', ['dark'], 0.5],      // official Fairy move, now Aether
    ['Thunderbolt', ['water', 'flying'], 4],
    ['Earthquake', ['flying'], 0],
  ])('%s against %j is x%d', (move, types, expected) => {
    expect(effectiveness(move, types)).toBe(expected);
  });

  test('leaves other games on the official chart', () => {
    const ampharos = mon({ types: ['dark'] });
    const result = calcDamage(9, trainerToSmogon(ampharos, 9), trainerToSmogon(mon({ name: 'Glalie' }), 9), 'Dark Pulse');
    expect(result.typeEffectiveness).toBe(1);
    expect(battleRulesFor('run-and-bun')).toBeUndefined();
    expect(battleRulesFor(undefined)).toBeUndefined();
  });
});

describe('Odyssey species', () => {
  test("uses the hack's types and base stats, also when it has fewer types", () => {
    const claydol = trainerToSmogon(mon({ name: 'Claydol', types: ['steel'] }), 9, GAME);
    expect(claydol.clone().types).toEqual(['Steel']);
    expect(claydol.clone().species.baseStats.atk).toBe(100);
  });

  test('calculates species that only exist in the hack, with the stats the loader stored', () => {
    // Captain Cassian's Gorochu.
    const gorochu = trainerToSmogon(mon({
      name: 'Gorochu', poke_id: null, level: 60, nature: 'Timid', types: ['electric', 'fighting'],
      base_stats: { hp: 65, attack: 100, defense: 60, special_attack: 100, special_defense: 85, speed: 115 },
      ivs: { hp: 31, at: 31, df: 31, sa: 31, sd: 31, sp: 31 }, evs: { sa: 252, sp: 252 },
    }), 9, GAME);
    expect(gorochu.stats).toMatchObject({ hp: 166, atk: 128, def: 95, spa: 181, spd: 125, spe: 218 });
    expect(calcDamage(9, gorochu, trainerToSmogon(mon({}), 9, GAME), 'Aura Sphere').typeEffectiveness).toBe(2);
  });

  test("calcs the player's Pokemon with the overlay types and stats", () => {
    const vulpix = { name: 'vulpix', level: 50, types: ['fire', 'electric'], base_stats: FLAT, moves: [] } as unknown as Pokemon;
    const attacker = ownedToSmogon(vulpix, 9, true, undefined, null, GAME);
    expect(attacker.types).toEqual(['Fire', 'Electric']);
    expect(attacker.species.baseStats.hp).toBe(100);
  });
});

describe('Odyssey moves and abilities', () => {
  const max = (...args: Parameters<typeof calc>) => calc(...args).maxDamage;

  test('a new move deals damage of its own type', () => {
    // Rising Claw: Steel, 100 power. Iron Tail: the same.
    expect(max('Rising Claw', {}, {})).toBe(max('Iron Tail', {}, {}));
    expect(calc('Rising Claw', {}, { types: ['ice'] }).typeEffectiveness).toBe(2);
  });

  test('a reworked move uses its new power', () => {
    // Dig went from 80 to 100, which is Earthquake's power before the spread cut.
    expect(max('Dig', {}, {})).toBeGreaterThan(max('Bulldoze', {}, {}));
    expect(calc('Dig', {}, {}).description).toContain('Dig');
  });

  test('battles are doubles, so spread moves are cut to 75%', () => {
    const doubles = calc('Earthquake', {}, {}).maxDamage;
    const singles = calcDamage(9, trainerToSmogon(mon({ name: 'Porygon' }), 9), trainerToSmogon(mon({ name: 'Porygon' }), 9), 'Earthquake');
    expect(singles.maxDamage).toBeGreaterThan(0);
    // Dig has Earthquake's power here and hits one target.
    expect(doubles / max('Dig', {}, {})).toBeCloseTo(0.75, 1);
  });

  test('boosting abilities raise the damage of their type only', () => {
    expect(max('Psychic', { ability: 'Prism Lens' }, {}) / max('Psychic', {}, {})).toBeCloseTo(1.5, 1);
    expect(max('Ice Beam', { ability: 'Prism Lens' }, {})).toBe(max('Ice Beam', {}, {}));
  });

  test('Radiance turns Normal moves into Aether moves', () => {
    const result = calc('Body Slam', { ability: 'Radiance' }, { types: ['fighting'] });
    expect(result.typeEffectiveness).toBe(battleRulesFor('odyssey')!.type_chart.aether.fighting ?? 1);
  });

  test('a damaging move with no documented power says so', () => {
    const [name] = Object.values(battleRulesFor('odyssey')!.moves)
      .filter((m) => m.category !== 'status' && m.power == null && !m.calc_as)
      .map((m) => m.name);
    expect(calc(name, {}, {}).description).toMatch(/power varies/);
  });

  test('every damaging move calculates', () => {
    for (const move of Object.values(battleRulesFor('odyssey')!.moves)) {
      if (move.category === 'status' || (move.power == null && !move.calc_as)) continue;
      const result = calc(move.name, {}, { types: ['water'] });
      expect(result.maxDamage, move.name).toBeGreaterThan(0);
      expect(result.description, move.name).not.toBe('Unknown move');
    }
  });

  test('details, descriptions and search include them', () => {
    const detail = { requested_name: 'Rising Claw', name: 'rising-claw', type_name: null, pp: null, power: null, damage_class: null, effect: null };
    expect(withHackMoveDetails('odyssey', [detail])[0]).toMatchObject({ type_name: 'steel', power: 100, damage_class: 'physical' });
    expect(withHackMoveDetails('red', [detail])[0]).toBe(detail);
    expect(withHackAbilities('odyssey', [{ name: 'prism-lens', description: null }])[0].description).toMatch(/Psychic/);
    const official = [{ name: 'dig', type_name: 'ground' }];
    expect(withHackMoveResults('odyssey', 'rising c', official).map((r) => r.name)).toEqual(['rising-claw', 'dig']);
    expect(withHackMoveResults('odyssey', '', official)).toEqual(official);
  });
});
