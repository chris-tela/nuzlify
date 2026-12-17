// Test fixture shaped like public/map-data/<mapId>.json (scripts/export_public_maps.py).
import type { MapSnapshot } from './types';

type Row = MapSnapshot['places'][number]['areas'][number]['encounters'][string][number];

const row = (
  name: string,
  method = 'walk',
  rates: Record<string, number> = { default: 50 },
  { lo = 2, hi = 4, game = 'heartgold', special = false }: { lo?: number; hi?: number; game?: string; special?: boolean } = {},
): Row => [
  { name },
  { min_level: lo },
  { max_level: hi },
  { game_name: game },
  { region_name: 'johto' },
  [{ method, rates, special, special_condition: special ? 'swarm' : null }],
];

export const fixtureSnapshot: MapSnapshot = {
  mapId: 'heartgold-soulsilver',
  title: 'HeartGold & SoulSilver',
  group: 'Gen IV',
  guide: '/guides/heartgold-soulsilver',
  norates: false,
  versions: [
    { name: 'heartgold', label: 'HeartGold' },
    { name: 'soulsilver', label: 'SoulSilver' },
  ],
  generatedAt: '2026-12-01',
  families: { pidgey: 'pidgey', pidgeotto: 'pidgey', sentret: 'sentret', hoothoot: 'hoothoot', zubat: 'zubat' },
  places: [
    { slug: 'new-bark-town', name: 'new-bark-town', label: 'New Bark Town', order: 0, hasWild: false, areas: [] },
    {
      slug: 'johto-route-29',
      name: 'johto-route-29',
      label: 'Route 29',
      order: 1,
      hasWild: true,
      areas: [
        {
          name: 'johto-route-29',
          label: 'Johto Route 29',
          encounters: {
            heartgold: [
              row('pidgey', 'walk', { 'time-morning': 55, 'time-day': 55 }),
              row('sentret', 'walk', { 'time-morning': 40, 'time-day': 40 }),
              row('rattata', 'walk', { 'time-morning': 5, 'time-day': 5, 'time-night': 15 }),
              row('pidgeotto', 'walk', { 'time-night': 85 }, { lo: 7, hi: 9 }),
            ],
            soulsilver: [
              row('pidgey', 'walk', { 'time-morning': 55, 'time-day': 55 }, { game: 'soulsilver' }),
              row('sentret', 'walk', { 'time-morning': 40, 'time-day': 40 }, { game: 'soulsilver' }),
              row('rattata', 'walk', { 'time-morning': 5, 'time-day': 5, 'time-night': 15 }, { game: 'soulsilver' }),
              row('hoothoot', 'walk', { 'time-night': 85 }, { game: 'soulsilver' }),
            ],
          },
        },
      ],
    },
    { slug: 'cherrygrove-city', name: 'cherrygrove-city', label: 'Cherrygrove City', order: 2, hasWild: false, areas: [
      { name: 'cherrygrove-city', label: 'Cherrygrove City', encounters: { heartgold: [row('cyndaquil', 'gift')], soulsilver: [row('cyndaquil', 'gift', undefined, { game: 'soulsilver' })] } },
    ] },
    {
      slug: 'dark-cave',
      name: 'dark-cave',
      label: 'Dark Cave',
      order: 3,
      hasWild: true,
      areas: [
        { name: 'dark-cave', label: 'Dark Cave', encounters: { heartgold: [row('zubat')], soulsilver: [row('zubat', 'walk', undefined, { game: 'soulsilver' })] } },
        { name: 'dark-cave-b1f', label: 'Dark Cave B1F', encounters: { heartgold: [row('wobbuffet', 'walk', { default: 100 }, { lo: 20, hi: 23 })], soulsilver: [] } },
      ],
    },
  ],
};
