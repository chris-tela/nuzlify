interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'starter', title: 'Your Starter: Pikachu' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Brock', badge: 'Boulder Badge' },
  { id: 'gym-2', title: 'Gym 2: Misty', badge: 'Cascade Badge' },
  { id: 'gym-3', title: 'Gym 3: Lt. Surge', badge: 'Thunder Badge' },
  { id: 'gym-4', title: 'Gym 4: Erika', badge: 'Rainbow Badge' },
  { id: 'gym-5', title: 'Gym 5: Koga', badge: 'Soul Badge' },
  { id: 'gym-6', title: 'Gym 6: Sabrina', badge: 'Marsh Badge' },
  { id: 'gym-7', title: 'Gym 7: Blaine', badge: 'Volcano Badge' },
  { id: 'gym-8', title: 'Gym 8: Giovanni', badge: 'Earth Badge' },
  { id: 'elite-four', title: 'Elite Four' },
  { id: 'champion', title: 'Champion Rival' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];
