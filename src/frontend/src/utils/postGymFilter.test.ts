import { describe, it, expect } from 'vitest';
import { buildGymCheckpoints, checkpointForBadges, trainersAfterGym } from './postGymFilter';
import type { Trainer } from '../types/trainer';
import type { GymCheckpoint, RawGym } from './postGymFilter';

const trainer = (id: number, battle_order: number, trainer_name = `T${id}`): Trainer =>
  ({
    id,
    battle_order,
    trainer_name,
    generation: 1,
    game_names: ['red'],
    trainer_image: '',
    location: '',
    route_id: null,
    is_important: false,
    importance_reason: null,
    starter_filter: null,
    difficulty: null,
    pokemon: [],
  }) as Trainer;

const gym = (gym_number: number, trainer_id: number | null, extra: Partial<RawGym> = {}): RawGym => ({
  gym_number,
  trainer_id,
  trainer_name: `Leader ${gym_number}`,
  ...extra,
});

describe('buildGymCheckpoints', () => {
  it('resolves each gym to the battle_order of its linked trainer', () => {
    const trainers = [trainer(1, 10), trainer(2, 50), trainer(3, 90)];
    const gyms = [gym(1, 1), gym(2, 3)];

    const out = buildGymCheckpoints(gyms, trainers);

    expect(out.map((c) => [c.gymNumber, c.battleOrder])).toEqual([
      [1, 10],
      [2, 90],
    ]);
  });

  it('drops gyms with no linked trainer', () => {
    const trainers = [trainer(1, 10)];
    const out = buildGymCheckpoints([gym(1, 1), gym(2, null)], trainers);
    expect(out.map((c) => c.gymNumber)).toEqual([1]);
  });

  it('drops gyms whose linked trainer is missing from the list', () => {
    const out = buildGymCheckpoints([gym(1, 1), gym(2, 999)], [trainer(1, 10)]);
    expect(out.map((c) => c.gymNumber)).toEqual([1]);
  });

  it('collapses the duplicate rows difficulty-tiered games produce', () => {
    const trainers = [trainer(1, 10), trainer(2, 20)];
    const gyms = [
      gym(1, 1, { difficulty: 'normal' }),
      gym(1, 1, { difficulty: 'challenge' }),
      gym(2, 2, { difficulty: 'normal' }),
    ];
    expect(buildGymCheckpoints(gyms, trainers).map((c) => c.gymNumber)).toEqual([1, 2]);
  });

  it('orders by gym number regardless of input order', () => {
    const trainers = [trainer(1, 10), trainer(2, 20), trainer(3, 30)];
    const out = buildGymCheckpoints([gym(3, 3), gym(1, 1), gym(2, 2)], trainers);
    expect(out.map((c) => c.gymNumber)).toEqual([1, 2, 3]);
  });

  it('accepts gym_number as a string, as the API sends it', () => {
    const out = buildGymCheckpoints(
      [{ gym_number: '2', trainer_id: 1 }],
      [trainer(1, 10)]
    );
    expect(out[0].gymNumber).toBe(2);
  });

  describe('order-optional gyms', () => {
    // Kanto in GSC/HGSS can be cleared in any order, so the source lists those
    // leaders geographically. Cutting at such a gym would hide a later gym the
    // player has not reached, so those cut points are not offered at all.
    it('excludes a gym whose cut would hide a later gym', () => {
      const trainers = [
        trainer(1, 10),   // gym 1
        trainer(2, 20),   // gym 2
        trainer(3, 900),  // gym 3 — listed late
        trainer(4, 800),  // gym 4 — listed before gym 3
      ];
      const gyms = [gym(1, 1), gym(2, 2), gym(3, 3), gym(4, 4)];

      const out = buildGymCheckpoints(gyms, trainers);

      // Gym 3 (900) would hide gym 4 (800), so it is dropped. Gym 4 is the last
      // checkpoint and hides nothing, so it stays.
      expect(out.map((c) => c.gymNumber)).toEqual([1, 2, 4]);
    });

    it('keeps every gym when the ordering is clean', () => {
      const trainers = [trainer(1, 10), trainer(2, 20), trainer(3, 30)];
      const out = buildGymCheckpoints([gym(1, 1), gym(2, 2), gym(3, 3)], trainers);
      expect(out.map((c) => c.gymNumber)).toEqual([1, 2, 3]);
    });
  });

  describe('labels', () => {
    it('names ordinary gyms by number and leader', () => {
      const out = buildGymCheckpoints([gym(1, 1, { trainer_name: 'Brock' })], [trainer(1, 10)]);
      expect(out[0].label).toBe('Gym 1 - Brock');
    });

    it('calls Alola trials and grand trials what they are', () => {
      const trainers = [trainer(1, 10), trainer(2, 20)];
      const gyms = [
        gym(1, 1, { trainer_name: 'Totem Ilima', gym_subtype: 'trial' }),
        gym(2, 2, { trainer_name: 'Island Kahuna Hala', gym_subtype: 'kahuna' }),
      ];
      const out = buildGymCheckpoints(gyms, trainers);
      expect(out.map((c) => c.label)).toEqual([
        'Trial 1 - Totem Ilima',
        'Grand Trial 2 - Island Kahuna Hala',
      ]);
    });

    it('falls back to the linked trainer name when the gym row has none', () => {
      const out = buildGymCheckpoints(
        [{ gym_number: 1, trainer_id: 1 }],
        [trainer(1, 10, 'Leader Brock')]
      );
      expect(out[0].label).toBe('Gym 1 - Leader Brock');
    });
  });
});

describe('trainersAfterGym', () => {
  const trainers = [trainer(1, 10), trainer(2, 20), trainer(3, 30), trainer(4, 40)];
  const checkpoints = buildGymCheckpoints([gym(1, 2)], trainers); // gym 1 -> battle_order 20

  it('keeps only trainers past the gym battle', () => {
    expect(trainersAfterGym(trainers, checkpoints, 1).map((t) => t.id)).toEqual([3, 4]);
  });

  it('excludes the gym leader themselves, since the battle is done', () => {
    expect(trainersAfterGym(trainers, checkpoints, 1).map((t) => t.id)).not.toContain(2);
  });

  it('returns everything when no gym is selected', () => {
    expect(trainersAfterGym(trainers, checkpoints, null)).toHaveLength(4);
  });

  it('returns everything for a gym that has no checkpoint', () => {
    expect(trainersAfterGym(trainers, checkpoints, 99)).toHaveLength(4);
  });

  it('does not mutate the input', () => {
    const before = trainers.map((t) => t.id);
    trainersAfterGym(trainers, checkpoints, 1);
    expect(trainers.map((t) => t.id)).toEqual(before);
  });

  it('can empty the list when the gym is the last battle', () => {
    const late = buildGymCheckpoints([gym(1, 4)], trainers);
    expect(trainersAfterGym(trainers, late, 1)).toEqual([]);
  });
});

describe('checkpointForBadges', () => {
  const cut = (gymNumber: number): GymCheckpoint => ({
    gymNumber, battleOrder: gymNumber * 10, label: `Gym ${gymNumber}`, subtype: null,
  });
  const cuts = [cut(1), cut(2), cut(3), cut(5)];

  it('picks the highest beaten gym', () => {
    expect(checkpointForBadges(cuts, ['1', '2'])).toBe(2);
  });

  it('falls back to an earlier cut when the highest beaten gym has none', () => {
    // Gym 4 isn't offered (say, no linked battle): after gym 3 shows more, never fewer.
    expect(checkpointForBadges(cuts, [1, 2, 3, 4])).toBe(3);
  });

  it('is null with no badges, or none that are cut points', () => {
    expect(checkpointForBadges(cuts, [])).toBeNull();
    expect(checkpointForBadges(cuts, [4, 'x'])).toBeNull();
  });
});
