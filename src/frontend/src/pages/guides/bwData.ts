interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Cilan / Chili / Cress', badge: 'Trio Badge' },
  { id: 'gym-2', title: 'Gym 2: Lenora', badge: 'Basic Badge' },
  { id: 'gym-3', title: 'Gym 3: Burgh', badge: 'Insect Badge' },
  { id: 'gym-4', title: 'Gym 4: Elesa', badge: 'Bolt Badge' },
  { id: 'gym-5', title: 'Gym 5: Clay', badge: 'Quake Badge' },
  { id: 'gym-6', title: 'Gym 6: Skyla', badge: 'Jet Badge' },
  { id: 'gym-7', title: 'Gym 7: Brycen', badge: 'Freeze Badge' },
  { id: 'gym-8', title: 'Gym 8: Drayden / Iris', badge: 'Legend Badge' },
  { id: 'n-ghetsis', title: 'N & Ghetsis' },
  { id: 'elite-four', title: 'Elite Four & Champion' },
  { id: 'rivals', title: 'Rivals' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];
