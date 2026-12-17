/**
 * Turn an API game slug into a display name.
 * e.g. "black-2" -> "Black 2", "ultra-moon" -> "Ultra Moon",
 *      "emerald-kaizo" -> "Emerald Kaizo", "firered" -> "Firered".
 *
 * Slugs are hyphenated, but hyphens are an API detail and should never reach
 * the user, so every word is separated by a space instead.
 */
import { romhackFor } from './romhackMeta';

export const formatGameName = (name: string): string => {
  // Rom hacks whose title isn't the slug in title case ("Heart & Soul") set
  // display_name in their meta.json.
  const override = romhackFor(name)?.displayName;
  if (override) return override;
  return name
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
};
