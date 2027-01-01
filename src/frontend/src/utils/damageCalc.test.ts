import { describe, expect, test } from 'vitest';
import { Pokemon as SmogonPokemon } from '@smogon/calc';
import {
  calcDamage,
  getGeneration,
  getKOLabel,
  getMegaForm,
  isScarletViolet,
  ownedToSmogon,
  resolveTrainerAbility,
  trainerToSmogon,
} from './damageCalc';
import type { TrainerPokemon } from '../types/trainer';
import type { Pokemon } from '../types/pokemon';

function trainerMon(overrides: Partial<TrainerPokemon>): TrainerPokemon {
  return {
    name: 'houndoom',
    poke_id: 229,
    level: 33,
    ability: null,
    item: null,
    nature: 'Hardy',
    moves: [],
    stats: null,
    ...overrides,
  };
}

// Rom hacks report generation_id 10+ (their own bucket), so the calc falls
// back to the name table. Each entry must match the hack's battle mechanics.
describe('rom hack generation mapping', () => {
  test.each([
    ['unbound', 10, 8],               // CFRU: Fairy, megas, Gen 8 moves
    ['heart-and-soul', 11, 9],        // pokeemerald-expansion: Gen 9 moves/items/abilities
    ['renegade-platinum', 12, 7],
    ['emerald-kaizo', 13, 3],         // Gen 3 mechanics, no physical/special split
    ['blaze-black-2-redux', 14, 8],
    ['volt-white-2-redux', 14, 8],
    ['run-and-bun', 15, 8],           // Gen 8 mechanics: Fairy, split, megas
    ['sacred-gold', 9000, 4],         // Gen 4 with some Gen 5 move powers (battle.json)
    ['storm-silver', 9000, 4],
    ['odyssey', 16, 9],               // Gen 9 species and moves, plus its battle.json
  ])('%s (generation_id %i) calcs as gen %i', (game, generationId, expected) => {
    expect(getGeneration(game, generationId)).toBe(expected);
  });
});

// Heart & Soul calcs as gen 9 for its moves, but has no Terastallization.
test('only Scarlet/Violet offer Tera, not other gen 9 games', () => {
  expect(isScarletViolet('scarlet')).toBe(true);
  expect(isScarletViolet('Violet')).toBe(true);
  expect(isScarletViolet('heart-and-soul')).toBe(false);
});

describe('moves newer than the calc generation', () => {
  // Emerald Kaizo keeps Gen 3 mechanics but gives trainers Gen 4/5 moves.
  test('a Gen 5 move calculates in a Gen 3 game instead of erroring', () => {
    const spearow = trainerMon({ name: 'spearow', level: 16, moves: ['Drill Run'] });
    const attacker = trainerToSmogon(spearow, 3);
    const defender = new SmogonPokemon(3, 'Pikachu', { level: 16 });

    const result = calcDamage(3, attacker, defender, 'Drill Run');

    expect(result.maxDamage).toBeGreaterThan(0);
    expect(result.typeEffectiveness).toBe(2);
  });

  test('the borrowed move follows Gen 3 type-based physical/special rules', () => {
    // Shadow Ball is special from Gen 4 on, but Ghost is a physical type in Gen 3.
    // X-Scissor is not in the Gen 3 dex; Bug is physical in Gen 3.
    const attacker = new SmogonPokemon(3, 'Scyther', { level: 50 });
    const defender = new SmogonPokemon(3, 'Exeggutor', { level: 50 });

    const result = calcDamage(3, attacker, defender, 'X-Scissor');

    expect(result.description).toMatch(/\bAtk\b/);
  });
});

describe('moves that deal no damage', () => {
  test('a type immunity reports "No effect" instead of a calculation error', () => {
    const houndoom = trainerToSmogon(trainerMon({ moves: ['Thunder Fang'] }), 8);
    const swampert = new SmogonPokemon(8, 'Swampert', { level: 33 });

    const result = calcDamage(8, houndoom, swampert, 'Thunder Fang');

    expect(result.maxDamage).toBe(0);
    expect(result.hitsToKO).toBeNull();
    expect(result.typeEffectiveness).toBe(0);
    expect(getKOLabel(result)).toBe('No effect');
  });

  test('an ability immunity reports "No effect" too', () => {
    const charizard = new SmogonPokemon(8, 'Charizard', { level: 33 });
    const houndoom = trainerToSmogon(trainerMon({ ability: 'Flash Fire' }), 8);

    const result = calcDamage(8, charizard, houndoom, 'Flamethrower');

    expect(result.maxDamage).toBe(0);
    expect(getKOLabel(result)).toBe('No effect');
  });
});

describe('"base → mega" ability strings', () => {
  test('resolveTrainerAbility picks the base ability before mega evolving', () => {
    expect(resolveTrainerAbility('Flash Fire → Solar Power', false)).toBe('Flash Fire');
  });

  test('resolveTrainerAbility picks the ability after the arrow once mega evolved', () => {
    expect(resolveTrainerAbility('Flash Fire → Solar Power', true)).toBe('Solar Power');
  });

  test('resolveTrainerAbility leaves plain abilities alone', () => {
    expect(resolveTrainerAbility('Intimidate', false)).toBe('Intimidate');
    expect(resolveTrainerAbility('Intimidate', true)).toBe('Intimidate');
    expect(resolveTrainerAbility(null, true)).toBeNull();
  });

  test('trainerToSmogon applies the base ability to the unevolved form', () => {
    const mon = trainerMon({ ability: 'Flash Fire → Solar Power', item: 'houndoominite' });

    expect(trainerToSmogon(mon, 8).ability).toBe('Flash Fire');
  });

  test('trainerToSmogon applies the mega ability to the mega form', () => {
    const mon = trainerMon({ ability: 'Flash Fire → Solar Power', item: 'houndoominite' });
    const megaForm = getMegaForm(mon.name, mon.item, 8);

    const mega = trainerToSmogon(mon, 8, undefined, megaForm);

    expect(mega.name).toBe('Houndoom-Mega');
    expect(mega.ability).toBe('Solar Power');
  });
});

// Rom hack trainer docs spell species their own way; each must still resolve
// to a calc species or the whole 1v1 panel renders empty.
describe('rom hack species names', () => {
  test.each([
    ['Nidoran ♀', 29, 7, 'Nidoran-F'],        // Renegade Platinum
    ['Nidoran ♂', 32, 7, 'Nidoran-M'],
    ['Nidoran♀', 29, 8, 'Nidoran-F'],         // BB2/VW2 Redux
    ['Nidoran♂', 32, 8, 'Nidoran-M'],
    ['Nidoran', 29, 3, 'Nidoran-F'],          // Emerald Kaizo: gender only via poke_id
    ['Nidoran', 32, 3, 'Nidoran-M'],
    ['Wormadam (P)', 413, 7, 'Wormadam'],
    ['Wormadam (S)', 10004, 7, 'Wormadam-Sandy'],
    ['Wormadam (T)', 10005, 7, 'Wormadam-Trash'],
    ['Rotom-Base', 479, 8, 'Rotom'],
    ['Pikachu-Starter', 10158, 9, 'Pikachu'], // Heart & Soul
    ['Deoxys-F', 386, 3, 'Deoxys'],
    ['Aegislash', 681, 8, 'Aegislash-Shield'], // Unbound
  ])('%s (poke_id %i) resolves in gen %i as %s', (name, pokeId, gen, expected) => {
    const mon = trainerToSmogon(trainerMon({ name, poke_id: pokeId }), gen as 3 | 7 | 8 | 9);

    expect(mon.name).toBe(expected);
  });
});

describe('old move spellings', () => {
  test.each([
    ['Faint Attack'],
    ['Vice Grip'],
    ['Hi Jump Kick'],
    ['SmellingSalt'],
  ])('%s calculates under its current name', (oldName) => {
    const attacker = new SmogonPokemon(9, 'Hitmonlee', { level: 50 });
    const defender = new SmogonPokemon(9, 'Snorlax', { level: 50 });

    const result = calcDamage(9, attacker, defender, oldName);

    expect(result.maxDamage).toBeGreaterThan(0);
  });
});

test('an unrecognised nature is treated as neutral instead of breaking the calc', () => {
  const defender = new SmogonPokemon(7, 'Snorlax', { level: 30 });
  const neutral = trainerToSmogon(trainerMon({ name: 'grotle', nature: null }), 7);
  const placeholder = trainerToSmogon(trainerMon({ name: 'grotle', nature: 'Nature' }), 7);

  const expected = calcDamage(7, neutral, defender, 'Seed Bomb');
  const result = calcDamage(7, placeholder, defender, 'Seed Bomb');

  expect(result.maxDamage).toBe(expected.maxDamage);
});

// Typos and placeholders in trainer docs ("Heatt Wave", "default moveset")
// match no move in any generation; they must not read as an immunity.
test('a move unknown to every generation is reported as unknown, not "No effect"', () => {
  const attacker = new SmogonPokemon(8, 'Typhlosion', { level: 50 });
  const defender = new SmogonPokemon(8, 'Snorlax', { level: 50 });

  const result = calcDamage(8, attacker, defender, 'Heatt Wave');

  expect(result.description).toBe('Unknown move');
  expect(getKOLabel(result)).not.toBe('No effect');
});

// Unbound-only moves exist in no generation's dex. Data from the Unbound wiki.
describe('Unbound custom moves', () => {
  test('Leech Fang is an 80 BP physical Bug move', () => {
    const attacker = new SmogonPokemon(8, 'Araquanid', { level: 50 });
    const bugWeak = new SmogonPokemon(8, 'Tangela', { level: 50 });

    const result = calcDamage(8, attacker, bugWeak, 'Leech Fang');
    const reference = calcDamage(8, attacker, bugWeak, 'Leech Life'); // Gen 7+: 80 BP Bug, physical

    expect(result.description).toMatch(/\bAtk\b/);
    expect(result.typeEffectiveness).toBe(2);
    expect(result.maxDamage).toBe(reference.maxDamage);
  });

  test('Metal Bash is a 40 BP physical Steel move', () => {
    const attacker = new SmogonPokemon(8, 'Beldum', { level: 20 });
    const rockType = new SmogonPokemon(8, 'Geodude', { level: 20 });

    const result = calcDamage(8, attacker, rockType, 'Metal Bash');
    const reference = calcDamage(8, attacker, rockType, 'Metal Claw'); // 50 BP Steel, physical

    expect(result.description).toMatch(/\bAtk\b/);
    expect(result.typeEffectiveness).toBe(2);
    expect(result.maxDamage).toBeGreaterThan(0);
    expect(result.maxDamage).toBeLessThan(reference.maxDamage);
  });
});

// Save import stores items its tables don't know as "item-#<id>" (e.g.
// Gardevoir holding Gardevoirite in Alpha Sapphire). The calc crashed on them,
// so every move into that Pokemon showed 0 damage ("Calculation error").
describe('held items the calc does not know', () => {
  const owned = (held_item: string | null) => ({
    id: 9125, game_file_id: 1, poke_id: 282, name: 'gardevoir', nickname: null,
    nature: 'Timid', ability: 'trace', types: ['psychic', 'fairy'], level: 55,
    gender: null, status: 'Party', caught_on: null, evolution_data: null,
    moves: ['Hyper Voice'], ivs: null, evs: null, held_item,
  }) as unknown as Pokemon;

  test('a placeholder item is dropped and the Pokemon still takes damage', () => {
    const gardevoir = ownedToSmogon(owned('item-#657'), 6);
    expect(gardevoir.item).toBeUndefined();
    const sharpedo = trainerToSmogon(trainerMon({ name: 'sharpedo', poke_id: 319, level: 30, moves: ['Ice Fang'] }), 6);
    const result = calcDamage(6, sharpedo, gardevoir, 'Ice Fang');
    expect(result.description).not.toBe('Calculation error');
    expect(result.maxDamage).toBeGreaterThan(0);
  });

  test('a placeholder trainer item is dropped too', () => {
    expect(trainerToSmogon(trainerMon({ item: 'item-#540' }), 5).item).toBeUndefined();
  });

  test('known items keep the name the calc uses', () => {
    expect(ownedToSmogon(owned('kings-rock'), 4).item).toBe("King's Rock");
    expect(ownedToSmogon(owned('choice-specs'), 4).item).toBe('Choice Specs');
  });
});

// Save import stores IVs/EVs flat ({hp, attack, sp_attack, ...}); the calc only
// read the structured {system, values} shape, so imported Pokemon were
// calculated with perfect IVs and no EVs.
describe('IVs and EVs from save import', () => {
  const flat = (v: number) => ({ hp: v, attack: v, defense: v, speed: v, sp_attack: v, sp_defense: v });
  const mon = (ivs: unknown, evs: unknown, name = 'gardevoir') => ({
    id: 1, game_file_id: 1, poke_id: 0, name, nickname: null,
    nature: 'Hardy', ability: null, types: ['psychic'], level: 50,
    gender: null, status: 'Party', caught_on: null, evolution_data: null,
    moves: [], ivs, evs, held_item: null,
  }) as unknown as Pokemon;

  test('flat Gen 3+ IVs and EVs are used', () => {
    const imported = ownedToSmogon(mon(flat(4), { ...flat(0), sp_attack: 252 }), 6);
    expect(imported.ivs).toMatchObject({ hp: 4, atk: 4, spa: 4, spd: 4, spe: 4 });
    expect(imported.evs).toMatchObject({ spa: 252, atk: 0 });
    const defaults = ownedToSmogon(mon(null, null), 6);
    expect(imported.stats.atk).toBeLessThan(defaults.stats.atk);
  });

  test('flat values give the same Pokemon as the structured shape', () => {
    const structured = ownedToSmogon(mon(
      { system: 'iv', values: Object.fromEntries(
        ['hp', 'attack', 'defense', 'special_attack', 'special_defense', 'speed']
          .map((k) => [k, { min: 9, max: 9, pinned: 9 }])) },
      { system: 'ev', values: { hp: 0, attack: 100, defense: 0, special_attack: 0, special_defense: 0, speed: 0 } },
    ), 5);
    const imported = ownedToSmogon(mon(flat(9), { ...flat(0), attack: 100 }), 5);
    expect(imported.stats).toEqual(structured.stats);
  });

  test('Gen 1-2 DVs reach the calc on its IV scale, Special included', () => {
    const imported = ownedToSmogon(mon(flat(4), flat(0), 'alakazam'), 1);
    expect(imported.ivs).toMatchObject({ atk: 8, def: 8, spa: 8, spd: 8, spe: 8 });
    // Alakazam Gen 1 base Special 135; the calc adds max stat exp (+63).
    expect(imported.rawStats.spa).toBe(Math.floor((((135 + 4) * 2 + 63) * 50) / 100) + 5);
  });

  test('Gen 1-2 default DVs are 15, not halved to 7', () => {
    const defaults = ownedToSmogon(mon(null, null, 'alakazam'), 2);
    expect(defaults.rawStats).toEqual(new SmogonPokemon(2, 'Alakazam', { level: 50 }).rawStats);
  });
});

// Randomizers and trades put Pokemon from later generations in older games.
// The calc's dex for the older gen lacks them, so building one threw and every
// matchup with it showed "Calculation error". From prod party Pokemon.
describe('species newer than the game generation', () => {
  const ownedMon = (name: string, level = 30) => ({
    id: 1, game_file_id: 1, poke_id: 1, name, nickname: null, nature: 'Hardy',
    ability: null, types: [], level, gender: null, status: 'Party', caught_on: null,
    evolution_data: null, moves: [], ivs: null, evs: null, held_item: null,
  }) as unknown as Pokemon;

  test.each([
    ['incineroar', 3], ['litten', 3], ['ribombee', 3], ['glimmora', 3], ['alcremie', 3],
    ['giratina', 3], ['budew', 3], ['annihilape', 4], ['tinkatink', 4], ['sandile', 4],
    ['pichu', 1], ['frillish-male', 5], ['zigzagoon-galar', 4],
  ] as const)('%s builds in gen %i and takes damage', (name, gen) => {
    const mon = ownedToSmogon(ownedMon(name), gen);
    const foe = new SmogonPokemon(gen, 'Rattata', { level: 30 });
    expect(calcDamage(gen, foe, mon, 'Ember').maxDamage).toBeGreaterThan(0);
    expect(calcDamage(gen, mon, foe, 'Tackle').maxDamage).toBeGreaterThan(0); // Rattata isn't a Ghost
  });

  test('types that gen lacks are dropped; pure Fairy becomes Normal', () => {
    expect(ownedToSmogon(ownedMon('ribombee'), 3).types).toEqual(['Bug']);
    expect(ownedToSmogon(ownedMon('alcremie'), 3).types).toEqual(['Normal']);
    expect(ownedToSmogon(ownedMon('incineroar'), 3).types).toEqual(['Fire', 'Dark']);
  });

  test('a regional form keeps its own typing', () => {
    expect(ownedToSmogon(ownedMon('zigzagoon-galar'), 4).types).toEqual(['Dark', 'Normal']);
  });

  test('borrowed base stats, and no ability before Gen 3', () => {
    expect(ownedToSmogon(ownedMon('incineroar', 50), 3).species.baseStats.atk).toBe(115);
    expect(ownedToSmogon(ownedMon('pichu'), 1).ability).toBeUndefined();
  });

  test('trainer Pokemon get the same fallback', () => {
    const mon = trainerToSmogon(trainerMon({ name: 'litten', poke_id: 725, level: 10 }), 3);
    expect(mon.types).toEqual(['Fire']);
  });
});

// A Classic run has the official species, so its Pokemon carry no base_stats,
// but the hack's changed moves still apply.
describe('Sacred Gold changed moves', () => {
  const game = { gameName: 'sacred-gold' };
  const snorlax = (base_stats: Pokemon['base_stats']) => ownedToSmogon(
    { name: 'snorlax', level: 50, nature: 'Hardy', types: ['normal'], moves: [], base_stats } as unknown as Pokemon,
    4, true, undefined, null, game,
  );
  const stats = { hp: 160, attack: 110, defense: 65, special_attack: 65, special_defense: 110, speed: 30 };

  test.each([['Complete', stats], ['Classic', null]])('Cut is Grass and Strength is Rock in %s', (_, base_stats) => {
    const golem = trainerToSmogon(trainerMon({ name: 'golem', types: ['rock', 'ground'] } as Partial<TrainerPokemon>), 4, game);
    const pidgeot = trainerToSmogon(trainerMon({ name: 'pidgeot', types: ['normal', 'flying'] } as Partial<TrainerPokemon>), 4, game);
    expect(calcDamage(4, snorlax(base_stats), golem, 'Cut').typeEffectiveness).toBe(4);
    expect(calcDamage(4, snorlax(base_stats), pidgeot, 'Strength').typeEffectiveness).toBe(2);
  });

  test('uses the Gen 4 chart: Steel resists Ghost and Dark, and Dragon hits Clefairy', () => {
    const steelix = trainerToSmogon(trainerMon({ name: 'steelix', types: ['steel', 'ground'] } as Partial<TrainerPokemon>), 4, game);
    const clefairy = trainerToSmogon(trainerMon({ name: 'clefairy', types: ['normal'] } as Partial<TrainerPokemon>), 4, game);
    expect(calcDamage(4, snorlax(null), steelix, 'Shadow Ball').typeEffectiveness).toBe(0.5);
    expect(calcDamage(4, snorlax(null), steelix, 'Crunch').typeEffectiveness).toBe(0.5);
    expect(calcDamage(4, snorlax(null), clefairy, 'Dragon Claw').typeEffectiveness).toBe(1);
  });
});
