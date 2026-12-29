import { afterEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { TownNode } from './types';
import { buildProgressIndex } from './status';
import { PlacePanel, type PlaceActions, type RowState } from './PlacePanel';

const walk = (rate: number) => [{ method: 'walk', rates: { default: rate }, special: false }];
const row = (name: string, rate: number) => [{ name }, { min_level: 10 }, { max_level: 12 }, {}, {}, walk(rate)];

const data = vi.hoisted(() => ({
  encounters: {} as Record<string, unknown[]>,
  derived: {} as Record<string, string[]>,
}));

vi.mock('@nuzlify/shared/hooks/useRoutes', () => ({
  useRouteEncounters: (route: string | null) => ({
    data: route ? { data: data.encounters[route] ?? [] } : undefined,
    isLoading: false,
    fetchStatus: 'idle',
  }),
  useDerivedRoutes: (_id: number | null, route: string | null) => ({ data: route ? data.derived[route] ?? [] : [] }),
}));

afterEach(() => {
  cleanup();
  data.encounters = {};
  data.derived = {};
});

const node: TownNode = { key: 'Mt. Coronet', type: 'town', label: 'Mt. Coronet', x: 0, y: 0, w: 1, h: 1 };

function renderPanel(norates = false, slugs = ['mt-coronet']) {
  return render(
    <PlacePanel
      node={node}
      place={{ slugs, subSlugs: [] }}
      gameFileId={1}
      gameName="platinum"
      idx={buildProgressIndex(['mt-coronet-2f'], [])}
      norates={norates}
      onClose={() => {}}
    />,
  );
}


// places with floors or sub-areas show one at a time, picked from a dropdown
const pickArea = (scope: HTMLElement, value: string) =>
  fireEvent.change(within(scope).getByRole('combobox', { name: 'Area' }), { target: { value } });
const areaOptions = (scope: HTMLElement) =>
  within(within(scope).getByRole('combobox', { name: 'Area' }))
    .getAllByRole('option')
    .map((o) => o.textContent);

describe('PlacePanel', () => {
  test('an area with floors offers a dropdown: the area first, then floors in server order, one shown at a time', () => {
    data.derived['mt-coronet'] = ['mt-coronet-1f', 'mt-coronet-2f'];
    data.encounters['mt-coronet'] = [row('zubat', 30)];
    const { container } = renderPanel();
    expect(areaOptions(container)).toEqual(['Mt Coronet · Not logged', 'Mt Coronet 1F · Not logged', 'Mt Coronet 2F · Seen']);
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Mt Coronet']);
    pickArea(container, 'mt-coronet-2f');
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Mt Coronet 2F']);
  });

  test('a place without floors has no dropdown', () => {
    data.encounters['mt-coronet'] = [row('zubat', 30)];
    renderPanel();
    expect(screen.queryByRole('combobox', { name: 'Area' })).toBeNull();
  });

  test('rows show sprite, method icon and rate, best rate first', () => {
    data.encounters['mt-coronet'] = [row('zubat', 10), row('geodude', 40)];
    const { container } = renderPanel();
    const names = [...container.querySelectorAll('.place-row-name')].map((n) => n.textContent);
    expect(names).toEqual(['geodude', 'zubat']);
    expect(container.querySelector('img[src="/images/encounters/walk.png"]')).not.toBeNull();
    expect(container.querySelector('img[src="/assets/sprites/pokemon/geodude.webp"]')).not.toBeNull();
    expect(screen.getByText('40%')).toBeTruthy();
    expect(screen.getAllByText('Lv. 10-12', { selector: '.place-row-level' })).toHaveLength(2);
  });

  test('a section with no encounters says so', () => {
    data.derived['mt-coronet'] = ['mt-coronet-2f'];
    data.encounters['mt-coronet'] = [row('zubat', 30)];
    const { container } = renderPanel();
    pickArea(container, 'mt-coronet-2f');
    expect(screen.getByText('No wild Pokémon here')).toBeTruthy();
  });

  test('each section has its own status pill', () => {
    data.derived['mt-coronet'] = ['mt-coronet-2f'];
    const { container } = renderPanel();
    const pill = () => document.querySelector('.place-status-pill')!.textContent;
    expect(pill()).toBe('Not logged');
    pickArea(container, 'mt-coronet-2f');
    expect(pill()).toBe('Seen');
  });

  test('norates hides rates', () => {
    data.encounters['mt-coronet'] = [row('zubat', 30)];
    renderPanel(true);
    expect(screen.queryByText(/%/)).toBeNull();
  });

  test('special encounters sit in a details block', () => {
    data.encounters['mt-coronet'] = [
      [{ name: 'spiritomb' }, { min_level: 25 }, { max_level: 25 }, {}, {}, [{ method: 'walk', rates: { default: 100 }, special: true, special_condition: 'odd keystone' }]],
    ];
    const { container } = renderPanel();
    expect(container.querySelector('details summary')!.textContent).toBe('Special encounters (1)');
  });

  describe('catching from the panel', () => {
    const makeActions = (owned: string[] = [], closed: string[] = []) => ({
      rowState: (_slug: string, pokemon: string, sectionStatus: string) =>
        (sectionStatus === 'caught' ? 'locked' : owned.includes(pokemon) ? 'owned' : 'catchable') as RowState,
      canLog: (slug: string) => !closed.includes(slug),
      onCatch: vi.fn<PlaceActions['onCatch']>(),
      onMarkSeen: vi.fn<PlaceActions['onMarkSeen']>(),
    }) satisfies PlaceActions;
    const panel = (actions: PlaceActions, idx = buildProgressIndex([], [])) =>
      render(
        <PlacePanel
          node={node}
          place={{ slugs: ['mt-coronet'], subSlugs: [] }}
          gameFileId={1}
          gameName="platinum"
          idx={idx}
          norates={false}
          onClose={() => {}}
          actions={actions}
        />,
      );
    const rowOf = (name: string) => screen.getByText(name).closest('li')!;

    test('tapping a catchable row opens the catch form for that route and Pokémon', () => {
      data.encounters['mt-coronet'] = [row('zubat', 30)];
      const actions = makeActions();
      panel(actions);
      fireEvent.click(within(rowOf('zubat')).getByRole('button', { name: 'Catch zubat' }));
      expect(actions.onCatch).toHaveBeenCalledWith('mt-coronet', 'zubat');
    });

    test('a Pokémon whose family is owned is greyed, tagged Owned and has no catch button', () => {
      data.encounters['mt-coronet'] = [row('zubat', 30)];
      panel(makeActions(['zubat']));
      expect(rowOf('zubat').getAttribute('aria-disabled')).toBe('true');
      expect(within(rowOf('zubat')).getByText('Owned')).toBeTruthy();
      expect(within(rowOf('zubat')).queryByRole('button')).toBeNull();
    });

    test('a caught section locks its rows and offers no Mark as Seen or gift button', () => {
      data.encounters['mt-coronet'] = [row('zubat', 30)];
      panel(makeActions([], ['mt-coronet']), buildProgressIndex(['mt-coronet'], [{ id: 1, name: 'zubat', caught_on: 'mt-coronet' }] as never));
      expect(within(rowOf('zubat')).queryByRole('button')).toBeNull();
      expect(screen.queryByRole('button', { name: /Mark as Seen/ })).toBeNull();
      expect(screen.queryByRole('button', { name: /Log Pokémon/ })).toBeNull();
    });

    test('section buttons act on their own route: Mark as Seen on a floor, gift or trade with no Pokémon', () => {
      data.derived['mt-coronet'] = ['mt-coronet-1f'];
      const actions = makeActions();
      const { container } = panel(actions);
      pickArea(container, 'mt-coronet-1f');
      const floor = screen.getByRole('region', { name: 'Mt Coronet 1F' });
      fireEvent.click(within(floor).getByRole('button', { name: 'Mark as Seen' }));
      expect(actions.onMarkSeen).toHaveBeenCalledWith('mt-coronet-1f');
      fireEvent.click(within(floor).getByRole('button', { name: 'Log Pokémon' }));
      expect(actions.onCatch).toHaveBeenCalledWith('mt-coronet-1f');
    });
  });
});

describe('buttons match the rest of the app', () => {
  test('section buttons and Catch use the shared btn styles', () => {
    data.encounters['mt-coronet'] = [row('zubat', 30)];
    render(
      <PlacePanel
        node={node}
        place={{ slugs: ['mt-coronet'], subSlugs: [] }}
        gameFileId={1}
        gameName="platinum"
        idx={buildProgressIndex([], [])}
        norates={false}
        onClose={() => {}}
        actions={{ rowState: () => 'catchable', canLog: () => true, onCatch: () => {}, onMarkSeen: () => {} }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Log Pokémon' }).className).toMatch(/btn btn-primary/);
    expect(screen.getByRole('button', { name: 'Mark as Seen' }).className).toMatch(/btn btn-outline/);
    expect(screen.getByRole('button', { name: 'Catch zubat' }).className).toMatch(/btn btn-outline/);
  });
});
