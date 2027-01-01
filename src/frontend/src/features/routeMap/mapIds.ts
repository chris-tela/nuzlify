const VERSION_TO_MAP: Record<string, string> = {
  red: 'red-blue',
  blue: 'red-blue',
  yellow: 'yellow',
  gold: 'gold-silver',
  silver: 'gold-silver',
  crystal: 'crystal',
  ruby: 'ruby-sapphire',
  sapphire: 'ruby-sapphire',
  emerald: 'emerald',
  firered: 'firered-leafgreen',
  leafgreen: 'firered-leafgreen',
  diamond: 'diamond-pearl',
  pearl: 'diamond-pearl',
  platinum: 'platinum',
  heartgold: 'heartgold-soulsilver',
  soulsilver: 'heartgold-soulsilver',
  black: 'black-white',
  white: 'black-white',
  'black-2': 'black-2-white-2',
  'white-2': 'black-2-white-2',
  x: 'x-y',
  y: 'x-y',
  sun: 'sun-moon',
  moon: 'sun-moon',
  'ultra-sun': 'ultra-sun-ultra-moon',
  'ultra-moon': 'ultra-sun-ultra-moon',
  'omega-ruby': 'omega-ruby-alpha-sapphire',
  'alpha-sapphire': 'omega-ruby-alpha-sapphire',
  'heart-and-soul': 'heart-and-soul',
  'renegade-platinum': 'renegade-platinum',
  'emerald-kaizo': 'emerald-kaizo',
  'blaze-black-2-redux': 'bb2-vw2-redux',
  'volt-white-2-redux': 'bb2-vw2-redux',
  unbound: 'unbound',
  'run-and-bun': 'run-and-bun',
  odyssey: 'odyssey',
};

/** The route map file for a game version, or null when the game has no map. */
export function versionToMapId(versionName: string | null): string | null {
  if (!versionName) return null;
  return VERSION_TO_MAP[versionName.toLowerCase()] ?? null;
}

/** Every map id, in the order the versions are listed above. */
export const MAP_IDS: readonly string[] = [...new Set(Object.values(VERSION_TO_MAP))];
