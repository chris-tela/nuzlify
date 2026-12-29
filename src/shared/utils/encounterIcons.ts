/**
 * Encounter display helpers shared by the Routes list and the route map panel.
 */

export interface EncounterMethod {
  method: string;
  rates: Record<string, number>;
  special: boolean;
  special_condition?: string | null;
}

export interface ParsedEncounter {
  pokemon: string;
  minLevel: number;
  maxLevel: number;
  game_name: string;
  region: string;
  methods: EncounterMethod[];
}

export const getEncounterMethodIcon = (method: string): string | null => {
  const methodLower = method.toLowerCase();
  
  // Several methods share one icon
  if (methodLower === 'gift' || methodLower === 'gift-egg') {
    return '/images/encounters/gift.png';
  }
  if (methodLower === 'surf' || methodLower === 'surf-spots') {
    return '/images/encounters/surf.png';
  }
  if (methodLower === 'super-rod' || methodLower === 'super-rod-spots') {
    return '/images/encounters/super-rod.png';
  }
  
  // 1-to-1 mappings
  const methodIcons: Record<string, string> = {
    'walk': '/images/encounters/walk.png',
    'dark-grass': '/images/encounters/dark-grass.png',
    'good-rod': '/images/encounters/good-rod.png',
    'grass-spots': '/images/encounters/grass-spots.png',
    'old-rod': '/images/encounters/old-rod.png',
    'rock-smash': '/images/encounters/rock-smash.png',
    'honey-tree': '/images/encounters/honey-tree.svg',
    'yellow-flowers': '/images/encounters/yellow-flowers.png',
    'purple-flowers': '/images/encounters/purple-flowers.png',
    'red-flowers': '/images/encounters/red-flowers.png',
  };
  
  return methodIcons[methodLower] || null;
};

export const getConditionIcon = (condition: string): string | null => {
  const conditionLower = condition.toLowerCase();
  
  // Every story-progress-* condition uses the same icon
  if (conditionLower.startsWith('story-progress')) {
    return '/images/conditions/story-progress.png';
  }
  
  const conditionIcons: Record<string, string> = {
    'time-morning': '/images/conditions/time-morning.png',
    'time-day': '/images/conditions/time-day.png',
    'time-night': '/images/conditions/time-night.png',
    'season-spring': '/images/conditions/season-spring.png',
    'season-summer': '/images/conditions/season-summer.png',
    'season-autumn': '/images/conditions/season-autumn.png',
    'season-winter': '/images/conditions/season-winter.png',
  };
  
  return conditionIcons[conditionLower] || null;
};

// Condition labels often repeat the method they belong to
// ("headbutt-tree-common" under method "headbutt"), which is redundant on the
// card and wide enough to overflow it. Strip the method prefix and the "tree"
// filler so only the part that actually distinguishes the slot is shown.
export const formatConditionLabel = (condition: string, method: string): string => {
  let label = condition.toLowerCase();
  const methodPrefix = `${method.toLowerCase()}-`;
  if (label.startsWith(methodPrefix)) {
    label = label.slice(methodPrefix.length);
  }
  label = label.replace(/^tree-/, '');
  label = label.replace(/^.*-group-/, 'group ');
  return label.replace(/-/g, ' ');
};

export const hasVisibleMethods = (methods: Array<{ special: boolean }> | undefined): boolean => {
  if (!methods || methods.length === 0) return false;
  return methods.some(m => !m.special);
};

/**
 * One row of the encounters endpoint:
 * [{name}, {min_level}, {max_level}, {game_name}, {region_name}, [methods...]].
 */
export type RawEncounter = Partial<[
  { name?: string } | null,
  { min_level?: number } | null,
  { max_level?: number } | null,
  { game_name?: string } | null,
  { region_name?: string } | null,
  EncounterMethod[] | null,
]>;

export const parseEncounters = (data: readonly unknown[]): ParsedEncounter[] =>
  (data as RawEncounter[]).map((enc) => ({
    pokemon: enc[0]?.name || '',
    minLevel: enc[1]?.min_level || 0,
    maxLevel: enc[2]?.max_level || 0,
    game_name: enc[3]?.game_name || '',
    region: enc[4]?.region_name || '',
    methods: Array.isArray(enc[5]) ? enc[5] : [],
  }));

/** Highest rate across the encounter's normal (non-special) methods; used to sort rows. */
export function bestRate(e: ParsedEncounter): number {
  let best = 0;
  for (const m of e.methods) if (!m.special) for (const r of Object.values(m.rates)) best = Math.max(best, r);
  return best;
}

