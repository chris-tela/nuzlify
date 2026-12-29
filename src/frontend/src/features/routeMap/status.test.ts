import { describe, expect, test } from 'vitest';
import fixtures from '../../../../../scripts/route_map/normkey-fixtures.json';
import type { Pokemon } from '@nuzlify/shared/types/pokemon';
import type { MapRegion } from './types';
import { versionToMapId } from './mapIds';
import { normKey } from './normKey';
import { buildPlaceSlugs, buildProgressIndex, catchTokens, encounterSet, placeStatus, slugStatus } from './status';

const pk = (over: Partial<Pokemon>): Pokemon =>
  ({ id: 1, game_file_id: 1, poke_id: 1, name: 'bulbasaur', types: [], level: 5, status: 'party', ...over }) as Pokemon;

describe('normKey', () => {
  test('matches the generator fixtures', () => {
    for (const [input, full, stripped] of fixtures as [string, string, string][]) {
      expect(normKey(input, false)).toBe(full);
      expect(normKey(input, true)).toBe(stripped);
    }
  });
});

describe('progress status', () => {
  test('caught beats everything, case-insensitive (hack display names)', () => {
    const idx = buildProgressIndex(['Shadow Base'], [pk({ caught_on: 'shadow base' })]);
    expect(slugStatus('Shadow Base', idx, true)).toBe('caught');
  });

  test('progressed with encounters is missed, without is seen', () => {
    const idx = buildProgressIndex(['sinnoh-route-201', 'twinleaf-town'], []);
    expect(slugStatus('sinnoh-route-201', idx, true)).toBe('missed');
    expect(slugStatus('twinleaf-town', idx, false)).toBe('seen');
    expect(slugStatus('sinnoh-route-202', idx, true)).toBe('unlogged');
  });

  test('duplicate progress entries count once', () => {
    expect(buildProgressIndex(['a', 'a', 'A'], []).progressed.size).toBe(1);
  });

  test('place takes best of slugs and subSlugs', () => {
    const idx = buildProgressIndex(['eterna-city'], [pk({ caught_on: 'eterna-gym' })]);
    expect(placeStatus({ slugs: ['eterna-city'], subSlugs: ['eterna-gym'] }, idx, encounterSet({ 'eterna-gym': ['x'] }))).toBe('caught');
    const idx2 = buildProgressIndex(['eterna-city', 'eterna-forest'], []);
    expect(placeStatus({ slugs: ['eterna-city'], subSlugs: ['eterna-forest'] }, idx2, encounterSet({ 'Eterna-Forest': ['x'] }))).toBe(
      'missed',
    );
    expect(placeStatus({ slugs: ['eterna-city'], subSlugs: [] }, idx2, encounterSet({}))).toBe('seen');
    expect(placeStatus({ slugs: [], subSlugs: [] }, idx2, encounterSet({}))).toBe('unlogged');
  });
});

describe('buildPlaceSlugs', () => {
  const region = {
    id: 'kanto',
    nodes: [
      { key: 'Pallet Town', type: 'town' },
      { key: 'Route 1', type: 'route' },
      { key: 'Pewter City', type: 'town', gym: true },
      { key: 'Route 2', type: 'route' },
    ],
    match: {
      'pallet town': { nodes: ['Pallet Town'], sub: false },
      'kanto route 1': { nodes: ['Route 1'], sub: false },
      'pewter city': { nodes: ['Pewter City'], sub: false },
      'pewter gym': { nodes: ['Pewter City'], sub: true },
      'route 2 north': { nodes: ['Route 2'], sub: false },
    },
  } as unknown as MapRegion;

  test('maps live slugs onto nodes, revisits fold, subs separate, first index kept', () => {
    const live = ['pallet-town', 'kanto-route-1', 'pallet-town', 'Pewter Gym', 'pewter-city', 'Route 2 (South)', 'nowhere'];
    const m = buildPlaceSlugs(region, live);
    expect(m.get('Pallet Town')).toEqual({ slugs: ['pallet-town'], subSlugs: [], first: 0 });
    expect(m.get('Route 1')).toEqual({ slugs: ['kanto-route-1'], subSlugs: [], first: 1 });
    expect(m.get('Pewter City')).toEqual({ slugs: ['pewter-city'], subSlugs: ['Pewter Gym'], first: 3 });
    // exact key misses, parentheses-stripped key "route 2" also misses, so falls back to nothing
    expect(m.get('Route 2')).toBeUndefined();
  });
});

describe('versionToMapId', () => {
  test('maps versions to map files', () => {
    expect(versionToMapId('soulsilver')).toBe('heartgold-soulsilver');
    expect(versionToMapId('volt-white-2-redux')).toBe('bb2-vw2-redux');
    expect(versionToMapId('black-2')).toBe('black-2-white-2');
    expect(versionToMapId('unbound')).toBe('unbound');
    expect(versionToMapId('brilliant-diamond')).toBeNull();
    expect(versionToMapId(null)).toBeNull();
  });
});

describe('catchTokens', () => {
  const mon = (id: number, name: string, caught_on: string) => ({ id, name, caught_on }) as unknown as Pokemon;

  test('a route drawn as two strips shows its catch once, on the first strip', () => {
    // FireRed/LeafGreen draw Route 2 as a west and an east strip; a sub-area catch belongs to both
    const sub = 'kanto-route-2-south-towards-viridian-city';
    const places = new Map([
      ['Route 2 (West)', { slugs: ['kanto-route-2'], subSlugs: [sub], first: 3 }],
      ['Route 2 (East)', { slugs: ['kanto-route-2'], subSlugs: [sub], first: 3 }],
    ]);
    const idx = buildProgressIndex([sub], [mon(7, 'pidgey', sub)]);
    expect(catchTokens(places, idx)).toEqual([{ nodeKey: 'Route 2 (West)', pokemon: 'pidgey' }]);
  });

  test('different catches on different places each get a token', () => {
    const places = new Map([
      ['Route 1', { slugs: ['kanto-route-1'], subSlugs: [], first: 1 }],
      ['Route 22', { slugs: ['kanto-route-22'], subSlugs: [], first: 2 }],
    ]);
    const idx = buildProgressIndex([], [mon(1, 'rattata', 'kanto-route-1'), mon(-1, 'mankey', 'kanto-route-22')]);
    expect(catchTokens(places, idx).map((t) => t.pokemon)).toEqual(['rattata', 'mankey']);
  });
});
