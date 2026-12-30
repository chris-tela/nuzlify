interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'difficulty', title: 'Difficulty Modes' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Mirskle (Grass)' },
  { id: 'gym-2', title: 'Gym 2: Vega (Dark)' },
  { id: 'gym-3', title: 'Gym 3: Alice (Flying)' },
  { id: 'gym-4', title: 'Gym 4: Mel (Normal)' },
  { id: 'maxima', title: 'Successor Maxima' },
  { id: 'gym-5', title: 'Gym 5: Galavan (Electric)' },
  { id: 'gym-6', title: 'Gym 6: Big Mo (Fighting)' },
  { id: 'gym-7', title: 'Gym 7: Tessy (Water)' },
  { id: 'gym-8', title: 'Gym 8: Benjamin (Bug)' },
  { id: 'elite-four', title: 'Elite Four & Champion' },
  { id: 'shadows', title: 'The Shadows' },
  { id: 'rival', title: 'Rival (Axel)' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];

interface DifficultyLevelCaps {
  vanilla: number;
  difficult: number;
}

export const LEVEL_CAPS: Record<string, DifficultyLevelCaps> = {
  'gym-1': { vanilla: 15, difficult: 21 },
  'gym-2': { vanilla: 22, difficult: 27 },
  'gym-3': { vanilla: 30, difficult: 33 },
  'gym-4': { vanilla: 34, difficult: 37 },
  'maxima': { vanilla: 37, difficult: 41 },
  'gym-5': { vanilla: 42, difficult: 46 },
  'gym-6': { vanilla: 51, difficult: 53 },
  'gym-7': { vanilla: 56, difficult: 58 },
  'gym-8': { vanilla: 60, difficult: 62 },
  'elite-four': { vanilla: 66, difficult: 76 },
};
