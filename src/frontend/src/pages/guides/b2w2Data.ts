interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Cheren', badge: 'Basic Badge' },
  { id: 'gym-2', title: 'Gym 2: Roxie', badge: 'Toxic Badge' },
  { id: 'gym-3', title: 'Gym 3: Burgh', badge: 'Insect Badge' },
  { id: 'gym-4', title: 'Gym 4: Elesa', badge: 'Bolt Badge' },
  { id: 'gym-5', title: 'Gym 5: Clay', badge: 'Quake Badge' },
  { id: 'gym-6', title: 'Gym 6: Skyla', badge: 'Jet Badge' },
  { id: 'gym-7', title: 'Gym 7: Drayden', badge: 'Legend Badge' },
  { id: 'gym-8', title: 'Gym 8: Marlon', badge: 'Wave Badge' },
  { id: 'elite-four', title: 'Elite Four' },
  { id: 'champion', title: 'Champion Iris' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];
