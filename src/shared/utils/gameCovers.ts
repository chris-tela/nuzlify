/**
 * Box art for the game picker and game file cards.
 *
 * The art itself is Nintendo's, so it isn't in the public repository (see
 * private-data.txt); without it the picker shows a neutral placeholder. Rom
 * hacks name their file in meta.json "cover_art"; a hack without one gets the
 * placeholder.
 */
import { platform } from '../platform';
import { ROMHACKS } from './romhackMeta';

const MAINLINE_COVERS: Record<string, string> = {
  'black': 'black.webp',
  'black-2': 'black2.webp',
  'white': 'white.webp',
  'white-2': 'white2.webp',
  'red': 'red.webp',
  'blue': 'blue.webp',
  'yellow': 'yellow.webp',
  'gold': 'gold.webp',
  'silver': 'silver.webp',
  'crystal': 'crystal.webp',
  'ruby': 'ruby.webp',
  'sapphire': 'sapphire.webp',
  'emerald': 'emerald.webp',
  'firered': 'firered.webp',
  'leafgreen': 'leafgreen.webp',
  'diamond': 'diamond.webp',
  'pearl': 'pearl.webp',
  'platinum': 'platinum.webp',
  'heartgold': 'heartgold.webp',
  'soulsilver': 'soulsilver.webp',
  'x': 'x.webp',
  'y': 'y.webp',
  'omega-ruby': 'omega-ruby.webp',
  'alpha-sapphire': 'alpha-sapphire.webp',
  'sun': 'sun.webp',
  'moon': 'moon.webp',
  'ultra-sun': 'ultra-sun.webp',
  'ultra-moon': 'ultra-moon.webp',
  'brilliant-diamond': 'brilliant-diamond.webp',
  'shining-pearl': 'shining-pearl.webp',
};

const ROMHACK_COVERS: Record<string, string> = Object.fromEntries(
  [...ROMHACKS.values()]
    .filter((hack) => hack.coverArt)
    .map((hack) => [hack.slug.toLowerCase(), hack.coverArt as string]),
);

/** /images/games/<file> for this version, or null to show the placeholder. */
export function gameCoverPath(versionName: string): string | null {
  const key = versionName.toLowerCase();
  const file = MAINLINE_COVERS[key] ?? ROMHACK_COVERS[key];
  return file ? `${platform().artBaseUrl}/images/games/${file}` : null;
}
