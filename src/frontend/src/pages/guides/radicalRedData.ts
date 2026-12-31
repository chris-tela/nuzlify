import { romhackFor, type RomhackLevelCap } from '../../utils/romhackMeta';

export const TABLE_OF_CONTENTS: { id: string; title: string }[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'difficulty', title: 'Normal and Hardcore' },
  { id: 'level-caps', title: 'Level Caps' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Brock' },
  { id: 'gym-2', title: 'Gym 2: Misty' },
  { id: 'gym-3', title: 'Gym 3: Lt. Surge' },
  { id: 'gym-4', title: 'Gym 4: Erika' },
  { id: 'gym-5', title: 'Gym 5: Sabrina' },
  { id: 'gym-6', title: 'Gym 6: Koga' },
  { id: 'gym-7', title: 'Gym 7: Blaine' },
  { id: 'gym-8', title: 'Gym 8: Clair' },
  { id: 'rocket', title: 'Team Rocket' },
  { id: 'rival', title: 'Rival, Brendan and May' },
  { id: 'elite-four', title: 'Elite Four & Champion' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];

/** The hack's level caps, from its meta.json (the same ones the trainer cards show). */
export const LEVEL_CAPS: RomhackLevelCap[] = romhackFor('radical-red')?.levelCaps ?? [];

export function capIn(cap: RomhackLevelCap, difficulty: string): number {
  return cap.cap_by_difficulty?.[difficulty] ?? cap.cap;
}
