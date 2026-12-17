/**
 * Matching for the Routes page "filter by Pokemon" input.
 *
 * Suggestions are deliberately held back until the query is specific: "pi"
 * matches a dozen Pokemon and the dropdown would just be noise, while "pikac"
 * clearly means Pikachu. Short names (Mew, Muk) still match once typed in full.
 */

/** Characters a query needs before any suggestions appear. */
export const MIN_SUGGEST_LENGTH = 4;
export const MAX_SUGGESTIONS = 8;

/** "Mr. Mime" / "mr-mime" → "mrmime", so punctuation and spacing never block a match. */
export const normalizePokemonName = (name: string): string =>
  name.toLowerCase().replace(/[^a-z0-9]/g, '');

/** "mr-mime" → "Mr Mime" */
export const formatPokemonName = (name: string): string =>
  name.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

/**
 * Pokemon names (from `candidates`) to suggest for `query`. Returns nothing
 * until the query reaches MIN_SUGGEST_LENGTH, unless it already spells a full
 * name. Prefix matches rank ahead of mid-word matches.
 */
export const suggestPokemon = (query: string, candidates: string[]): string[] => {
  const q = normalizePokemonName(query);
  if (!q) return [];
  const exact = candidates.filter((name) => normalizePokemonName(name) === q);
  if (q.length < MIN_SUGGEST_LENGTH) return exact;

  const prefix: string[] = [];
  const contains: string[] = [];
  for (const name of candidates) {
    const n = normalizePokemonName(name);
    if (n.startsWith(q)) prefix.push(name);
    else if (n.includes(q)) contains.push(name);
  }
  const byLength = (a: string, b: string) => a.length - b.length || a.localeCompare(b);
  return [...prefix.sort(byLength), ...contains.sort(byLength)].slice(0, MAX_SUGGESTIONS);
};

/** The candidate whose name the query spells exactly, ignoring case and punctuation. */
export const findExactPokemon = (query: string, candidates: string[]): string | null => {
  const q = normalizePokemonName(query);
  if (!q) return null;
  return candidates.find((name) => normalizePokemonName(name) === q) ?? null;
};
