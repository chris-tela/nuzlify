import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { RelatedLinks } from '../../pages/guides/GuideComponents';
import { MAP_FOR_GUIDE } from './guideMaps';
import { MAP_IDS } from '../routeMap/mapIds';
import { LocationList } from '../routeMap/LocationList';
import { EncounterRow } from '../routeMap/EncounterRow';
import type { MapRegion } from '../routeMap/types';

afterEach(cleanup);

test('every guide maps to a real map id', () => {
  for (const mapId of Object.values(MAP_FOR_GUIDE)) expect(MAP_IDS).toContain(mapId);
  expect(MAP_FOR_GUIDE['blaze-black-2-volt-white-2-redux']).toBe('bb2-vw2-redux');
});

test("a guide's related links include its map", () => {
  render(<MemoryRouter><RelatedLinks currentSlug="heartgold-soulsilver" /></MemoryRouter>);
  expect(screen.getByRole('link', { name: /map/i })).toHaveAttribute('href', '/maps/heartgold-soulsilver');
});

test('a guide with no map gets no map link', () => {
  render(<MemoryRouter><RelatedLinks currentSlug="brilliant-diamond-shining-pearl" /></MemoryRouter>);
  expect(screen.queryByRole('link', { name: /map/i })).toBeNull();
});

const region: MapRegion = {
  id: 'johto',
  label: 'Johto',
  viewBox: { x: 0, y: 0, w: 10, h: 10 },
  static: { base: [], casing: [], routes: [], joins: [], towns: [], spots: [] },
  nodes: [{ key: 'Route 29', type: 'route', label: 'Route 29', lines: [[[0, 0], [1, 1]]] }],
  match: {},
  unplaced: [],
};

test('LocationList can hide the status text', () => {
  const props = {
    region,
    places: new Map([['Route 29', { slugs: ['johto-route-29'], subSlugs: [], first: 0 }]]),
    statusOf: () => 'unlogged' as const,
    townNumberOf: () => undefined,
    selectedKey: null,
    onSelect: () => {},
    onHover: () => {},
  };
  const { rerender } = render(<LocationList {...props} />);
  expect(screen.getByRole('button', { name: /Route 29\s*, Not logged/ })).toBeInTheDocument();
  rerender(<LocationList {...props} showStatus={false} />);
  expect(screen.getByRole('button', { name: 'Route 29' })).toBeInTheDocument();
});

const encounter = { pokemon: 'hoothoot', minLevel: 2, maxLevel: 4, game_name: '', region: '', methods: [{ method: 'walk', rates: { default: 50 }, special: false }] };

test('EncounterRow shows a version tag, and the whole row logs instead of a Log button', () => {
  const onLog = vi.fn();
  const { container } = render(
    <MemoryRouter>
      <ul><EncounterRow encounter={encounter} norates={false} tag="SoulSilver only" onLog={onLog} /></ul>
    </MemoryRouter>,
  );
  expect(screen.getByText('SoulSilver only')).toBeInTheDocument();
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.queryByText('Log')).toBeNull();
  expect(container.querySelector('.place-row')).toHaveClass('is-loggable');
  fireEvent.click(screen.getByRole('button', { name: 'Log hoothoot' }));
  expect(onLog).toHaveBeenCalledTimes(1);
});

test('MapKey without a run leaves out the next pin and the status note', async () => {
  const { MapKey } = await import('../routeMap/MapKey');
  const { rerender } = render(<MapKey />);
  expect(screen.getByText('Next in story')).toBeInTheDocument();
  rerender(<MapKey readOnly />);
  expect(screen.queryByText('Next in story')).toBeNull();
  expect(screen.queryByText(/status colour/)).toBeNull();
});
