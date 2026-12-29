import { describe, expect, it } from 'vitest';
import type { Trainer } from '@nuzlify/shared/types/trainer';
import { nthTrainer, trainersNamed } from './guideTrainers';

const t = (id: number, trainer_name: string, location = 'X') => ({ id, trainer_name, location }) as Trainer;
const trainers = [t(1, 'Guzma', 'Malie Garden'), t(2, 'Plumeria'), t(3, 'Guzma', 'Shady House'), t(4, 'Guzma', 'Aether Paradise')];

describe('nthTrainer', () => {
  it('defaults to the first fight, not the last', () => {
    expect(nthTrainer(trainers, 'Guzma')?.id).toBe(1);
  });
  it('picks the nth fight and counts negative n from the end', () => {
    expect(nthTrainer(trainers, 'Guzma', 2)?.id).toBe(3);
    expect(nthTrainer(trainers, 'Guzma', -1)?.id).toBe(4);
  });
  it('returns null when there is no such fight', () => {
    expect(nthTrainer(trainers, 'Guzma', 4)).toBeNull();
    expect(nthTrainer(undefined, 'Guzma')).toBeNull();
  });
});

describe('trainersNamed', () => {
  it('filters by name and optionally location', () => {
    expect(trainersNamed(trainers, 'Guzma').map((x) => x.id)).toEqual([1, 3, 4]);
    expect(trainersNamed(trainers, 'Guzma', 'Shady House').map((x) => x.id)).toEqual([3]);
  });
});
