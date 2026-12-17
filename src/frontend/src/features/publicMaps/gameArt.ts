import { GUIDES } from '../../pages/guides/guideList';
import { MAP_FOR_GUIDE } from './guideMaps';

/** Box art for a version (public/images/games); "black-2" and "white-2" are saved as black2 / white2. */
export const versionArt = (version: string) => `/images/games/${version.replace(/^(black|white)-2$/, '$12')}.webp`;

/** The region named on the map's guide card (/guides), or null when the map has no guide. */
export function mapRegion(mapId: string): string | null {
  const slug = Object.keys(MAP_FOR_GUIDE).find((g) => MAP_FOR_GUIDE[g] === mapId);
  return GUIDES.find((g) => g.path === `/guides/${slug}`)?.region ?? null;
}
