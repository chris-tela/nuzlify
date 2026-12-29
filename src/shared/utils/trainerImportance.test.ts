import { describe, expect, it } from 'vitest';
import type { Trainer } from '../types/trainer';
import { importanceOptions, importanceSubtitle, matchesImportance } from './trainerImportance';

const trainer = (over: Partial<Trainer>): Trainer => ({
  id: 1, generation: 15, game_names: ['run-and-bun'], trainer_name: 'Leader Brawly', trainer_image: '',
  location: 'Dewford Gym', route_id: null, is_important: true, importance_reason: 'gym_leader',
  starter_filter: null, battle_order: 1, difficulty: null, pokemon: [], ...over,
});

const brawly = trainer({ is_boss: true });
const grunt = trainer({ id: 2, trainer_name: 'Team Aqua Grunt', importance_reason: 'boss', is_boss: true });
const youngster = trainer({ id: 3, is_important: false, importance_reason: null });
const roxanne = trainer({ id: 4 }); // a gym leader in a game without level-cap bosses

describe('importance with level-cap bosses', () => {
  it('lists Boss as a filter once, next to the reasons', () => {
    expect(importanceOptions([brawly, grunt, youngster, roxanne])).toEqual([
      { value: 'boss', label: 'Boss' },
      { value: 'gym leader', label: 'Gym Leader' },
    ]);
  });

  it('a boss gym leader matches both filters', () => {
    expect(matchesImportance(brawly, 'gym leader')).toBe(true);
    expect(matchesImportance(brawly, 'boss')).toBe(true);
    expect(matchesImportance(roxanne, 'boss')).toBe(false);
    expect(matchesImportance(youngster, 'boss')).toBe(false);
  });

  it('subtitles add Boss without repeating it', () => {
    expect(importanceSubtitle(brawly)).toBe('Gym Leader · Boss');
    expect(importanceSubtitle(grunt)).toBe('Boss');
    expect(importanceSubtitle(roxanne)).toBe('Gym Leader');
    expect(importanceSubtitle(youngster)).toBeNull();
  });

  it('a kind of boss is not also listed as Boss', () => {
    const karin = trainer({ importance_reason: 'stratum_boss', is_boss: true });
    const narmer = trainer({ importance_reason: 'lord_of_the_sea' });
    expect(importanceSubtitle(karin)).toBe('Stratum Boss');
    expect(importanceSubtitle(narmer)).toBe('Lord of the Sea');
    expect(importanceOptions([karin, narmer]).map((o) => o.value)).toEqual(['lord of the sea', 'stratum boss']);
  });
});
