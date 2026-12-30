interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Roark', badge: 'Coal Badge' },
  { id: 'gym-2', title: 'Gym 2: Gardenia', badge: 'Forest Badge' },
  { id: 'gym-3', title: 'Gym 3: Maylene', badge: 'Cobble Badge' },
  { id: 'gym-4', title: 'Gym 4: Crasher Wake', badge: 'Fen Badge' },
  { id: 'gym-5', title: 'Gym 5: Fantina', badge: 'Relic Badge' },
  { id: 'gym-6', title: 'Gym 6: Byron', badge: 'Mine Badge' },
  { id: 'gym-7', title: 'Gym 7: Candice', badge: 'Icicle Badge' },
  { id: 'gym-8', title: 'Gym 8: Volkner', badge: 'Beacon Badge' },
  { id: 'team-galactic', title: 'Team Galactic' },
  { id: 'elite-four', title: 'Elite Four & Champion' },
  { id: 'rival', title: 'Rival' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];
