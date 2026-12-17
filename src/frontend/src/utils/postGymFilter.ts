/**
 * "Show me what's left after gym N" for the trainers page.
 *
 * The cut point for a gym is the battle_order of the Trainer row the gym is
 * linked to via gym.trainer_id. That link is resolved by matching the gym's
 * team, so it points at the gym battle itself rather than a rematch or any
 * other time the same leader is fought.
 */
import type { Trainer } from '../types/trainer';

export type GymSubtype = 'trial' | 'kahuna' | null;

/** The gym shape the API returns; only the fields this module needs. */
export interface RawGym {
  gym_number: number | string;
  trainer_id?: number | null;
  trainer_name?: string | null;
  location?: string | null;
  badge_name?: string | null;
  gym_subtype?: GymSubtype;
  difficulty?: string | null;
}

export interface GymCheckpoint {
  gymNumber: number;
  /** Trainers with a battle_order above this come after the gym. */
  battleOrder: number;
  label: string;
  subtype: GymSubtype;
}

function subtypeNoun(subtype: GymSubtype): string {
  if (subtype === 'trial') return 'Trial';
  if (subtype === 'kahuna') return 'Grand Trial';
  return 'Gym';
}

/**
 * Turn the gym list into the cut points worth offering.
 *
 * Gyms whose cut would hide a later gym are left out. That happens where a game
 * lets gyms be cleared in any order — Kanto in Gold/Silver/Crystal and HGSS —
 * so the source lists those leaders geographically and "after gym N" has no
 * single meaning. Offering such a cut would hide gyms the player has not
 * reached yet, which is worse than not offering it.
 */
export function buildGymCheckpoints(
  gyms: RawGym[],
  trainers: Trainer[]
): GymCheckpoint[] {
  const battleOrderById = new Map<number, Trainer>();
  for (const t of trainers) battleOrderById.set(t.id, t);

  // Difficulty-tiered games store one row per tier; the linked battle is the
  // same trainer, so the first row for a gym number wins.
  const byGymNumber = new Map<number, GymCheckpoint>();

  for (const g of gyms) {
    const gymNumber = Number(g.gym_number);
    if (!Number.isFinite(gymNumber)) continue;
    if (g.trainer_id == null) continue;
    if (byGymNumber.has(gymNumber)) continue;

    const linked = battleOrderById.get(g.trainer_id);
    if (!linked) continue;

    const name = g.trainer_name?.trim() || linked.trainer_name;
    const subtype = g.gym_subtype ?? null;

    byGymNumber.set(gymNumber, {
      gymNumber,
      battleOrder: linked.battle_order,
      subtype,
      label: `${subtypeNoun(subtype)} ${gymNumber} - ${name}`,
    });
  }

  return keepUsableCutPoints(
    Array.from(byGymNumber.values()).sort((a, b) => a.gymNumber - b.gymNumber)
  );
}

/**
 * Drop the checkpoints whose cut would hide a later one.
 *
 * Takes checkpoints in progression order. Walks backwards keeping the smallest
 * battle_order seen so far: a checkpoint is usable only if every later one
 * sits above it.
 */
export function keepUsableCutPoints(ordered: GymCheckpoint[]): GymCheckpoint[] {
  const usable: GymCheckpoint[] = [];
  let minLater = Number.POSITIVE_INFINITY;
  for (let i = ordered.length - 1; i >= 0; i--) {
    const checkpoint = ordered[i];
    if (checkpoint.battleOrder < minLater) {
      usable.push(checkpoint);
      minLater = checkpoint.battleOrder;
    }
  }

  return usable.reverse();
}

/**
 * Trainers fought after `gymNumber`, the gym leader excluded.
 *
 * Returns the list untouched when nothing is selected, or when the selection
 * has no checkpoint — a stale URL parameter should not blank the page.
 */
export function trainersAfterGym(
  trainers: Trainer[],
  checkpoints: GymCheckpoint[],
  gymNumber: number | null
): Trainer[] {
  if (gymNumber == null) return trainers;

  const checkpoint = checkpoints.find((c) => c.gymNumber === gymNumber);
  if (!checkpoint) return trainers;

  return trainers.filter((t) => t.battle_order > checkpoint.battleOrder);
}

/**
 * The "after gym N" cut a game file's badges reach: the highest beaten gym
 * that is offered as a cut point, or null when none is.
 *
 * A beaten gym with no cut point (no linked battle, or a gym in a game that
 * lets gyms be cleared in any order) is skipped rather than guessed, so the
 * fallback is an earlier cut, which only shows more trainers.
 */
export function checkpointForBadges(
  checkpoints: GymCheckpoint[],
  beatenGymNumbers: Iterable<number | string>
): number | null {
  const beaten = new Set<number>();
  for (const n of beatenGymNumbers) {
    const num = Number(n);
    if (Number.isFinite(num)) beaten.add(num);
  }
  let best: number | null = null;
  for (const c of checkpoints) {
    if (beaten.has(c.gymNumber) && (best == null || c.gymNumber > best)) best = c.gymNumber;
  }
  return best;
}
