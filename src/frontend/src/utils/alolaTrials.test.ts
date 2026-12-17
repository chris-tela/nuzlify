import { describe, expect, test } from 'vitest';
import { buildTrialCheckpoints, isAlolaGame } from './alolaTrials';
import { trainersAfterGym } from './postGymFilter';
import type { Trainer } from '../types/trainer';

function trainer(id: number, name: string, battleOrder = id): Trainer {
  return {
    id,
    generation: 7,
    game_names: ['ultra-sun', 'ultra-moon'],
    trainer_name: name,
    trainer_image: '',
    location: '',
    route_id: null,
    is_important: false,
    importance_reason: null,
    starter_filter: null,
    battle_order: battleOrder,
    difficulty: null,
    pokemon: [],
  };
}

const USUM_ORDER = [
  'Youngster Joey',
  'Totem Ilima',
  'Totem Ilima', // Sun's and Moon's Totem, stored as two rows
  'Rising Star Ian',
  'Island Kahuna Hala',
  'Totem Lana',
  'Totem Kiawe',
  'Totem Mallow',
  'Island Kahuna Olivia',
  'Totem Sophocles',
  'Totem Acerola',
  'Island Kahuna Nanu',
  'Totem Kommo-o',
  'Totem Mina',
  'Island Kahuna Hapu',
  'Team Skull Gladion',
];

const usum = () => USUM_ORDER.map((name, i) => trainer(i + 1, name));

describe('isAlolaGame', () => {
  test('covers both Alola pairs and nothing else', () => {
    for (const g of ['sun', 'moon', 'ultra-sun', 'ultra-moon']) expect(isAlolaGame(g)).toBe(true);
    for (const g of ['platinum', 'x', null, undefined]) expect(isAlolaGame(g)).toBe(false);
  });
});

describe('buildTrialCheckpoints', () => {
  test('offers every trial and grand trial in island-challenge order', () => {
    expect(buildTrialCheckpoints('ultra-sun', usum()).map((c) => c.label)).toEqual([
      "Ilima's Trial",
      'Melemele Grand Trial (Hala)',
      "Lana's Trial",
      "Kiawe's Trial",
      "Mallow's Trial",
      'Akala Grand Trial (Olivia)',
      "Sophocles' Trial",
      "Acerola's Trial",
      "Ula'ula Grand Trial (Nanu)",
      'Captainless Trial (Kommo-o)',
      "Mina's Trial",
      'Poni Grand Trial (Hapu)',
    ]);
  });

  test('Sun and Moon meet Hapu before the Captainless Trial, and have no Mina', () => {
    const rows = USUM_ORDER.filter((n) => n !== 'Totem Mina');
    // SM order: Nanu, Hapu, Kommo-o.
    const nanu = rows.indexOf('Island Kahuna Nanu');
    const sm = [...rows.slice(0, nanu + 1), 'Island Kahuna Hapu', 'Totem Kommo-o', 'Team Skull Gladion'];
    const labels = buildTrialCheckpoints('sun', sm.map((n, i) => trainer(i + 1, n))).map(
      (c) => c.label
    );
    expect(labels.slice(-3)).toEqual([
      "Ula'ula Grand Trial (Nanu)",
      'Poni Grand Trial (Hapu)',
      'Captainless Trial (Kommo-o)',
    ]);
  });

  test("cuts after both of Ilima's rows", () => {
    const rows = usum();
    const checkpoints = buildTrialCheckpoints('ultra-sun', rows);
    const left = trainersAfterGym(rows, checkpoints, 1).map((t) => t.trainer_name);
    expect(left[0]).toBe('Rising Star Ian');
    expect(left).not.toContain('Totem Ilima');
  });

  test('skips trials whose Totem still sits at the end of the list', () => {
    // The unfixed ordering: every Totem after the postgame.
    const kahunas = USUM_ORDER.filter((n) => !n.startsWith('Totem'));
    const totems = USUM_ORDER.filter((n) => n.startsWith('Totem'));
    const rows = [...kahunas, ...totems].map((n, i) => trainer(i + 1, n));
    expect(buildTrialCheckpoints('ultra-sun', rows).map((c) => c.label)).toEqual([
      'Melemele Grand Trial (Hala)',
      'Akala Grand Trial (Olivia)',
      "Ula'ula Grand Trial (Nanu)",
      'Poni Grand Trial (Hapu)',
    ]);
  });

  test('returns nothing for a game without trials', () => {
    expect(buildTrialCheckpoints('platinum', usum())).toEqual([]);
  });
});
