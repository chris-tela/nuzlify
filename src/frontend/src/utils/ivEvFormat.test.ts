import { describe, expect, test } from 'vitest';
import { normalizeEVs, normalizeIVs } from './ivEvFormat';

describe('normalizeIVs / normalizeEVs', () => {
  test('structured data passes through unchanged', () => {
    const ivs = { system: 'iv', values: { hp: { min: 1, max: 3, pinned: null } } };
    expect(normalizeIVs(ivs, 'iv')).toBe(ivs);
  });

  test('flat save-import data becomes pinned values with app keys', () => {
    expect(normalizeIVs({ hp: 5, sp_attack: 12 }, 'iv')).toEqual({
      system: 'iv',
      values: { hp: { min: 5, max: 5, pinned: 5 }, special_attack: { min: 12, max: 12, pinned: 12 } },
    });
    expect(normalizeEVs({ sp_defense: 40 }, 'ev')).toEqual({ system: 'ev', values: { special_defense: 40 } });
  });

  test('Gen 1-2 get a special key from sp_attack', () => {
    expect(normalizeIVs({ attack: 3, sp_attack: 7, sp_defense: 7 }, 'dv')?.values.special)
      .toEqual({ min: 7, max: 7, pinned: 7 });
    expect(normalizeEVs({ sp_attack: 900, sp_defense: 900 }, 'stat_exp')?.values.special).toBe(900);
  });

  test('empty or missing data is null', () => {
    expect(normalizeIVs(null, 'iv')).toBeNull();
    expect(normalizeIVs({}, 'iv')).toBeNull();
    expect(normalizeEVs({ note: 'x' }, 'ev')).toBeNull();
  });
});
