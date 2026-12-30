interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Roxanne (Rock)', badge: 'Stone Badge' },
  { id: 'gym-2', title: 'Gym 2: Brawly (Fighting)', badge: 'Knuckle Badge' },
  { id: 'gym-3', title: 'Gym 3: Wattson (Electric)', badge: 'Dynamo Badge' },
  { id: 'gym-4', title: 'Gym 4: Flannery (Fire)', badge: 'Heat Badge' },
  { id: 'gym-5', title: 'Gym 5: Norman (Normal)', badge: 'Balance Badge' },
  { id: 'gym-6', title: 'Gym 6: Winona (Flying)', badge: 'Feather Badge' },
  { id: 'gym-7', title: 'Gym 7: Tate & Liza (Psychic)', badge: 'Mind Badge' },
  { id: 'gym-8', title: 'Gym 8: Wallace & Juan (Water)', badge: 'Rain Badge' },
  { id: 'elite-four', title: 'Elite Four & Champion' },
  { id: 'red', title: 'Pkmn Trainer Red' },
  { id: 'teams', title: 'Team Magma & Team Aqua' },
  { id: 'rival', title: 'Rivals (May, Brendan & Wally)' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];

// Highest level on each boss team (EK mastersheet), the usual Nuzlocke cap.
export const LEVEL_CAPS: Record<string, number> = {
  'gym-1': 15,
  'gym-2': 19,
  'gym-3': 29,
  'gym-4': 42,
  'gym-5': 48,
  'gym-6': 55,
  'gym-7': 70,
  'gym-8': 77,
  'elite-four': 100,
};
