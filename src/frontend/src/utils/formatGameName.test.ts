import { describe, it, expect } from 'vitest';
import { formatGameName } from './formatGameName';

// Every version_name the API serves today. Hyphens are a slug detail and must
// never reach the user, so the whole set is asserted rather than a sample.
const API_SLUGS = [
  'red',
  'blue',
  'yellow',
  'gold',
  'silver',
  'crystal',
  'ruby',
  'sapphire',
  'emerald',
  'firered',
  'leafgreen',
  'diamond',
  'pearl',
  'platinum',
  'heartgold',
  'soulsilver',
  'black',
  'white',
  'black-2',
  'white-2',
  'x',
  'y',
  'omega-ruby',
  'alpha-sapphire',
  'sun',
  'moon',
  'ultra-sun',
  'ultra-moon',
  'unbound',
  'brilliant-diamond',
  'shining-pearl',
  'heart-and-soul',
  'emerald-kaizo',
  'run-and-bun',
  'renegade-platinum',
  'blaze-black-2-redux',
  'volt-white-2-redux',
  'odyssey',
  'sacred-gold',
  'storm-silver',
];

describe('formatGameName', () => {
  it('never leaves a hyphen in a displayed game name', () => {
    for (const slug of API_SLUGS) {
      expect(formatGameName(slug)).not.toContain('-');
    }
  });

  it('spaces and capitalizes multi-word slugs', () => {
    expect(formatGameName('ultra-moon')).toBe('Ultra Moon');
    expect(formatGameName('heart-and-soul')).toBe('Heart & Soul');
    expect(formatGameName('emerald-kaizo')).toBe('Emerald Kaizo');
    expect(formatGameName('run-and-bun')).toBe('Run & Bun');
    expect(formatGameName('renegade-platinum')).toBe('Renegade Platinum');
    expect(formatGameName('blaze-black-2-redux')).toBe('Blaze Black 2 Redux');
    expect(formatGameName('volt-white-2-redux')).toBe('Volt White 2 Redux');
    expect(formatGameName('black-2')).toBe('Black 2');
    expect(formatGameName('omega-ruby')).toBe('Omega Ruby');
  });

  it('capitalizes single-word slugs', () => {
    expect(formatGameName('emerald')).toBe('Emerald');
    expect(formatGameName('firered')).toBe('Firered');
  });

  it('normalizes casing that is already present', () => {
    expect(formatGameName('ULTRA-MOON')).toBe('Ultra Moon');
  });
});
