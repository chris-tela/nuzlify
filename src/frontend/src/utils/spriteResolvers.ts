import { spriteFormName, withoutAccents } from './spriteForms';

const API_BASE_URL = '';

function normalizeBaseUrl(url: string): string {
  return url.endsWith('/') ? url.slice(0, -1) : url;
}

function normalizeSlashes(path: string): string {
  return path.replace(/\\/g, '/').trim();
}

export function resolveTrainerSpriteUrl(trainerImage?: string | null): string | null {
  if (!trainerImage) return null;

  const source = normalizeSlashes(trainerImage);
  if (!source) return null;

  if (/^https?:\/\//i.test(source)) {
    return source;
  }

  const baseUrl = normalizeBaseUrl(API_BASE_URL);

  if (source.startsWith('/assets/')) {
    return `${baseUrl}${source}`;
  }

  const assetsIndex = source.indexOf('/assets/');
  if (assetsIndex >= 0) {
    return `${baseUrl}${source.slice(assetsIndex)}`;
  }

  if (source.startsWith('src/')) {
    const dataSprites = source.match(/src\/data\/sprites\/(.+)$/);
    if (dataSprites?.[1]) {
      return `${baseUrl}/data-sprites/${dataSprites[1]}`;
    }

    const backendAssets = source.match(/src\/backend\/assets\/(.+)$/);
    if (backendAssets?.[1]) {
      return `${baseUrl}/assets/${backendAssets[1]}`;
    }
  }

  if (source.startsWith('../data/sprites/')) {
    return `${baseUrl}/data-sprites/${source.replace('../data/sprites/', '')}`;
  }

  if (source.startsWith('data/sprites/')) {
    return `${baseUrl}/data-sprites/${source.replace('data/sprites/', '')}`;
  }

  if (source.startsWith('assets/')) {
    return `${baseUrl}/${source}`;
  }

  return `${baseUrl}/${source.replace(/^\.?\//, '')}`;
}

/** Prefer the linked Trainer sprite (local webp) over scrape JPGs with white backgrounds. */
export function resolveGymLeaderSpriteUrl(gym: {
  trainer_image?: string | null;
  trainer?: { trainer_image?: string | null } | null;
}): string | null {
  return resolveTrainerSpriteUrl(gym.trainer?.trainer_image || gym.trainer_image);
}

/**
 * Spread onto a Pokémon <img>: hides the browser's broken-image box for hack-only species with no
 * sprite, and shows the image again if the same element later gets one that loads.
 */
export const hideMissingSprite = {
  onError: (e: { currentTarget: HTMLImageElement }) => { e.currentTarget.style.visibility = 'hidden'; },
  onLoad: (e: { currentTarget: HTMLImageElement }) => { e.currentTarget.style.visibility = 'visible'; },
};

function normalizePokemonName(name: string): string {
  const slug = withoutAccents(name)
    .trim()
    .toLowerCase()
    // "Kecleon (Battle Bond)" is a boss's transformed Kecleon, drawn as the species
    .replace(/\s*\([^)]*\)$/, '')
    .replace(/♀/g, '-f')
    .replace(/♂/g, '-m')
    // Farfetch'd -> farfetchd, as getPokemonSpritePath spells it
    .replace(/['’]/g, '')
    .replace(/[.\s]/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return spriteFormName(slug);
}

export function resolvePokemonSpriteUrl(pokemonName?: string | null, pokeId?: number | null): string | null {
  const base = normalizeBaseUrl(API_BASE_URL);

  if (pokemonName) {
    const normalized = normalizePokemonName(pokemonName);
    if (normalized) {
      return `${base}/assets/sprites/pokemon/${normalized}.webp`;
    }
  }

  if (pokeId != null) {
    return `${base}/assets/sprites/pokemon/${pokeId}.webp`;
  }

  return null;
}

export function resolveBadgeImageUrl(gymPath?: string | null): string | null {
  if (!gymPath) return null;

  const source = normalizeSlashes(gymPath);
  if (!source) return null;

  const baseUrl = normalizeBaseUrl(API_BASE_URL);

  // Item sprite path (e.g. Z-Crystals for Gen 7 trials)
  if (source.startsWith('assets/sprites/items/')) {
    return `${baseUrl}/${source}`;
  }

  // "data/badges/red_1.webp" -> "/data-badges/red_1.webp"
  if (source.startsWith('data/badges/')) {
    return `${baseUrl}/data-badges/${source.replace('data/badges/', '')}`;
  }

  // "../data/badges/red_1.webp"
  if (source.startsWith('../data/badges/')) {
    return `${baseUrl}/data-badges/${source.replace('../data/badges/', '')}`;
  }

  return `${baseUrl}/data-badges/${source.replace(/^\.?\//, '')}`;
}

const POKEMON_TYPES = new Set([
  'normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison',
  'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark',
  'steel', 'fairy', 'aether',
]);

/**
 * Reduce a stored type label to a bare lowercase type name.
 *
 * Gym rows store either a descriptive phrase ("Poison type Pokémon") or the
 * bare name ("Water"), so the descriptive suffix is stripped before matching.
 * Returns null for anything unrecognised.
 */
export function normalizeTypeName(typeName?: string | null): string | null {
  if (!typeName) return null;
  const normalized = typeName
    .toLowerCase()
    .replace(/\s*type\s*pok[eé]mon\s*$/i, '')
    .trim();
  return POKEMON_TYPES.has(normalized) ? normalized : null;
}

export function resolveTypeIconUrl(typeName?: string | null): string | null {
  const normalized = normalizeTypeName(typeName);
  if (!normalized) return null;
  const frontendBase = (import.meta.env.BASE_URL || '/').replace(/\/$/, '');
  return `${frontendBase}/images/types/${normalized}.svg`;
}

export function resolveItemSpriteUrl(itemName: string): string | null {
  if (!itemName) return null;
  const slug = itemName.trim().toLowerCase().replace(/['’]/g, '').replace(/\s+/g, '-');
  if (!slug) return null;
  const base = normalizeBaseUrl(API_BASE_URL);
  return `${base}/assets/sprites/items/${slug}.webp`;
}

/** Item art doesn't exist for every hack's items: show the name alone instead of a broken image. */
export function hideBrokenImage(event: { currentTarget: HTMLImageElement }): void {
  event.currentTarget.style.display = 'none';
}
