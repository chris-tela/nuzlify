/**
 * The damage calculator with Pokemon Radical Red's battle.json: reworked moves keep the
 * official traits the hack left alone, and its abilities and Mega Evolutions count.
 */
import { describe, expect, it } from 'vitest';
import { calcDamage, getMegaForm, ownedToSmogon, trainerToSmogon } from './damageCalc';
import { battleRulesFor, fightEffectFor, withHackItemResults, withHackItems } from './romhackBattle';
import type { Pokemon } from '../types/pokemon';
import type { TrainerPokemon } from '../types/trainer';

const gameName = 'radical-red';
const STATS = { hp: 100, attack: 100, defense: 100, special_attack: 100, special_defense: 100, speed: 100 };

const mon = (over: Partial<TrainerPokemon> & { base_stats?: Record<string, number> } = {}) =>
  trainerToSmogon({ name: 'snorlax', level: 50, types: ['normal'], ability: 'Insomnia', moves: [], base_stats: STATS, ...over } as TrainerPokemon, 9, { gameName });
const hit = (move: string, attacker = mon(), defender = mon()) => calcDamage(9, attacker, defender, move);

describe('Radical Red items', () => {
  const row = { name: 'booster-energy', description: null, sprite: null };
  it('describes and finds items the app has no entry for, in this game only', () => {
    expect(withHackItems(gameName, [row])[0].description).toMatch(/Protosynthesis/);
    expect(withHackItems('emerald', [row])[0].description).toBeNull();
    expect(withHackItemResults(gameName, 'booster', []).map((r) => r.name)).toEqual(['booster-energy']);
    expect(withHackItemResults('emerald', 'booster', [])).toEqual([]);
  });
});

describe('Radical Red battle rules', () => {
  it('keeps the recoil, drain and sure crits of an official move it changed', () => {
    const rules = battleRulesFor(gameName)!;
    expect(Object.values(rules.moves).some((m) => m.extends)).toBe(true);
    expect(hit('beat-up').maxDamage).toBeGreaterThan(0);
  });

  it('gives Sonic Slash more power the faster its user is', () => {
    const slow = hit('sonic-slash').maxDamage;
    const fast = hit('sonic-slash', mon({ base_stats: { ...STATS, speed: 255 } }), mon({ base_stats: { ...STATS, speed: 5 } })).maxDamage;
    expect(fast / slow).toBeGreaterThan(1.6);
  });

  it('applies ability multipliers only to the moves they are for', () => {
    const feline = mon({ ability: 'Feline Prowess' });
    expect(hit('swift', feline).maxDamage).toBeGreaterThan(hit('swift').maxDamage * 1.9);
    expect(hit('body-slam', feline).maxDamage).toBe(hit('body-slam').maxDamage);
    expect(hit('night-shade', feline, mon({ types: ['psychic'] })).maxDamage).toBe(50);
    expect(hit('low-kick', mon({ ability: 'Striker' })).maxDamage).toBeGreaterThan(hit('low-kick').maxDamage);
  });

  it('halves super effective damage on Primal Armor and blocks Rock on Mountaineer', () => {
    const plain = hit('close-combat').maxDamage;
    expect(hit('close-combat', mon(), mon({ ability: 'Primal Armor' })).maxDamage).toBe(Math.floor(plain / 2));
    expect(hit('body-slam', mon(), mon({ ability: 'Primal Armor' })).maxDamage).toBe(hit('body-slam').maxDamage);
    expect(hit('rock-slide', mon(), mon({ ability: 'Mountaineer' })).typeEffectiveness).toBe(0);
  });

  it('treats Blubber Defense as Multiscale', () => {
    const target = mon({ ability: 'Blubber Defense' });
    expect(hit('body-slam', mon(), target).maxDamage).toBeLessThan(hit('body-slam').maxDamage * 0.6);
  });

  it('uses the hack\'s own Mega Evolutions', () => {
    expect(getMegaForm('venusaur', 'venusaurite', 9, gameName)).toBe('Venusaur-Mega');
    const venusaur = { name: 'venusaur', level: 50, types: ['grass', 'poison'], ability: 'chlorophyll', base_stats: STATS, held_item: 'venusaurite' } as unknown as Pokemon;
    const mega = ownedToSmogon(venusaur, 9, true, undefined, 'Venusaur-Mega', { gameName });
    const listed = battleRulesFor(gameName)!.megas!.find((m) => m.form === 'venusaur-mega')!;
    expect(mega.ability).toBe(listed.ability);
    expect(mega.species.baseStats.def).toBe(listed.base_stats.defense);
    expect(getMegaForm('venusaur', 'leftovers', 9, gameName)).toBeNull();
  });

  it('builds every Mega form, including the Gigantamax ones', () => {
    for (const { species, item, form, base_stats } of battleRulesFor(gameName)!.megas!) {
      const name = getMegaForm(species, item, 9, gameName);
      const owned = { name: species, level: 50, types: ['normal'], ability: null, base_stats: STATS } as unknown as Pokemon;
      const mega = ownedToSmogon(owned, 9, true, undefined, name, { gameName });
      expect(mega.species.baseStats.atk, form).toBe(base_stats.attack);
      expect(mega.weightkg, form).toBeGreaterThan(0);
      expect(calcDamage(9, mega, mon(), 'body-slam').maxDamage, form).toBeGreaterThan(0);
    }
  });

  it('shows a fight\'s own rule in the difficulty that has it', () => {
    const effect = battleRulesFor(gameName)!.fight_effects!.find((f) => f.difficulty === 'Hardcore')!;
    expect(fightEffectFor({ game_names: [gameName], ...effect })).toBe(effect.effect);
    expect(fightEffectFor({ game_names: ['firered'], ...effect })).toBeNull();
  });
});
