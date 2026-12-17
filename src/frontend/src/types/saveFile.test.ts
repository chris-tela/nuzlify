import { describe, it, expect } from 'vitest';
import { getSaveBadgeMax } from './saveFile';

describe('getSaveBadgeMax', () => {
  it('uses 16 for Gen 2', () => {
    expect(getSaveBadgeMax(2, 'Gold/Silver')).toBe(16);
    expect(getSaveBadgeMax(2, 'Crystal')).toBe(16);
  });

  it('uses 16 for HeartGold/SoulSilver', () => {
    expect(getSaveBadgeMax(4, 'HeartGold/SoulSilver')).toBe(16);
  });

  it('uses 8 for other generations', () => {
    expect(getSaveBadgeMax(1, 'Red/Blue')).toBe(8);
    expect(getSaveBadgeMax(3, 'Emerald')).toBe(8);
    expect(getSaveBadgeMax(4, 'Diamond/Pearl')).toBe(8);
    expect(getSaveBadgeMax(5, 'Black/White')).toBe(8);
  });
});
