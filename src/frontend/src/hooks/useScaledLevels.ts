import { useState } from 'react';
import type { Pokemon } from '../types/pokemon';
import { highestLevel, type LevelBasis } from '../utils/scaledLevels';

const STORAGE_KEY = 'nuzlocke-level-basis';

/**
 * Which level scaled trainers follow. The choice is remembered, and shared by the
 * Trainers page and the damage calculator. Without a team it is always the cap.
 */
export function useScaledLevels(team: Pick<Pokemon, 'level'>[]) {
  const [chosen, setChosen] = useState<LevelBasis>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'cap' ? 'cap' : 'team';
    } catch {
      return 'team';
    }
  });
  const teamLevel = highestLevel(team);
  const basis: LevelBasis = teamLevel == null ? 'cap' : chosen;

  const setBasis = (next: LevelBasis) => {
    setChosen(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable (private mode); the choice still applies for now.
    }
  };

  return { basis, setBasis, teamLevel, highest: basis === 'team' ? teamLevel : null };
}
