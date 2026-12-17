import { expect, test } from 'vitest';
import { exclusiveSpecies, rowsForVersion } from './encounters';
import { fixtureSnapshot as snap } from './fixture';

const area = snap.places[1].areas[0];

test('rowsForVersion parses one version', () => {
  expect(rowsForVersion(area, 'soulsilver').map((e) => e.pokemon)).toEqual(['pidgey', 'sentret', 'rattata', 'hoothoot']);
  expect(rowsForVersion({ ...area, encounters: {} }, 'soulsilver')).toEqual([]);
});

test('exclusiveSpecies: what one version has and the others lack', () => {
  const ex = exclusiveSpecies(area, ['heartgold', 'soulsilver']);
  expect([...ex.get('heartgold')!]).toEqual(['pidgeotto']);
  expect([...ex.get('soulsilver')!]).toEqual(['hoothoot']);
  expect(exclusiveSpecies(area, ['heartgold']).get('heartgold')!.size).toBe(0);
});
