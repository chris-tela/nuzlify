import { describe, expect, test, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import type { MapNode, MapRegion } from './types';
import { RegionMapSvg } from './RegionMapSvg';
import { clampView, zoomAt } from './panZoom';

const region: MapRegion = {
  id: 'test',
  label: 'Test',
  viewBox: { x: 0, y: 0, w: 20, h: 10 },
  static: { base: [{ t: 'rect', a: { x: 0, y: 0, width: 20, height: 10, class: 'terrain-sea' } }], casing: [], routes: [], joins: [], towns: [], spots: [] },
  nodes: [
    { key: 'Twinleaf Town', type: 'town', label: 'Twinleaf Town', x: 1, y: 1, w: 2, h: 2 },
    { key: 'Route 201', type: 'route', label: 'Route 201', lines: [[[3, 2], [8, 2]]] },
    { key: 'Lake Verity', type: 'spot', label: 'Lake Verity', x: 5, y: 5, spotKind: 'lake' },
    { key: 'Route 201 (twin)', type: 'route', label: 'Route 201', lines: [[[8, 2], [9, 3]]], twinOf: 'Route 201' },
  ],
  match: {},
  unplaced: [],
};

const statuses: Record<string, string> = { 'Twinleaf Town': 'seen', 'Route 201': 'caught', 'Lake Verity': 'missed' };

function setup(over: Partial<Parameters<typeof RegionMapSvg>[0]> = {}) {
  const onSelect = vi.fn();
  const utils = render(
    <RegionMapSvg
      region={region}
      statusOf={(n: MapNode) => (statuses[n.key] ?? 'unlogged') as never}
      townNumberOf={(n) => (n.key === 'Twinleaf Town' ? 1 : undefined)}
      selectedKey={null}
      hoverKey={null}
      focusStatus={null}
      catches={null}
      onSelect={onSelect}
      {...over}
    />,
  );
  return { ...utils, onSelect };
}

describe('RegionMapSvg', () => {
  test('one clickable place per non-twin node', () => {
    const { container } = setup();
    const keys = [...container.querySelectorAll('g.loc[role="button"]')].map((g) => g.getAttribute('data-key'));
    expect(keys.sort()).toEqual(['Lake Verity', 'Route 201', 'Twinleaf Town']);
  });

  test('data-status follows statusOf, twins take their original node’s status', () => {
    const { container } = setup();
    expect(container.querySelector('[data-key="Twinleaf Town"]')!.getAttribute('data-status')).toBe('seen');
    expect(container.querySelector('[data-key="Lake Verity"]')!.getAttribute('data-status')).toBe('missed');
    const routeParts = container.querySelectorAll('g.loc[data-key="Route 201"]');
    expect(routeParts.length).toBe(2);
    routeParts.forEach((g) => expect(g.getAttribute('data-status')).toBe('caught'));
  });

  test('clicking a node (or its twin) selects the node', () => {
    const { container, onSelect } = setup();
    fireEvent.click(container.querySelector('g.loc[role="button"][data-key="Lake Verity"]')!);
    expect(onSelect).toHaveBeenLastCalledWith('Lake Verity');
    fireEvent.click(container.querySelector('g.loc:not([role])[data-key="Route 201"]')!);
    expect(onSelect).toHaveBeenLastCalledWith('Route 201');
  });

  test('Enter on a focused node selects it', () => {
    const { container, onSelect } = setup();
    fireEvent.keyDown(container.querySelector('g.loc[role="button"][data-key="Twinleaf Town"]')!, { key: 'Enter' });
    expect(onSelect).toHaveBeenLastCalledWith('Twinleaf Town');
  });

  test('the selected node has is-selected', () => {
    const { container } = setup({ selectedKey: 'Route 201' });
    container.querySelectorAll('g.loc[data-key="Route 201"]').forEach((g) => expect(g.classList.contains('is-selected')).toBe(true));
    expect(container.querySelector('[data-key="Lake Verity"]')!.classList.contains('is-selected')).toBe(false);
  });

  test('the town shows its number', () => {
    const { container } = setup();
    expect(container.querySelector('[data-key="Twinleaf Town"] .town-num')!.textContent).toBe('1');
  });

  test('status filter and catch tokens', () => {
    const { container } = setup({ focusStatus: 'caught', catches: [{ nodeKey: 'Route 201', spriteSrc: '/s/piplup.png' }] });
    expect(container.querySelector('svg.route-map-svg')!.getAttribute('data-focus')).toBe('caught');
    expect(container.querySelectorAll('.token image').length).toBe(1);
  });

  test('static shapes are drawn', () => {
    const { container } = setup();
    expect(container.querySelector('rect.terrain-sea')).not.toBeNull();
  });
});

describe('panZoom', () => {
  const base = { x: 0, y: 0, w: 20, h: 10 };
  test('clampView keeps zoom in range and the view inside the map', () => {
    expect(clampView({ x: -5, y: 50, w: 0, h: 0, z: 0.5 }, base, 4)).toEqual({ x: 0, y: 0, w: 20, h: 10, z: 1 });
    expect(clampView({ x: 100, y: 100, w: 0, h: 0, z: 9 }, base, 4)).toEqual({ x: 15, y: 7.5, w: 5, h: 2.5, z: 4 });
  });
  test('zoomAt keeps the map point under the pointer', () => {
    // pointer at the centre of the frame (fractions 0.5, 0.5), map point (10, 5), zoom 2
    expect(zoomAt(2, 10, 5, 0.5, 0.5, base, 4)).toEqual({ x: 5, y: 2.5, w: 10, h: 5, z: 2 });
  });
});

describe('gym towns', () => {
  test('a gym town wears a gym badge on its corner; other towns do not', () => {
    const gymRegion: MapRegion = {
      ...region,
      nodes: region.nodes.map((n) => (n.key === 'Twinleaf Town' ? { ...n, gym: true } : n)),
    };
    const { container } = setup({ region: gymRegion });
    const town = container.querySelector('g.loc[data-key="Twinleaf Town"]')!;
    expect(town.querySelector('.gym-badge')).toBeTruthy();
    expect(town.querySelector('.gym-num')).toBeNull();
    const plain = setup();
    expect(plain.container.querySelector('.gym-badge')).toBeNull();
  });
});

test('a pan whose first frame is stamped before it started never flips the viewBox', () => {
  // the first animation frame's timestamp is when that frame began, which can be well before the pan was asked for
  // (a pan requested while the page is still loading)
  const frames: FrameRequestCallback[] = [];
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  const { container } = setup({ panToKey: 'Lake Verity' });
  const svg = container.querySelector('svg')!;
  const t0 = performance.now();
  frames.shift()!(t0 - 400);
  const [, , w, h] = svg.getAttribute('viewBox')!.split(' ').map(Number);
  expect(w).toBeGreaterThan(0);
  expect(h).toBeGreaterThan(0);
  vi.unstubAllGlobals();
});

describe('scrollsPage (the small map on a public place page)', () => {
  const zoomIn = (svg: SVGSVGElement) => fireEvent.wheel(svg, { deltaY: -200, ctrlKey: true });
  const plainWheel = (svg: SVGSVGElement) => {
    const e = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true });
    svg.dispatchEvent(e);
    return e.defaultPrevented;
  };

  test('the run map: zoomed in, plain scroll and one-finger drags move the map', () => {
    const svg = setup().container.querySelector('svg')!;
    zoomIn(svg);
    expect(svg.style.touchAction).toBe('none');
    expect(plainWheel(svg)).toBe(true);
  });

  test('zoomed in, plain scroll and one-finger drags still scroll the page', () => {
    const svg = setup({ scrollsPage: true }).container.querySelector('svg')!;
    zoomIn(svg);
    expect(svg.style.touchAction).toBe('pan-y');
    expect(plainWheel(svg)).toBe(false);
  });
});
