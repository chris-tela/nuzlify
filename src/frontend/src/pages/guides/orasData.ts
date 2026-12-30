interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Roxanne', badge: 'Stone Badge' },
  { id: 'gym-2', title: 'Gym 2: Brawly', badge: 'Knuckle Badge' },
  { id: 'gym-3', title: 'Gym 3: Wattson', badge: 'Dynamo Badge' },
  { id: 'gym-4', title: 'Gym 4: Flannery', badge: 'Heat Badge' },
  { id: 'gym-5', title: 'Gym 5: Norman', badge: 'Balance Badge' },
  { id: 'gym-6', title: 'Gym 6: Winona', badge: 'Feather Badge' },
  { id: 'gym-7', title: 'Gym 7: Liza & Tate', badge: 'Mind Badge' },
  { id: 'gym-8', title: 'Gym 8: Wallace', badge: 'Rain Badge' },
  { id: 'elite-four', title: 'Elite Four & Champion' },
  { id: 'evil-team', title: 'Team Magma & Aqua' },
  { id: 'rival', title: 'Rival' },
  { id: 'wally', title: 'Wally' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];
