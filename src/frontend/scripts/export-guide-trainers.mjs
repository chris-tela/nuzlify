// Snapshot the trainers each guide shows (gym leaders, Elite Four, rivals) so the
// guide pages can be rendered to static HTML at build time without the API.
// Read-only: the same public GET the guide pages make in the browser.
//
//   node scripts/export-guide-trainers.mjs            every guide in src/ssr/guides.tsx
//   node scripts/export-guide-trainers.mjs emerald unbound:Difficult
//   GUIDE_API=http://localhost:8000 node scripts/export-guide-trainers.mjs emerald
//
// Writes guide-data/<game>.json, or <game>.<difficulty>.json for guides that
// pick a difficulty (the name snapshotFile in src/ssr/guides.tsx expects).
// Re-run when the trainer data changes.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const OUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'guide-data');
const API = (process.env.GUIDE_API ?? 'https://nuzlify.com').replace(/\/$/, '');

async function exportGame(spec) {
  const [game, difficulty] = spec.split(':');
  const query = difficulty ? `?difficulty=${encodeURIComponent(difficulty)}` : '';
  const url = `${API}/api/trainers/${encodeURIComponent(game)}/important${query}`;
  const res = await fetch(url, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
  const trainers = await res.json();
  if (!Array.isArray(trainers) || !trainers.length) throw new Error(`${url}: no trainers`);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const name = difficulty ? `${game}.${difficulty.toLowerCase()}.json` : `${game}.json`;
  fs.writeFileSync(path.join(OUT_DIR, name), `${JSON.stringify(trainers, null, 1)}\n`);
  console.log(`${name}: ${trainers.length} trainers`);
}

/** game[:difficulty] for every guide in src/ssr/guides.tsx. */
function allGuides() {
  const src = fs.readFileSync(path.resolve(OUT_DIR, '..', 'src', 'ssr', 'guides.tsx'), 'utf8');
  return [...src.matchAll(/\{ game: '([^']+)', (?:difficulty: '([^']+)', )?Page:/g)].map(([, g, d]) => (d ? `${g}:${d}` : g));
}

const specs = process.argv.slice(2);
for (const spec of specs.length ? specs : allGuides()) await exportGame(spec);
