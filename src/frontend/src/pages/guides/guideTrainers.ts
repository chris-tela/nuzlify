import type { Trainer } from '@nuzlify/shared/types/trainer';

/**
 * The nth fight (1-based, in battle order) against trainers named `name`; a
 * negative n counts from the last. Trainers fought more than once share one
 * name (Guzma, Maxie, the Unova Elite Four and their rematches), and the
 * important-trainers API returns them in battle order.
 */
export function nthTrainer(trainers: Trainer[] | undefined, name: string, n = 1): Trainer | null {
  const matches = trainers?.filter((t) => t.trainer_name === name) ?? [];
  return (n < 0 ? matches[matches.length + n] : matches[n - 1]) ?? null;
}

/** Every trainer named `name`, optionally only at `location` (starter or version variants of one fight). */
export function trainersNamed(trainers: Trainer[] | undefined, name: string, location?: string): Trainer[] {
  return trainers?.filter((t) => t.trainer_name === name && (!location || t.location === location)) ?? [];
}
