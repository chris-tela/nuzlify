import { describe, expect, test } from 'vitest';
import {
  breadcrumb,
  escapeHtml,
  indexTitle,
  mapDescription,
  mapPath,
  mapTitle,
  mergedAreaRows,
  placeDescription,
  placePath,
  placeSpecies,
  placeTitle,
  speciesName,
} from './mapSeo.mjs';
import { fixtureSnapshot as snap } from './fixture';

const route29 = snap.places[1];

describe('titles', () => {
  test('match the spec wording', () => {
    expect(indexTitle()).toBe('Pokémon Region Maps with Encounters | Nuzlify');
    expect(mapTitle(snap)).toBe("Pokémon HeartGold & SoulSilver Map – Every Route's Encounters | Nuzlify");
    expect(placeTitle(snap, route29)).toBe('Route 29 – HeartGold & SoulSilver Nuzlocke Encounters | Nuzlify');
  });
  test('paths', () => {
    expect(mapPath('heartgold-soulsilver')).toBe('/maps/heartgold-soulsilver');
    expect(placePath('heartgold-soulsilver', 'johto-route-29')).toBe('/maps/heartgold-soulsilver/johto-route-29');
  });
});

describe('descriptions come from the data', () => {
  test('place: name, versions, species count and the first three species', () => {
    expect(placeDescription(snap, route29)).toBe(
      '5 Pokémon on Route 29 in HeartGold and SoulSilver, with levels and rates: Pidgey, Sentret, Rattata and 2 more.',
    );
  });
  test('map: counts places with wild Pokémon', () => {
    expect(mapDescription(snap)).toBe(
      'The HeartGold & SoulSilver map with the Pokémon on each place, with levels and rates. 2 of its 4 places have wild Pokémon.',
    );
  });
  test('no rates: says methods instead', () => {
    expect(placeDescription({ ...snap, norates: true }, route29)).toContain('with levels and methods');
  });
});

test('placeSpecies lists each species once, in order of first appearance across versions', () => {
  expect(placeSpecies(route29)).toEqual(['pidgey', 'sentret', 'rattata', 'pidgeotto', 'hoothoot']);
});

test('speciesName capitalises each part', () => {
  expect(speciesName('ho-oh')).toBe('Ho-Oh');
  expect(speciesName('pidgey')).toBe('Pidgey');
});

test('breadcrumb runs Maps -> game -> place', () => {
  const b = breadcrumb(snap, route29) as { itemListElement: { name: string; item: string }[] };
  expect(b.itemListElement.map((i) => i.name)).toEqual(['Maps', 'HeartGold & SoulSilver', 'Route 29']);
  expect(b.itemListElement[2].item).toBe('https://nuzlify.com/maps/heartgold-soulsilver/johto-route-29');
  expect((breadcrumb(snap) as { itemListElement: unknown[] }).itemListElement).toHaveLength(2);
});

test('mergedAreaRows folds rows both versions share and tags the rest', () => {
  const merged = mergedAreaRows(route29.areas[0], snap.versions);
  const byName = Object.fromEntries(merged.map((m) => [m.row[0].name, m.versions]));
  expect(byName.pidgey).toEqual(['heartgold', 'soulsilver']);
  expect(byName.pidgeotto).toEqual(['heartgold']);
  expect(byName.hoothoot).toEqual(['soulsilver']);
  expect(merged).toHaveLength(5);
});

test('escapeHtml', () => {
  expect(escapeHtml(`Mr. "Pokémon's" <House> & co`)).toBe('Mr. &quot;Pokémon&#39;s&quot; &lt;House&gt; &amp; co');
});
