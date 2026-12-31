interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'starters', title: 'Starter Pokemon' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Falkner', badge: 'Zephyr Badge' },
  { id: 'gym-2', title: 'Gym 2: Bugsy', badge: 'Hive Badge' },
  { id: 'gym-3', title: 'Gym 3: Whitney', badge: 'Plain Badge' },
  { id: 'gym-4', title: 'Gym 4: Morty', badge: 'Fog Badge' },
  { id: 'eusine', title: 'Eusine Battle' },
  { id: 'gym-5', title: 'Gym 5: Chuck', badge: 'Storm Badge' },
  { id: 'gym-6', title: 'Gym 6: Jasmine', badge: 'Mineral Badge' },
  { id: 'gym-7', title: 'Gym 7: Pryce', badge: 'Glacier Badge' },
  { id: 'gym-8', title: 'Gym 8: Clair', badge: 'Rising Badge' },
  { id: 'rival', title: 'Rival (Victory Road)' },
  { id: 'elite-four', title: 'Elite Four & Champion' },
  { id: 'kanto-gyms', title: 'Kanto Gym Leaders' },
  { id: 'red', title: 'Pkmn Trainer Red' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];
