interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Falkner (Flying)', badge: 'Zephyr Badge' },
  { id: 'gym-2', title: 'Gym 2: Bugsy (Bug)', badge: 'Hive Badge' },
  { id: 'gym-3', title: 'Gym 3: Whitney (Normal)', badge: 'Plain Badge' },
  { id: 'gym-4', title: 'Gym 4: Morty (Ghost)', badge: 'Fog Badge' },
  { id: 'flex-gyms', title: 'Gyms 5-7: Chuck, Jasmine & Pryce' },
  { id: 'gym-8', title: 'Gym 8: Clair (Dragon)', badge: 'Rising Badge' },
  { id: 'elite-four', title: 'Elite Four & Champion Lance' },
  { id: 'kanto', title: 'Kanto Gyms' },
  { id: 'rockets', title: 'Team Rocket' },
  { id: 'rival', title: 'Rival' },
  { id: 'postgame', title: 'Red & Postgame' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];

// Highest level on each boss team (repo trainers_hns.party), the usual Nuzlocke cap.
// Chuck, Jasmine and Pryce scale with badge order, so their caps are ranges.
export const LEVEL_CAPS: Record<string, string> = {
  'gym-1': '11',
  'gym-2': '16',
  'gym-3': '21',
  'gym-4': '25',
  'chuck': '31-38',
  'jasmine': '36-38',
  'pryce': '33-38',
  'gym-8': '45',
  'elite-four': '56',
  'kanto': '60-69',
  'red': '93',
};
