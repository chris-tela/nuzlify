import { RUN_AND_BUN_CAPS } from '../../utils/levelCaps';

interface GuideSection {
  id: string;
  title: string;
  badge?: string;
}

// Run & Bun badge order: Brawly comes before Roxanne, Juan is the eighth
// leader and Wallace is the Champion (Mechanic Changes doc, level cap list).
export const TABLE_OF_CONTENTS: GuideSection[] = [
  { id: 'overview', title: 'Overview' },
  { id: 'level-caps', title: 'Level Caps' },
  { id: 'starters', title: 'Starter Selection' },
  { id: 'guaranteed-encounters', title: 'Guaranteed Encounters' },
  { id: 'gym-1', title: 'Gym 1: Brawly (Fighting)', badge: 'Knuckle Badge' },
  { id: 'gym-2', title: 'Gym 2: Roxanne (Rock)', badge: 'Stone Badge' },
  { id: 'gym-3', title: 'Gym 3: Wattson (Electric)', badge: 'Dynamo Badge' },
  { id: 'gym-4', title: 'Gym 4: Norman (Normal)', badge: 'Balance Badge' },
  { id: 'gym-5', title: 'Gym 5: Flannery (Fire)', badge: 'Heat Badge' },
  { id: 'gym-6', title: 'Gym 6: Winona (Flying)', badge: 'Feather Badge' },
  { id: 'gym-7', title: 'Gym 7: Tate & Liza (Psychic)', badge: 'Mind Badge' },
  { id: 'gym-8', title: 'Gym 8: Juan (Water)', badge: 'Rain Badge' },
  { id: 'elite-four', title: 'Elite Four & Champion Wallace' },
  { id: 'teams', title: 'Team Magma & Team Aqua' },
  { id: 'rival', title: 'Rival, Wally & Vito' },
  { id: 'tips', title: 'Nuzlocke Tips' },
];

// The hack's own level caps (Mechanic Changes doc). The cap rises as each boss
// falls; leaders' aces can sit a level or two above it.
export const LEVEL_CAPS: Record<string, number> = {
  'gym-1': 21,
  'gym-2': 25,
  'gym-3': 35,
  'gym-4': 42,
  'gym-5': 57,
  'gym-6': 69,
  'gym-7': 85,
  'gym-8': 91,
  'elite-four': 99,
};

/** Every boss in the official cap list, in order: [boss, cap]. Shared with the trainer cards. */
export const BOSS_CAPS: [string, number][] = RUN_AND_BUN_CAPS.map((c) => [c.boss, c.cap]);
