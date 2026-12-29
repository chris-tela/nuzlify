/**
 * Human-readable form of a stored route name.
 *
 * Route names are persisted lowercase and are used as API path segments and as
 * match keys against caught-on-route values, so they must never be mutated in
 * place — only formatted at render time.
 *
 * Two shapes exist in the data: hyphenated slugs for the official games
 * ("kanto-route-1") and plain spaced names for rom hacks ("route 1"). Both
 * normalize to title case: "Kanto Route 1", "Route 1". Floors are capitalised:
 * "union-cave-b1f" -> "Union Cave B1F".
 */
export const formatRouteName = (name: string): string => {
  if (!name) return name;
  return name
    .split(/[-\s]+/)
    .filter(Boolean)
    // Floors read in caps: "b1f" -> "B1F", "1f" -> "1F".
    .map((word) => (/^b?\d+f$/i.test(word) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
};
