import { describe, expect, it } from 'vitest';
import { speciesScope } from './speciesScope';

const run = (game_name: string, romhack_variant: string | null = null) => ({ game_name, romhack_variant });

describe('speciesScope', () => {
  it('shares one copy between official games', () => {
    expect(speciesScope(null)).toEqual({ query: '', key: [] });
    expect(speciesScope(run('platinum'))).toEqual({ query: '', key: [] });
  });

  it('asks for a ROM hack by name', () => {
    expect(speciesScope(run('odyssey'))).toEqual({ query: 'game=odyssey', key: ['game', 'odyssey', null] });
  });

  it('keeps the variants of a hack apart', () => {
    const classic = speciesScope(run('renegade-platinum', 'classic'));
    expect(classic.query).toBe('game=renegade-platinum&variant=classic');
    expect(classic.key).not.toEqual(speciesScope(run('renegade-platinum', 'complete')).key);
  });
});
