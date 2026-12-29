import { describe, expect, test } from 'vitest';
import { formatConditionLabel, getConditionIcon, getEncounterMethodIcon, hasVisibleMethods, parseEncounters } from './encounterIcons';

describe('encounter icons', () => {
  test('method icons, including grouped methods', () => {
    expect(getEncounterMethodIcon('surf-spots')).toBe('/images/encounters/surf.png');
    expect(getEncounterMethodIcon('Walk')).toBe('/images/encounters/walk.png');
    expect(getEncounterMethodIcon('headbutt')).toBeNull();
  });

  test('condition icons', () => {
    expect(getConditionIcon('story-progress-x')).toBe('/images/conditions/story-progress.png');
    expect(getConditionIcon('time-night')).toBe('/images/conditions/time-night.png');
    expect(getConditionIcon('swarm')).toBeNull();
  });

  test('condition labels drop the repeated method', () => {
    expect(formatConditionLabel('headbutt-tree-common', 'headbutt')).toBe('common');
  });

  test('hasVisibleMethods', () => {
    expect(hasVisibleMethods(undefined)).toBe(false);
    expect(hasVisibleMethods([{ special: true }])).toBe(false);
    expect(hasVisibleMethods([{ special: true }, { special: false }])).toBe(true);
  });

  test('parseEncounters reads the API tuple shape', () => {
    const methods = [{ method: 'walk', rates: { default: 20 }, special: false }];
    expect(
      parseEncounters([[{ name: 'starly' }, { min_level: 2 }, { max_level: 4 }, { game_name: 'platinum' }, { region_name: 'sinnoh' }, methods]]),
    ).toEqual([{ pokemon: 'starly', minLevel: 2, maxLevel: 4, game_name: 'platinum', region: 'sinnoh', methods }]);
    expect(parseEncounters([[{}, {}, {}, {}, {}, null]])).toEqual([
      { pokemon: '', minLevel: 0, maxLevel: 0, game_name: '', region: '', methods: [] },
    ]);
  });
});
