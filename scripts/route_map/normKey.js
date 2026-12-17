// Normalised lookup key for a location name or slug. Mirrored in
// src/frontend/src/features/routeMap/normKey.ts; both are tested against normkey-fixtures.json.
// strip=true also drops parenthesised parts, e.g. "Pallet Town (Revisited)" -> "pallet town".
function normKey(name, strip) {
  let s = String(name).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  if (strip) s = s.replace(/\(.*?\)/g, " ");
  return s.replace(/[^a-z0-9]+/g, " ").trim();
}

module.exports = { normKey };
