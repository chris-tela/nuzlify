/**
 * Normalised lookup key for a location name or slug. Mirrors scripts/route_map/normKey.js (the map file
 * generator); both are tested against scripts/route_map/normkey-fixtures.json.
 * strip=true also drops parenthesised parts, e.g. "Pallet Town (Revisited)" -> "pallet town".
 */
export function normKey(name: string, strip: boolean): string {
  let s = String(name).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (strip) s = s.replace(/\(.*?\)/g, ' ');
  return s.replace(/[^a-z0-9]+/g, ' ').trim();
}
