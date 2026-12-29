import { describe, expect, test } from 'vitest';
import { buildRunSummary, formatCaughtOn, type RunSummaryInput } from './runSummary';
import type { Pokemon } from '@nuzlify/shared/types';

const mon = (id: number, status: string, extra: Partial<Pokemon> = {}) =>
  ({ id, name: 'zubat', nickname: `N${id}`, status, types: ['poison', 'flying'], level: 5, caught_on: null, ...extra }) as Pokemon;

const gym = (n: number, extra = {}) => ({ gym_number: n, badge_name: `Badge ${n}`, badge_path: `data/badges/emerald_${n}.webp`, ...extra });
const cleared = (...ns: number[]) => ns.map((n) => ({ gym_number: String(n), location: '', badge_name: '' }));

const build = (over: Partial<RunSummaryInput> = {}) =>
  buildRunSummary({ gameName: 'emerald', pokemon: [], outcome: 'won', mvpId: null, gymProgress: [], versionGyms: [], ...over });

const ids = (list: { id: number }[]) => list.map((m) => m.id);

describe('buildRunSummary', () => {
  test('sorts Pokemon into team, retired and fainted by status', () => {
    const s = build({ pokemon: [mon(1, 'Party'), mon(2, 'Stored'), mon(3, 'Fainted'), mon(4, 'Unknown')] });
    expect(ids(s.team)).toEqual([1]);
    expect(ids(s.retired)).toEqual([2, 4]);
    expect(ids(s.fainted)).toEqual([3]);
  });

  test('puts a fainted MVP first in its group', () => {
    const s = build({ pokemon: [mon(1, 'Fainted'), mon(2, 'Fainted'), mon(3, 'Fainted')], mvpId: 3 });
    expect(ids(s.fainted)).toEqual([3, 1, 2]);
    expect(s.fainted.map((m) => m.isMvp)).toEqual([true, false, false]);
  });

  test('keeps the team in party order when a champion is the MVP', () => {
    const s = build({ pokemon: [mon(1, 'Party'), mon(2, 'Party')], mvpId: 2 });
    expect(ids(s.team)).toEqual([1, 2]);
    expect(s.team[1].isMvp).toBe(true);
  });

  test('marks nobody when the MVP is skipped', () => {
    expect(build({ pokemon: [mon(1, 'Party')] }).team[0].isMvp).toBe(false);
  });

  test('uses the species name when there is no nickname', () => {
    const s = build({ pokemon: [mon(1, 'Party', { nickname: ' ', name: 'mr-mime' })] });
    expect(s.team[0].name).toBe('Mr Mime');
  });

  test('a win reads as champions and shows no badges', () => {
    const s = build({ versionGyms: [gym(1)], gymProgress: cleared(1) });
    expect(s).toMatchObject({ title: 'HALL OF FAME', subtitle: 'Pokémon League champion!', teamLabel: 'Champions', badges: [] });
  });

  test('a wiped run counts its badges and lists the missing ones too', () => {
    const s = build({ outcome: 'wiped', versionGyms: [gym(2), gym(1), gym(3), gym(3, { difficulty: 'hard' })], gymProgress: cleared(1, 2) });
    expect(s).toMatchObject({ title: 'GAME OVER', subtitle: 'Wiped after 2 badges', teamLabel: 'Final team' });
    expect(s.badges.map((b) => [b.url, b.earned])).toEqual([
      ['/data-badges/emerald_1.webp', true],
      ['/data-badges/emerald_2.webp', true],
      ['/data-badges/emerald_3.webp', false],
    ]);
  });

  test.each([
    [[], 'Wiped before the first badge'],
    [[1], 'Wiped after 1 badge'],
  ])('words the badge count %j', (won, subtitle) => {
    expect(build({ outcome: 'wiped', versionGyms: [gym(1), gym(2)], gymProgress: cleared(...won) }).subtitle).toBe(subtitle);
  });

  test('counts trials in games that have them', () => {
    const s = build({ outcome: 'wiped', versionGyms: [gym(1, { gym_subtype: 'trial' }), gym(2, { gym_subtype: 'kahuna' })], gymProgress: cleared(1, 2) });
    expect(s.subtitle).toBe('Wiped after 2 trials');
  });

  test('falls back to the type icon when a game has no badge art', () => {
    const s = build({ outcome: 'wiped', versionGyms: [gym(1, { badge_path: undefined, badge_type: 'Rock' })] });
    expect(s.badges[0].url).toBe('/images/types/rock.svg');
  });

  test('names the game', () => {
    expect(build().gameTitle).toBe('Pokémon Emerald');
  });
});

describe('formatCaughtOn', () => {
  test.each([
    ['hoenn-route-102', 'Route 102'],
    ['petalburg-woods', 'Petalburg Woods'],
    ['route 1', 'Route 1'],
    ['starter', 'Starter'],
    ['kanto-victory-road-2-1f', 'Victory Road 2 1F'],
    [null, ''],
    ['  ', ''],
  ])('%j reads %j', (raw, label) => expect(formatCaughtOn(raw)).toBe(label));
});
