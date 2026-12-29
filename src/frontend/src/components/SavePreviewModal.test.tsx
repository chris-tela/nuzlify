import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { SavePreviewModal } from './SavePreviewModal';
import type { MergePreview, ParsedPokemonPreview, ParsedSavePreview } from '@nuzlify/shared/types';

afterEach(cleanup);

const mon = (over: Partial<ParsedPokemonPreview>): ParsedPokemonPreview => ({
  poke_id: 41,
  name: 'zubat',
  level: 10,
  status: 'Party',
  save_key: 'pid:1',
  origin_kind: 'wild',
  save_storage: 'party',
  save_box: null,
  save_slot: 0,
  ...over,
});

const preview = (pokemon: ParsedPokemonPreview[], over: Partial<ParsedSavePreview> = {}): ParsedSavePreview => ({
  generation: 3,
  game: 'Emerald',
  compatible_versions: ['emerald'],
  trainer_name: 'MAY',
  badges: [],
  pokemon,
  route_summary: { mapped: 1, ambiguous: 1, unmapped_ids: [], non_route: 0, unknown: 0 },
  progress: { badge_count: 0, tid: 1, sid: 2 },
  box_names: { '0': 'BOX 1', '1': 'GRAVEYARD' },
  ...over,
});

const exact = mon({
  save_key: 'pid:a',
  route_suggestion: { kind: 'exact', slugs: ['hoenn-route-101'], chosen: 'hoenn-route-101', gift_label: null },
});
const ambiguous = mon({
  save_key: 'pid:b',
  name: 'geodude',
  route_suggestion: {
    kind: 'one_to_many',
    slugs: ['granite-cave-1f', 'granite-cave-b1f'],
    chosen: 'granite-cave-b1f',
    gift_label: null,
  },
});

const merge = (over: Partial<MergePreview> = {}): MergePreview => ({
  blocked_reason: null,
  update_count: 0,
  create_count: 0,
  possibly_gone: [],
  uncertain_matches: [],
  moved_out_of_death_box: [],
  death_boxes: [],
  route_progress: [],
  ...over,
});

const timeline = [
  { slug: 'hoenn-route-101', status: 'caught' as const, keys: ['pid:a'] },
  { slug: 'granite-cave', status: 'caught' as const, keys: ['pid:b'] },
  { slug: 'hoenn-route-103', status: 'attention' as const, keys: [] },
  { slug: 'hoenn-route-102', status: 'attention' as const, keys: [] },
];

test('routes show as one timeline with no checkbox on settled routes', () => {
  render(<SavePreviewModal preview={preview([exact, ambiguous], { route_timeline: timeline })} mode="create" onConfirm={vi.fn()} onCancel={vi.fn()} />);
  expect(screen.getByText('Your route so far')).toBeInTheDocument();
  const rows = screen.getAllByTestId('timeline-row');
  expect(rows.map(r => r.getAttribute('data-status'))).toEqual(['caught', 'caught', 'attention', 'attention']);
  expect(within(rows[0]).queryByRole('checkbox')).not.toBeInTheDocument();
});

test('area pick sends only one_to_many', () => {
  const onConfirm = vi.fn();
  render(<SavePreviewModal preview={preview([exact, ambiguous], { route_timeline: timeline })} mode="create" onConfirm={onConfirm} onCancel={vi.fn()} />);
  const select = screen.getByRole('combobox', { name: 'Route for geodude' });
  expect(select).toHaveValue('granite-cave-b1f');
  fireEvent.change(select, { target: { value: 'granite-cave-1f' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Import' }));
  const [choices, gameName] = onConfirm.mock.calls[0];
  expect(gameName).toBe('emerald');
  expect(choices.confirmed_routes).toEqual({ 'pid:b': 'granite-cave-1f' });
  expect(choices.confirmed_inferred).toBeUndefined();
});

test('passed routes start as Seen and can be unmarked', () => {
  const onConfirm = vi.fn();
  render(<SavePreviewModal preview={preview([exact], { route_timeline: timeline })} mode="create" onConfirm={onConfirm} onCancel={vi.fn()} />);
  const boxes = screen.getAllByRole('button', { name: /^Seen: / });
  expect(boxes).toHaveLength(2);
  boxes.forEach(b => expect(b).toHaveAttribute('aria-pressed', 'true'));
  expect(screen.getByText('2 marked Seen')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Import' }));
  expect(onConfirm.mock.calls[0][0].seen_routes).toEqual(['hoenn-route-103', 'hoenn-route-102']);
  fireEvent.click(boxes[0]);
  expect(boxes[0]).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByText('1 of 2 marked Seen')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Import' }));
  expect(onConfirm.mock.calls[1][0].seen_routes).toEqual(['hoenn-route-102']);
});

test('no attention count without attention routes', () => {
  render(<SavePreviewModal preview={preview([exact])} mode="create" onConfirm={vi.fn()} onCancel={vi.fn()} />);
  expect(screen.queryByText(/^\d+( of \d+)? marked Seen$/)).not.toBeInTheDocument();
});

test('picked area that is an attention route is not sent as seen', () => {
  const onConfirm = vi.fn();
  const t = [...timeline, { slug: 'granite-cave-1f', status: 'attention' as const, keys: [] }];
  render(<SavePreviewModal preview={preview([exact, ambiguous], { route_timeline: t })} mode="create" onConfirm={onConfirm} onCancel={vi.fn()} />);
  // Starts Seen; picking it as a catch route takes it out of the Seen list.
  expect(screen.getByRole('button', { name: 'Seen: Granite Cave 1F' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.change(screen.getByRole('combobox', { name: 'Route for geodude' }), { target: { value: 'granite-cave-1f' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Import' }));
  expect(onConfirm.mock.calls[0][0].seen_routes).not.toContain('granite-cave-1f');
});

test('untracked places are named, not called unmapped', () => {
  const p = preview([exact], {
    route_summary: { mapped: 1, ambiguous: 0, unmapped_ids: [], untracked_ids: [7], non_route: 0, unknown: 0 },
  });
  const nacrene = { ...exact, save_key: 'pid:n', met_location_id: 7, met_location_name: 'Nacrene City', route_suggestion: null };
  render(<SavePreviewModal preview={{ ...p, pokemon: [exact, nacrene] }} mode="create" onConfirm={vi.fn()} onCancel={vi.fn()} />);
  expect(screen.getByText('After the main story (not tracked)')).toBeInTheDocument();
  expect(screen.getByTestId('untracked')).toHaveTextContent('Nacrene City');
  expect(screen.queryByText(/not mapped yet/)).not.toBeInTheDocument();
});

test('a death box marks its Pokémon fainted in the save list', () => {
  const boxed = mon({ save_key: 'pid:c', name: 'wurmple', status: 'Stored', save_storage: 'box', save_box: 1 });
  render(<SavePreviewModal preview={preview([exact, boxed])} mode="create" onConfirm={vi.fn()} onCancel={vi.fn()} />);
  const wurmple = () => screen.getByTestId('save-mon-pid:c');
  expect(screen.getByLabelText(/GRAVEYARD \(1\)/)).toBeChecked();
  expect(wurmple()).toHaveAttribute('data-fainted', 'true');
  expect(within(wurmple()).getByText('In death box')).toBeInTheDocument();
  expect(within(wurmple()).queryByRole('button')).not.toBeInTheDocument();
  fireEvent.click(screen.getByLabelText(/GRAVEYARD \(1\)/));
  expect(wurmple()).toHaveAttribute('data-fainted', 'false');
  expect(within(wurmple()).getByRole('button', { name: 'Fainted: wurmple' })).toHaveAttribute('aria-pressed', 'false');
});

test('each Pokémon in the save list has one fainted toggle and no second label', () => {
  render(<SavePreviewModal preview={preview([exact])} mode="create" onConfirm={vi.fn()} onCancel={vi.fn()} />);
  const zubat = screen.getByTestId('save-mon-pid:a');
  const toggle = within(zubat).getByRole('button', { name: 'Fainted: zubat' });
  expect(toggle).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-pressed', 'true');
  expect(zubat).toHaveAttribute('data-fainted', 'true');
  expect(within(zubat).queryByTestId('fainted-tag')).not.toBeInTheDocument();
  expect(within(zubat).queryByRole('checkbox')).not.toBeInTheDocument();
  fireEvent.click(toggle);
  expect(zubat).toHaveAttribute('data-fainted', 'false');
});

test('death box list only shows boxes that hold Pokémon', () => {
  const boxed = mon({ save_key: 'pid:c', name: 'wurmple', status: 'Stored', save_storage: 'box', save_box: 1 });
  render(<SavePreviewModal preview={preview([exact, boxed])} mode="create" onConfirm={vi.fn()} onCancel={vi.fn()} />);
  expect(screen.getByLabelText(/GRAVEYARD \(1\)/)).toBeInTheDocument();
  expect(screen.queryByLabelText(/BOX 1/)).not.toBeInTheDocument();
});

test('shows gen1 no-location copy', () => {
  const gen1 = preview([mon({ save_key: 'lc:dv:0:1:16', origin_kind: 'unknown' })], {
    generation: 1, game: 'Red/Blue', compatible_versions: ['red', 'blue'],
  });
  render(<SavePreviewModal preview={gen1} mode="create" onConfirm={vi.fn()} onCancel={vi.fn()} />);
  expect(screen.getByText(/doesn't record where Pokémon were caught/)).toBeInTheDocument();
  expect(screen.queryAllByTestId('timeline-row')).toHaveLength(0);
});

test('gold/silver badges alone build a timeline', () => {
  const gs = preview([mon({ save_key: 'lc:dv:0:1:16', origin_kind: 'unknown' })], {
    generation: 2, game: 'Gold/Silver', compatible_versions: ['gold'], badges: ['Zephyr'],
    route_timeline: [
      { slug: 'johto-route-29', status: 'attention', keys: [] },
      { slug: 'violet-gym', status: 'gym', keys: [], label: 'Zephyr Badge from Falkner' },
    ],
  });
  render(<SavePreviewModal preview={gs} mode="create" onConfirm={vi.fn()} onCancel={vi.fn()} />);
  expect(screen.getAllByTestId('timeline-row')).toHaveLength(2);
});

test('gen1 shows the timeline worked out from badges and trainers', () => {
  const onConfirm = vi.fn();
  const gen1 = preview([mon({ save_key: 'lc:dv:0:1:16', origin_kind: 'unknown' })], {
    generation: 1, game: 'Red/Blue', compatible_versions: ['red'], badges: ['Boulder'],
    inferred_routes: [{ slug: 'kanto-route-3', defeated: 1, total: 8, cleared: false }],
    route_timeline: [
      { slug: 'kanto-route-1', status: 'attention', keys: [] },
      { slug: 'pewter-gym', status: 'gym', keys: [], label: 'Boulder Badge from Brock' },
      { slug: 'kanto-route-3', status: 'trainers', keys: [] },
    ],
  });
  render(<SavePreviewModal preview={gen1} mode="create" onConfirm={onConfirm} onCancel={vi.fn()} />);
  expect(screen.getAllByTestId('timeline-row')).toHaveLength(3);
  expect(screen.getByText(/worked out from badges and trainers/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^Seen: .*Route 1$/ })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Import' }));
  expect(onConfirm.mock.calls[0][0].seen_routes).toEqual(['kanto-route-1']);
});

test('blocked_reason disables apply', () => {
  render(
    <SavePreviewModal
      preview={preview([exact])}
      mode="update"
      mergePreview={merge({ blocked_reason: 'This save looks like a different or reset run.' })}
      onConfirm={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
  expect(screen.getByRole('alert')).toHaveTextContent('different or reset run');
  expect(screen.getByRole('button', { name: 'Confirm Update' })).toBeDisabled();
});

test('possibly_gone listed not removed', () => {
  render(
    <SavePreviewModal
      preview={preview([exact])}
      mode="update"
      mergePreview={merge({ possibly_gone: [{ id: 9, name: 'wurmple', level: 7 }] })}
      onConfirm={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
  expect(screen.getByText('Not found in this save (1)')).toBeInTheDocument();
  expect(within(screen.getByTestId('possibly-gone')).getByText(/wurmple/i)).toBeInTheDocument();
  expect(screen.queryByText(/being removed/i)).not.toBeInTheDocument();
});

test('death boxes pre-ticked from box names and mark fainted', () => {
  const boxed = mon({ save_key: 'pid:c', name: 'wurmple', status: 'Stored', save_storage: 'box', save_box: 1 });
  const onConfirm = vi.fn();
  render(<SavePreviewModal preview={preview([exact, boxed])} mode="create" onConfirm={onConfirm} onCancel={vi.fn()} />);
  expect(screen.getByLabelText(/GRAVEYARD \(1\)/)).toBeChecked();
  expect(screen.getByTestId('death-box-note')).toHaveTextContent('1 Pokémon will be marked Fainted');
  fireEvent.click(screen.getByLabelText('Fainted: zubat'));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Import' }));
  expect(onConfirm.mock.calls[0][0]).toMatchObject({ death_boxes: [1], fainted_keys: ['pid:a'] });
});

test('update mode uses the saved death boxes and sends rejected matches', () => {
  const onConfirm = vi.fn();
  render(
    <SavePreviewModal
      preview={preview([
        exact,
        mon({ save_key: 'pid:d', name: 'zigzagoon', status: 'Stored', save_storage: 'box', save_box: 0 }),
        mon({ save_key: 'pid:e', name: 'wurmple', status: 'Stored', save_storage: 'box', save_box: 1 }),
      ])}
      mode="update"
      mergePreview={merge({
        death_boxes: [0],
        uncertain_matches: [{ row: { id: 4, name: 'zubat', level: 9 }, save_key: 'pid:a', incoming_name: 'zubat', incoming_level: 10 }],
      })}
      onConfirm={onConfirm}
      onCancel={vi.fn()}
    />,
  );
  expect(screen.getByLabelText(/BOX 1/)).toBeChecked();
  expect(screen.getByLabelText(/GRAVEYARD/)).not.toBeChecked();
  fireEvent.click(within(screen.getByTestId('uncertain-match-4')).getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Update' }));
  expect(onConfirm.mock.calls[0][0]).toMatchObject({ death_boxes: [0], rejected_matches: [4] });
});

test('inferred routes show their trainer count on the timeline', () => {
  const inferred_routes = [{ slug: 'hoenn-route-104', defeated: 1, total: 6, cleared: false }];
  const route_timeline = [{ slug: 'hoenn-route-104', status: 'trainers' as const, keys: [] }];
  render(<SavePreviewModal preview={preview([exact], { inferred_routes, route_timeline })} mode="create" onConfirm={vi.fn()} onCancel={vi.fn()} />);
  const [row] = screen.getAllByTestId('timeline-row');
  expect(within(row).getByText('1 of 6 trainers beaten')).toBeInTheDocument();
});

test('no inferred section without inferred routes', () => {
  render(<SavePreviewModal preview={preview([exact])} mode="create" onConfirm={vi.fn()} onCancel={vi.fn()} />);
  expect(screen.queryAllByTestId('timeline-row')).toHaveLength(0);
});

test('version choice is clearly required before import', () => {
  const p = preview([exact], { compatible_versions: ['ruby', 'sapphire'], game: 'Ruby/Sapphire' });
  const onConfirm = vi.fn();
  render(<SavePreviewModal preview={p} mode="create" onConfirm={onConfirm} onCancel={vi.fn()} />);
  const picker = screen.getByRole('group', { name: 'Which version are you playing? (required)' });
  expect(within(picker).getByText('Required')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Confirm Import' })).toBeDisabled();
  expect(screen.getByText('Pick your version above to import.')).toBeInTheDocument();
  fireEvent.click(within(picker).getByRole('button', { name: /Sapphire/ }));
  expect(within(picker).getByRole('button', { name: /Sapphire/ })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.queryByText('Pick your version above to import.')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Import' }));
  expect(onConfirm.mock.calls[0][1]).toBe('sapphire');
});

const gen1Preview = () => {
  const butterfree = mon({
    save_key: 'lc:a', name: 'butterfree', poke_id: 12, origin_kind: 'unknown',
    route_suggestion: { kind: 'candidates', slugs: ['viridian-forest'], chosen: 'viridian-forest', gift_label: null },
  });
  const pidgey = mon({
    save_key: 'lc:b', name: 'pidgey', poke_id: 16, origin_kind: 'unknown',
    route_suggestion: { kind: 'candidates', slugs: ['kanto-route-1', 'kanto-route-2'], chosen: null, gift_label: null },
  });
  return preview([butterfree, pidgey], {
    generation: 1, game: 'Red/Blue', compatible_versions: ['red'], badges: ['Boulder'],
    inferred_routes: [{ slug: 'kanto-route-3', defeated: 1, total: 8, cleared: false }],
    route_timeline: [
      { slug: 'pallet-town', status: 'attention', keys: [], no_match: true },
      { slug: 'kanto-route-1', status: 'attention', keys: [] },
      { slug: 'kanto-route-2', status: 'attention', keys: [] },
      { slug: 'viridian-forest', status: 'attention', keys: [] },
      { slug: 'pewter-gym', status: 'gym', keys: [], label: 'Boulder Badge from Brock' },
      { slug: 'kanto-route-3', status: 'trainers', keys: [] },
    ],
  });
};

const rowStatus = (slug: string) =>
  screen.getAllByTestId('timeline-row').find(r => r.textContent?.includes(formatRoute(slug)))?.getAttribute('data-status');
const formatRoute = (slug: string) => ({
  'pallet-town': 'Pallet Town', 'kanto-route-1': 'Route 1', 'kanto-route-2': 'Route 2',
  'viridian-forest': 'Viridian Forest', 'kanto-route-3': 'Route 3',
} as Record<string, string>)[slug];

test('gen1 catches get a route picker, pre-filled where only one fits', () => {
  const onConfirm = vi.fn();
  render(<SavePreviewModal preview={gen1Preview()} mode="create" onConfirm={onConfirm} onCancel={vi.fn()} />);
  const list = screen.getByTestId('where-caught');
  expect(within(list).getByLabelText(/Route for butterfree/i)).toHaveValue('viridian-forest');
  expect(within(list).getByLabelText(/Route for pidgey/i)).toHaveValue('');
  expect(rowStatus('viridian-forest')).toBe('caught');
  expect(rowStatus('kanto-route-1')).toBe('attention');
  expect(within(list).getByText('Filled in: the only route that fits')).toBeInTheDocument();
  expect(within(list).getByText('2 possible routes')).toBeInTheDocument();
  expect(screen.getByTestId('where-caught-progress')).toHaveTextContent('1 of 2 placed');

  fireEvent.change(within(list).getByLabelText(/Route for pidgey/i), { target: { value: 'kanto-route-1' } });
  expect(rowStatus('kanto-route-1')).toBe('caught');
  expect(screen.getByTestId('where-caught-progress')).toHaveTextContent('2 of 2 placed');

  fireEvent.click(screen.getByRole('button', { name: 'Confirm Import' }));
  const choices = onConfirm.mock.calls[0][0];
  expect(choices.confirmed_routes).toEqual({ 'lc:a': 'viridian-forest', 'lc:b': 'kanto-route-1' });
  // Passed routes start as Seen; Route 1 and Viridian Forest became catch routes.
  expect(choices.seen_routes).toEqual(['pallet-town', 'kanto-route-2']);
});

test('gen1 passed routes start as Seen and can be unmarked', () => {
  const onConfirm = vi.fn();
  render(<SavePreviewModal preview={gen1Preview()} mode="create" onConfirm={onConfirm} onCancel={vi.fn()} />);
  expect(screen.getByText(/No Pokémon you own lives here/)).toBeInTheDocument();
  const pallet = screen.getByRole('button', { name: 'Seen: Pallet Town' });
  expect(pallet).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(pallet);
  fireEvent.click(screen.getByRole('button', { name: /^Seen: .*Route 2$/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Seen: .*Route 1$/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Import' }));
  expect(onConfirm.mock.calls[0][0].seen_routes).toEqual([]);
  expect(onConfirm.mock.calls[0][0].confirmed_routes).toEqual({ 'lc:a': 'viridian-forest' });
});

test('a hidden route section sends none of its pre-filled picks or Seen marks', () => {
  const onConfirm = vi.fn();
  const gen1 = preview([mon({
    save_key: 'lc:dv:0:1:74', name: 'geodude', origin_kind: 'unknown',
    route_suggestion: { kind: 'candidates', slugs: ['mt-moon'], chosen: 'mt-moon', gift_label: null },
  })], {
    generation: 1, game: 'Red/Blue', compatible_versions: ['red'], badges: ['Boulder'],
    route_timeline: [],
  });
  render(<SavePreviewModal preview={gen1} mode="create" onConfirm={onConfirm} onCancel={vi.fn()} />);
  expect(screen.queryAllByTestId('timeline-row')).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: 'Confirm Import' }));
  const [choices] = onConfirm.mock.calls[0];
  expect(choices.confirmed_routes).toEqual({});
  expect(choices.seen_routes).toEqual([]);
});

test('uncertain matches show the sprite of both Pokémon', () => {
  render(
    <SavePreviewModal
      preview={preview([exact])}
      mode="update"
      mergePreview={merge({
        uncertain_matches: [{ row: { id: 4, name: 'zubat', level: 9 }, save_key: 'pid:a', incoming_name: 'golbat', incoming_level: 22 }],
      })}
      onConfirm={vi.fn()}
      onCancel={vi.fn()}
    />,
  );
  const match = screen.getByTestId('uncertain-match-4');
  const sprites = [...match.querySelectorAll('img')].map(img => img.getAttribute('src') ?? '');
  expect(sprites).toHaveLength(2);
  expect(sprites[0]).toMatch(/zubat/i);
  expect(sprites[1]).toMatch(/golbat/i);
});

test('a failed import shows its error next to the confirm button', () => {
  render(
    <SavePreviewModal preview={preview([exact])} mode="create" error="Create an account to create more game files!"
      onConfirm={vi.fn()} onCancel={vi.fn()} />,
  );
  const alert = within(screen.getByTestId('import-actions')).getByRole('alert');
  expect(alert).toHaveTextContent('Create an account to create more game files!');
});
