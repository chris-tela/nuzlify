import { describe, expect, test } from 'vitest';
import { CARD_WIDTH, layoutCard, wrapText, type CardOp } from './cardLayout';
import type { CardMon, RunSummary } from './runSummary';

// The pixel font is exactly as wide as it is tall; the body font about half that.
const measure = (text: string, size: number, font: 'pixel' | 'body') => text.length * size * (font === 'pixel' ? 1 : 0.55);

const mons = (n: number, mvp = -1, name = 'Biscuit'): CardMon[] =>
  Array.from({ length: n }, (_, i) => ({ id: i, name, sprite: `/s/${i}.webp`, type: 'fire', caughtOn: 'Seafloor Cavern', isMvp: i === mvp }));

const run = (over: Partial<RunSummary> = {}): RunSummary => ({
  outcome: 'won', gameTitle: 'Pokémon Emerald', title: 'HALL OF FAME', subtitle: 'Pokémon League champion!',
  teamLabel: 'Champions', team: mons(6), retired: mons(6), fainted: mons(7), badges: [], ...over,
});
const wiped = { outcome: 'wiped' as const, title: 'GAME OVER' };
const badges = (n: number) => Array.from({ length: n }, (_, i) => ({ url: `/b/${i}`, label: `Badge ${i}`, earned: i < 4 }));

const layout = (over?: Partial<RunSummary>) => layoutCard(run(over), measure);
const texts = (ops: CardOp[]) => ops.flatMap((o) => (o.kind === 'text' ? [o.text] : []));
const sprites = (ops: CardOp[], effect?: string) => ops.flatMap((o) => (o.kind === 'image' && o.url?.startsWith('/s/') && (!effect || o.effect === effect) ? [o] : []));

describe('layoutCard', () => {
  test.each([
    ['normal', {}],
    ['30 and 30', { retired: mons(30, 0), fainted: mons(30) }],
    ['nothing but a team of one', { team: mons(1), retired: [], fainted: [] }],
    ['long names', { team: mons(6, 1, 'WWWWWWWWWWWWWWW'), fainted: mons(7, 0, 'WWWWWWWWWWWWWWW') }],
    ['wiped with 16 badges', { ...wiped, badges: badges(16) }],
    ['a party over six', { team: mons(9) }],
    ['a very long game name', { gameTitle: `Pokémon ${'Blaze Black '.repeat(6)}` }],
  ])('keeps everything inside the image: %s', (_, over) => {
    const { height, ops } = layout(over);
    for (const op of ops) {
      const [left, right] = op.kind !== 'text' ? [op.x, op.x + op.w]
        : [0, 1].map((side) => op.x + measure(op.text, op.size, op.font) * (side - (op.align === 'center' ? 0.5 : op.align === 'right' ? 1 : 0)));
      expect(left).toBeGreaterThanOrEqual(0);
      expect(right).toBeLessThanOrEqual(CARD_WIDTH);
      expect(op.y).toBeGreaterThanOrEqual(0);
      expect(op.y + (op.kind === 'text' ? op.size : op.h)).toBeLessThanOrEqual(height);
    }
  });

  test('gives the MVP the same space as everyone else', () => {
    const spots = (mvp: number) => sprites(layout({ team: mons(6, mvp), fainted: mons(30, mvp) }).ops).map(({ x, y, w, h }) => [x, y, w, h]);
    expect(spots(0)).toEqual(spots(-1));
    expect(layout({ fainted: mons(30, 0) }).height).toBe(layout({ fainted: mons(30) }).height);
  });

  test('labels the trophy in a normal run', () => {
    const { ops } = layout({ retired: mons(6, 0) });
    expect(ops.filter((o) => o.kind === 'trophy')).toHaveLength(1);
    expect(texts(ops)).toContain('MVP');
  });

  test('a packed group shows the trophy alone and drops nicknames', () => {
    const { ops } = layout({ team: [], retired: [], fainted: mons(30, 0) });
    expect(ops.filter((o) => o.kind === 'trophy')).toHaveLength(1);
    expect(texts(ops)).not.toContain('MVP');
    expect(texts(ops)).not.toContain('Biscuit');
  });

  test('no MVP means no trophy', () => {
    expect(layout().ops.some((o) => o.kind === 'trophy')).toBe(false);
  });

  test('only fainted sprites are gray', () => {
    const { ops } = layout();
    expect(sprites(ops, 'fainted')).toHaveLength(7);
    expect(sprites(ops)).toHaveLength(19);
  });

  test('badges you did not earn are silhouettes', () => {
    const effects = layout({ ...wiped, badges: badges(8) }).ops.flatMap((o) => (o.kind === 'image' && o.url?.startsWith('/b/') ? [o.effect] : []));
    expect(effects).toEqual([...Array(4).fill(undefined), ...Array(4).fill('unearned')]);
  });

  test('leaves out groups with nobody in them', () => {
    const labels = texts(layout({ retired: [], fainted: [] }).ops);
    expect(labels).not.toContain('Retired');
    expect(labels).not.toContain('Fainted');
  });

  test.each(['Underwater', 'Ever Grande City', 'Weather Institute', 'Fallarbor Contesthall'])('a packed wall shows all of "%s"', (place) => {
    const { ops } = layout({ team: [], retired: [], fainted: mons(30).map((m) => ({ ...m, caughtOn: place })) });
    const words = texts(ops).join(' ');
    expect(words).not.toContain('…');
    expect(words).toContain(place);
  });

  test('a packed wall shortens routes and prints places bigger', () => {
    const onRoute = (n: number) => mons(n).map((m) => ({ ...m, caughtOn: 'Route 112' }));
    const { ops } = layout({ team: [], retired: onRoute(6), fainted: onRoute(30) });
    const sizes = (label: string) => new Set(ops.flatMap((o) => (o.kind === 'text' && o.text === label ? [o.size] : [])));
    expect(sizes('Rt. 112')).toEqual(new Set([20]));
    expect(sizes('Route 112')).toEqual(new Set([16]));
  });

  test('ends with the last group, with no line under it', () => {
    const { height, ops } = layout();
    expect(texts(ops).join(' ')).not.toMatch(/nuzlify\.com/i);
    const bottom = Math.max(...ops.map((o) => o.y + (o.kind === 'text' ? o.size : o.h)));
    expect(height - bottom).toBeGreaterThanOrEqual(40);
    expect(height - bottom).toBeLessThan(50);
  });

  test('grows with the number of Pokemon', () => {
    expect(layout({ fainted: mons(30) }).height).toBeGreaterThan(layout().height);
  });
});

describe('wrapText', () => {
  const chars = (s: string) => s.length;
  test('keeps short text on one line', () => expect(wrapText('Route 102', 10, chars)).toEqual(['Route 102']));
  test('breaks between words', () => expect(wrapText('Seafloor Cavern', 10, chars)).toEqual(['Seafloor', 'Cavern']));
  test('cuts what does not fit in two lines', () => expect(wrapText('Pokemon Mansion Basement Floor', 9, chars)).toEqual(['Pokemon', 'Mansion…']));
  test('cuts a single word that is too long', () => expect(wrapText('Abcdefghijkl', 6, chars)).toEqual(['Abcde…']));
  test('nothing for no text', () => expect(wrapText('', 6, chars)).toEqual([]));
});
