interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'versions', title: 'Complete vs Classic' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Roark (Rock)', badge: 'Coal Badge' },
  { id: 'gym-2', title: 'Gym 2: Gardenia (Grass)', badge: 'Forest Badge' },
  { id: 'gym-3', title: 'Gym 3: Fantina (Ghost)', badge: 'Relic Badge' },
  { id: 'gym-4', title: 'Gym 4: Maylene (Fighting)', badge: 'Cobble Badge' },
  { id: 'gym-5', title: 'Gym 5: Wake (Water)', badge: 'Fen Badge' },
  { id: 'gym-6', title: 'Gym 6: Byron (Steel)', badge: 'Mine Badge' },
  { id: 'gym-7', title: 'Gym 7: Candice (Ice)', badge: 'Icicle Badge' },
  { id: 'gym-8', title: 'Gym 8: Volkner (Electric)', badge: 'Beacon Badge' },
  { id: 'elite-four', title: 'Elite Four & Champion' },
  { id: 'galactic', title: 'Team Galactic' },
  { id: 'rival', title: 'Rival (Barry)' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];

// Highest level on each boss team (v1.3.0 trainer doc), the usual Nuzlocke cap.
export const LEVEL_CAPS: Record<string, number> = {
  'gym-1': 16,
  'gym-2': 26,
  'gym-3': 33,
  'gym-4': 39,
  'gym-5': 44,
  'gym-6': 52,
  'gym-7': 56,
  'gym-8': 62,
  'elite-four': 78,
};
