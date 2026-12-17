import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';
import { versionArt } from '../src/features/publicMaps/gameArt';

const pub = resolve(dirname(fileURLToPath(import.meta.url)), '../public');

// Box art is private (see private-data.txt), so this only runs with the full data.
const artDir = resolve(pub, 'images/games');
const hasArt = existsSync(artDir) && readdirSync(artDir).length > 0;

test.skipIf(!hasArt)('every version in the map index has box art', () => {
  const index = JSON.parse(readFileSync(resolve(pub, 'map-data/index.json'), 'utf8'));
  const missing = index.maps.flatMap((m) => m.versions.map((v) => versionArt(v.name))).filter((p) => !existsSync(pub + p));
  expect(missing).toEqual([]);
});
