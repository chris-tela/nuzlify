export const queryKeys = {
  // User queries
  user: ['user'] as const,
  
  // Game file queries
  gameFiles: ['gameFiles'] as const,
  gameFile: (id: number) => ['gameFiles', id] as const,
  
  // Pokemon queries
  pokemon: (gameFileId: number) => ['pokemon', gameFileId] as const,
  partyPokemon: (gameFileId: number) => ['pokemon', gameFileId, 'party'] as const,
  storedPokemon: (gameFileId: number) => ['pokemon', gameFileId, 'stored'] as const,
  faintedPokemon: (gameFileId: number) => ['pokemon', gameFileId, 'fainted'] as const,
  // `scope` is speciesScope(run).key: empty for official games, the game and variant for ROM hacks.
  pokemonInfo: (pokeId: number, scope: readonly unknown[] = []) => ['pokemon', 'info', pokeId, ...scope] as const,
  pokemonInfoByName: (name: string, scope: readonly unknown[] = []) => ['pokemon', 'info', 'name', name, ...scope] as const,
  teamSynergy: (gameFileId: number) => ['pokemon', gameFileId, 'team-synergy'] as const,
  pokemonStats: (gameFileId: number, pokemonId: number) =>
    ['pokemon', gameFileId, 'stats', pokemonId] as const,
  ownedEvolutionFamilies: (gameFileId: number) => ['pokemon', gameFileId, 'evolution-families'] as const,
  ownedFamilyMap: (gameFileId: number) => ['pokemon', gameFileId, 'evolution-families', 'by-owned'] as const,
  
  // Route queries
  routes: (gameFileId: number) => ['routes', gameFileId] as const,
  routeProgress: (gameFileId: number) => ['routes', gameFileId, 'progress'] as const,
  upcomingRoutes: (gameFileId: number) => ['routes', gameFileId, 'upcoming'] as const,
  routeEncounters: (versionId: number, route: string | number) => ['routes', 'encounters', versionId, route] as const,
  pokemonRouteIndex: (versionId: number) => ['routes', 'pokemon-index', versionId] as const,
  
  // Gym queries
  gymProgress: (gameFileId: number) => ['gyms', gameFileId, 'progress'] as const,
  upcomingGyms: (gameFileId: number) => ['gyms', gameFileId, 'upcoming'] as const,
  versionGyms: (versionName: string, difficulty?: string) => ['gyms', 'version', versionName, difficulty ?? 'default'] as const,
  
  // Trainer queries
  trainers: (gameName: string, difficulty?: string) =>
    ['trainers', gameName, difficulty ?? 'default'] as const,
  importantTrainers: (gameName: string) =>
    ['trainers', gameName, 'important'] as const,

  // Version queries
  versions: ['versions'] as const,
  version: (versionName: string) => ['versions', versionName] as const,
  versionStarters: (versionName: string) => ['versions', versionName, 'starters'] as const,
};

