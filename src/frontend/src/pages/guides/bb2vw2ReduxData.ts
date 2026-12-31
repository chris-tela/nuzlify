interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'difficulty', title: 'Difficulty Modes' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Cheren (Normal)', badge: 'Basic Badge' },
  { id: 'gym-2', title: 'Gym 2: Roxie (Poison)', badge: 'Toxic Badge' },
  { id: 'gym-3', title: 'Gym 3: Burgh (Bug)', badge: 'Insect Badge' },
  { id: 'gym-4', title: 'Gym 4: Elesa (Electric)', badge: 'Bolt Badge' },
  { id: 'gym-5', title: 'Gym 5: Clay (Ground)', badge: 'Quake Badge' },
  { id: 'gym-6', title: 'Gym 6: Skyla (Flying)', badge: 'Jet Badge' },
  { id: 'gym-7', title: 'Gym 7: Drayden (Dragon)', badge: 'Legend Badge' },
  { id: 'gym-8', title: 'Gym 8: Marlon (Water)', badge: 'Wave Badge' },
  { id: 'elite-four', title: 'Elite Four & Champion Iris' },
  { id: 'plasma', title: 'Team Plasma' },
  { id: 'rival', title: 'Rival (Hugh)' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];

export const DIFFICULTIES = ['Easy', 'Normal', 'Challenge'] as const;
export type Difficulty = typeof DIFFICULTIES[number];

// Highest level on each boss team per difficulty (Redux v1.4.1 wiki), the usual Nuzlocke cap.
export const LEVEL_CAPS: Record<string, Record<Difficulty, number>> = {
  'gym-1': { Easy: 12, Normal: 13, Challenge: 14 },
  'gym-2': { Easy: 20, Normal: 20, Challenge: 21 },
  'gym-3': { Easy: 27, Normal: 27, Challenge: 29 },
  'gym-4': { Easy: 34, Normal: 36, Challenge: 38 },
  'gym-5': { Easy: 43, Normal: 43, Challenge: 45 },
  'gym-6': { Easy: 49, Normal: 52, Challenge: 55 },
  'gym-7': { Easy: 61, Normal: 61, Challenge: 64 },
  'gym-8': { Easy: 60, Normal: 64, Challenge: 68 },
  'elite-four': { Easy: 75, Normal: 75, Challenge: 79 },
};
