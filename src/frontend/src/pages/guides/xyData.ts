interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Viola', badge: 'Bug Badge' },
  { id: 'gym-2', title: 'Gym 2: Grant', badge: 'Cliff Badge' },
  { id: 'gym-3', title: 'Gym 3: Korrina', badge: 'Rumble Badge' },
  { id: 'gym-4', title: 'Gym 4: Ramos', badge: 'Plant Badge' },
  { id: 'gym-5', title: 'Gym 5: Clemont', badge: 'Voltage Badge' },
  { id: 'gym-6', title: 'Gym 6: Valerie', badge: 'Fairy Badge' },
  { id: 'gym-7', title: 'Gym 7: Olympia', badge: 'Psychic Badge' },
  { id: 'gym-8', title: 'Gym 8: Wulfric', badge: 'Iceberg Badge' },
  { id: 'elite-four', title: 'Elite Four & Champion' },
  { id: 'lysandre', title: 'Lysandre' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];
