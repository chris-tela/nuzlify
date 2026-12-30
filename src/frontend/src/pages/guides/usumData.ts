interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'trial-1', title: 'Trial 1: Ilima', badge: 'Normal' },
  { id: 'grand-trial-1', title: 'Grand Trial: Hala', badge: 'Melemele' },
  { id: 'trial-2', title: 'Trial 2: Lana', badge: 'Water' },
  { id: 'trial-3', title: 'Trial 3: Kiawe', badge: 'Fire' },
  { id: 'trial-4', title: 'Trial 4: Mallow', badge: 'Grass' },
  { id: 'grand-trial-2', title: 'Grand Trial: Olivia', badge: 'Akala' },
  { id: 'trial-5', title: 'Trial 5: Sophocles', badge: 'Electric' },
  { id: 'trial-6', title: 'Trial 6: Acerola', badge: 'Ghost' },
  { id: 'grand-trial-3', title: 'Grand Trial: Nanu', badge: 'Ula\'ula' },
  { id: 'trial-7', title: 'Trial 7: Dragon Trial', badge: 'Dragon' },
  { id: 'grand-trial-4', title: 'Grand Trial: Hapu', badge: 'Poni' },
  { id: 'trial-8', title: 'Trial 8: Mina', badge: 'Fairy' },
  { id: 'elite-four', title: 'Elite Four & Champion' },
  { id: 'ultra-necrozma', title: 'Ultra Necrozma' },
  { id: 'team-skull', title: 'Team Skull & Aether' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];
