/**
 * A hack that only has a meta.json (no hand edits anywhere in the frontend)
 * gets its name, damage-calc generation, level caps and cover art.
 */
import { describe, expect, it, vi } from 'vitest';

vi.mock('./romhackMeta', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./romhackMeta')>();
  const extra = actual.buildRomhackRegistry({
    '../../../data/rom_hacks/pokemon_local_hack/meta.json': {
      game: 'Pokemon Local Hack', slug: 'local-hack', display_name: 'Local & Hack', species_generation: 6,
      level_caps: [
        { boss: 'Leader Roxanne', trainer_name: 'Roxanne', location: 'Rustboro Gym', battle_order: 2, cap: 15 },
      ],
    },
    '../../../data/rom_hacks/pokemon_no_art/meta.json': { game: 'Pokemon No Art', slug: 'no-art', species_generation: 4 },
  });
  const registry = new Map([...actual.ROMHACKS, ...extra]);
  return {
    ...actual,
    ROMHACKS: registry,
    romhackFor: (name: string | null | undefined) => (name ? registry.get(name.trim().toLowerCase()) : undefined),
  };
});

const { formatGameName } = await import('./formatGameName');
const { getGeneration } = await import('./damageCalc');
const { levelCapFor, RUN_AND_BUN_CAPS } = await import('./levelCaps');
const { gameCoverPath } = await import('./gameCovers');

describe('a hack registered only by meta.json', () => {
  it('shows its display name, or the slug in title case', () => {
    expect(formatGameName('local-hack')).toBe('Local & Hack');
    expect(formatGameName('no-art')).toBe('No Art');
  });

  it('calcs with its mechanics generation, even with a local generation_id', () => {
    expect(getGeneration('local-hack', 9000)).toBe(6);
    expect(getGeneration('local hack')).toBe(6);
    expect(getGeneration('no-art', 9001)).toBe(4);
  });

  it('shows its level caps on the capped fight', () => {
    const roxanne = { game_names: ['local-hack'], battle_order: 2, location: 'Rustboro Gym', is_boss: true };
    expect(levelCapFor(roxanne)?.cap).toBe(15);
    expect(levelCapFor({ ...roxanne, location: 'Route 102' })).toBeNull();
    expect(levelCapFor({ ...roxanne, is_boss: false })).toBeNull();
  });

  it('gets the placeholder when it has no cover art', () => {
    expect(gameCoverPath('no-art')).toBeNull();
    expect(gameCoverPath('local-hack')).toBeNull();
  });
});

describe('the existing hacks look the same as before', () => {
  it('keep their names, generations, caps and cover art', () => {
    expect(formatGameName('heart-and-soul')).toBe('Heart & Soul');
    expect(formatGameName('run-and-bun')).toBe('Run & Bun');
    expect(getGeneration('run and bun')).toBe(8);
    expect(getGeneration('volt white 2 redux')).toBe(8);
    expect(getGeneration('renegade platinum')).toBe(7);
    expect(RUN_AND_BUN_CAPS).toHaveLength(23);
    expect(RUN_AND_BUN_CAPS[3]).toEqual({
      boss: 'Leader Roxanne', trainerName: 'Leader Roxanne', location: 'Rustboro Gym', upTo: 48, cap: 25,
    });
    for (const slug of ['unbound', 'heart-and-soul', 'emerald-kaizo', 'run-and-bun', 'renegade-platinum',
      'blaze-black-2-redux', 'volt-white-2-redux']) {
      expect(gameCoverPath(slug)).toBe(`/images/games/${slug}.webp`);
    }
    expect(gameCoverPath('black-2')).toBe('/images/games/black2.webp');
    expect(gameCoverPath('Emerald')).toBe('/images/games/emerald.webp');
  });
});
