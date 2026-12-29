import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { SaveRouteTimeline } from './SaveRouteTimeline';
import type { ParsedPokemonPreview, RouteTimelineEntry } from '@nuzlify/shared/types';

afterEach(cleanup);

const mon = (over: Partial<ParsedPokemonPreview>): ParsedPokemonPreview => ({
  poke_id: 41, name: 'zubat', level: 10, status: 'Party', save_key: 'pid:1', origin_kind: 'wild', ...over,
});

const sceptile = mon({
  save_key: 'k1', name: 'sceptile',
  route_suggestion: { kind: 'exact', slugs: ['hoenn-route-101'], chosen: 'hoenn-route-101', gift_label: 'Static: treecko' },
});
const aggron = mon({
  save_key: 'k2', name: 'aggron',
  route_suggestion: { kind: 'one_to_many', slugs: ['granite-cave-1f', 'granite-cave-b1f'], chosen: 'granite-cave-1f', gift_label: null },
});

const timeline: RouteTimelineEntry[] = [
  { slug: 'hoenn-route-101', status: 'caught', keys: ['k1'] },
  { slug: 'hoenn-route-104', status: 'trainers', keys: [] },
  { slug: 'granite-cave', status: 'caught', keys: ['k2'] },
  { slug: 'fiery-path', status: 'attention', keys: [] },
  { slug: 'hoenn-route-110', status: 'done', keys: [] },
  { slug: 'mirage-tower', status: 'attention', keys: [] },
];

const setup = (over: Partial<Parameters<typeof SaveRouteTimeline>[0]> = {}) => {
  const props = {
    timeline,
    pokemon: [sceptile, aggron],
    inferred: [{ slug: 'hoenn-route-104', defeated: 4, total: 6, cleared: false }],
    areaPicks: { k2: 'granite-cave-1f' },
    onPick: vi.fn(),
    seen: new Set<string>(),
    onToggleSeen: vi.fn(),
    isFainted: () => false,
    ...over,
  };
  render(<SaveRouteTimeline {...props} />);
  return props;
};

const rows = () => screen.getAllByTestId('timeline-row');

test('lists every route in story order with its status', () => {
  setup();
  expect(rows().map(r => r.getAttribute('data-status'))).toEqual(
    ['caught', 'trainers', 'caught', 'attention', 'done', 'attention']);
  expect(within(rows()[0]).getByText(/sceptile/i)).toBeInTheDocument();
  expect(within(rows()[0]).getByText(/Static: treecko/)).toBeInTheDocument();
  expect(within(rows()[1]).getByText('4 of 6 trainers beaten')).toBeInTheDocument();
  expect(within(rows()[4]).getByText('Already in your progress')).toBeInTheDocument();
});

test('a partial trainer list shows the count beaten, not x of y', () => {
  setup({ inferred: [{ slug: 'hoenn-route-104', defeated: 1, total: 1, cleared: false, partial: true }] });
  expect(within(rows()[1]).getByText('1 trainer beaten')).toBeInTheDocument();
  expect(within(rows()[1]).queryByText(/of 1|all 1/)).not.toBeInTheDocument();
});

test('counts how many passed routes are marked Seen', () => {
  setup();
  expect(screen.getByText('0 of 2 marked Seen')).toBeInTheDocument();
});

test('only show these hides settled routes', () => {
  setup();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Only show these' }));
  expect(rows().map(r => r.getAttribute('data-status'))).toEqual(['attention', 'attention']);
});

test('seen toggle on an attention row', () => {
  const props = setup();
  const seenButton = within(rows()[3]).getByRole('button', { name: 'Seen: Fiery Path' });
  expect(seenButton).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(seenButton);
  expect(props.onToggleSeen).toHaveBeenCalledWith('fiery-path');
  expect(within(rows()[0]).queryByRole('checkbox')).not.toBeInTheDocument();
});

test('area pick sits inside the cave row', () => {
  const props = setup();
  const select = within(rows()[2]).getByRole('combobox', { name: 'Route for aggron' });
  fireEvent.change(select, { target: { value: 'granite-cave-b1f' } });
  expect(props.onPick).toHaveBeenCalledWith('k2', 'granite-cave-b1f');
});

test('fainted Pokémon are greyed out in the timeline, with no tag', () => {
  setup({ isFainted: p => p.save_key === 'k1' });
  expect(screen.queryByTestId('fainted-tag')).not.toBeInTheDocument();
  expect(within(rows()[0]).getByTestId('timeline-mon-k1')).toHaveAttribute('data-fainted', 'true');
  expect(within(rows()[2]).getByTestId('timeline-mon-k2')).toHaveAttribute('data-fainted', 'false');
});

test('a picked area that is itself an attention route stops asking', () => {
  setup({ areaPicks: { k2: 'mirage-tower' } });
  expect(screen.getByText('0 of 1 marked Seen')).toBeInTheDocument();
});

test('a beaten gym shows its badge', () => {
  setup({ timeline: [{ slug: 'rustboro-gym', status: 'gym', keys: [], label: 'Stone Badge from Roxanne' }] });
  const [row] = rows();
  expect(row.getAttribute('data-status')).toBe('gym');
  expect(within(row).getByText('Stone Badge from Roxanne')).toBeInTheDocument();
});

test('the section starts open and its title collapses it', () => {
  setup();
  const toggle = screen.getByRole('button', { name: 'Your route so far' });
  expect(toggle).toHaveAttribute('aria-expanded', 'true');
  expect(screen.getAllByTestId('timeline-row').length).toBeGreaterThan(0);
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryAllByTestId('timeline-row')).toHaveLength(0);
});
