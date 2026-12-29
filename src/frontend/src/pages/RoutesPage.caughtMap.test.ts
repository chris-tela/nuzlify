import { expect, test } from 'vitest';
import { buildRouteCaughtMap, caughtOffTable, caughtOnRoute } from '@nuzlify/shared/utils/routeCaughtMap';
import type { Pokemon } from '@nuzlify/shared/types';

const owned = (id: number, name: string, caught_on: string | null) => ({ id, name, caught_on }) as Pokemon;

test('RoutesPage caught map keyed by pokemon id', () => {
  const map = buildRouteCaughtMap([
    owned(1, 'zubat', 'mt-moon-1f'),
    owned(2, 'zubat', 'Rock-Tunnel-1F'),
    owned(3, 'pikachu', null),
  ]);
  expect(map.get('mt-moon-1f')?.map(p => p.id)).toEqual([1]);
  expect(map.get('rock-tunnel-1f')?.map(p => p.id)).toEqual([2]);
  expect(caughtOnRoute(map, 'MT-MOON-1F', 'Zubat')).toBe(true);
  expect(caughtOnRoute(map, 'rock-tunnel-1f', 'zubat')).toBe(true);
  expect(caughtOnRoute(map, 'viridian-forest', 'pikachu')).toBe(false);
  expect([...map.keys()]).not.toContain('');
});

test('caughtOffTable returns a gift that is not in the wild table', () => {
  const map = buildRouteCaughtMap([owned(1, 'lileep', 'rustboro-city')]);
  expect(caughtOffTable(map, 'Rustboro-City', []).map(p => p.id)).toEqual([1]);
});

test('caughtOffTable keeps every off-table catch on a route', () => {
  const map = buildRouteCaughtMap([owned(1, 'lileep', 'rustboro-city'), owned(2, 'lileep', 'rustboro-city')]);
  expect(caughtOffTable(map, 'rustboro-city', []).map(p => p.id)).toEqual([1, 2]);
});

test('caughtOffTable skips species in the table', () => {
  const map = buildRouteCaughtMap([owned(1, 'zubat', 'mt-moon-1f'), owned(2, 'clefairy', 'mt-moon-1f')]);
  expect(caughtOffTable(map, 'mt-moon-1f', ['Zubat']).map(p => p.id)).toEqual([2]);
  expect(caughtOffTable(undefined, 'mt-moon-1f', [])).toEqual([]);
});

const FAMILIES = { liepard: ['liepard', 'purrloin'], sceptile: ['grovyle', 'sceptile', 'treecko'] };

test('an evolved catch lights up its base form tile', () => {
  const map = buildRouteCaughtMap([owned(1, 'liepard', 'unova-route-19')]);
  expect(caughtOnRoute(map, 'unova-route-19', 'Purrloin', FAMILIES)).toBe(true);
  expect(caughtOnRoute(map, 'unova-route-19', 'patrat', FAMILIES)).toBe(false);
});

test('caught here only lists Pokémon with no family member in the table', () => {
  const map = buildRouteCaughtMap([owned(1, 'liepard', 'unova-route-19'), owned(2, 'lileep', 'unova-route-19')]);
  expect(caughtOffTable(map, 'unova-route-19', ['patrat', 'purrloin'], FAMILIES).map(p => p.id)).toEqual([2]);
});
