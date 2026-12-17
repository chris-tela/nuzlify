import { expect, test } from 'vitest';
import { getTypeAccent } from './typeUtils';

// The gyms table stores badge_type in two shapes: a descriptive phrase
// ("Poison type Pokémon", the majority of rows) and the bare name ("Water",
// used by rom-hack rows). Both must resolve, or the border silently keeps
// its default colour.
test('resolves the descriptive badge_type phrase used by most gyms', () => {
  expect(getTypeAccent('Poison type Pokémon')).toBe('var(--color-type-poison)');
  expect(getTypeAccent('Ghost type Pokémon')).toBe('var(--color-type-ghost)');
  expect(getTypeAccent('Rock type Pokémon')).toBe('var(--color-type-rock)');
});

test('resolves the plain-name badge_type used by rom-hack rows', () => {
  expect(getTypeAccent('Water')).toBe('var(--color-type-water)');
  expect(getTypeAccent('Dark')).toBe('var(--color-type-dark)');
});

test('handles the non-accented spelling and stray whitespace', () => {
  expect(getTypeAccent('Fire type Pokemon')).toBe('var(--color-type-fire)');
  expect(getTypeAccent('  ELECTRIC  ')).toBe('var(--color-type-electric)');
});

test('returns null for missing or unknown types so the border can fall back', () => {
  // An undefined CSS var voids the whole declaration and drops the border,
  // so unknown types must never reach var(--color-type-…).
  expect(getTypeAccent(undefined)).toBeNull();
  expect(getTypeAccent(null)).toBeNull();
  expect(getTypeAccent('')).toBeNull(); // 5 gym rows have an empty badge_type
  expect(getTypeAccent('   ')).toBeNull();
  expect(getTypeAccent('stellar')).toBeNull();
  expect(getTypeAccent('???')).toBeNull();
});
