// Route map drawing fixture matching fixtureSnapshot's places (public/route-maps/<mapId>.json shape).
import type { RouteMapFile } from '../routeMap/types';
import { fixtureSnapshot } from './fixture';
import type { MapIndex } from './types';

export const fixtureMapFile: RouteMapFile = {
  mapId: 'heartgold-soulsilver',
  name: 'HeartGold / SoulSilver',
  norates: false,
  regions: [
    {
      id: 'johto',
      label: 'Johto',
      viewBox: { x: 0, y: 0, w: 20, h: 10 },
      static: { base: [], casing: [], routes: [], joins: [], towns: [], spots: [] },
      nodes: [
        { key: 'New Bark Town', type: 'town', label: 'New Bark Town', x: 1, y: 1, w: 2, h: 2 },
        { key: 'Route 29', type: 'route', label: 'Route 29', lines: [[[3, 2], [8, 2]]] },
        { key: 'Cherrygrove City', type: 'town', label: 'Cherrygrove City', x: 9, y: 1, w: 2, h: 2 },
        { key: 'Dark Cave', type: 'spot', label: 'Dark Cave', x: 12, y: 5, spotKind: 'cave' },
      ],
      match: {
        'new bark town': { nodes: ['New Bark Town'], sub: false },
        'johto route 29': { nodes: ['Route 29'], sub: false },
        'cherrygrove city': { nodes: ['Cherrygrove City'], sub: false },
        'dark cave': { nodes: ['Dark Cave'], sub: false },
      },
      unplaced: [],
    },
  ],
};

export const fixtureIndex: MapIndex = {
  generatedAt: '2026-12-01',
  maps: [
    { mapId: 'red-blue', title: 'Red & Blue', group: 'Gen I', versions: [{ name: 'red', label: 'Red' }, { name: 'blue', label: 'Blue' }], places: 60, pages: 44 },
    { mapId: 'heartgold-soulsilver', title: 'HeartGold & SoulSilver', group: 'Gen IV', versions: fixtureSnapshot.versions, places: 4, pages: 2 },
    { mapId: 'unbound', title: 'Unbound', group: 'ROM Hack', versions: [{ name: 'unbound', label: 'Unbound' }], places: 84, pages: 56 },
  ],
};

const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } });

/** fetch stub serving the fixtures; anything else is a 404. */
export async function fixtureFetch(url: string): Promise<Response> {
  if (url === '/route-maps/heartgold-soulsilver.json') return json(fixtureMapFile);
  if (url === '/map-data/heartgold-soulsilver.json') return json(fixtureSnapshot);
  if (url === '/map-data/index.json') return json(fixtureIndex);
  return new Response('not found', { status: 404 });
}
