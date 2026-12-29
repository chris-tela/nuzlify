import { render, screen, cleanup } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { GameFileProvider, useGameFile, clearStoredGameFile } from './GameFileContext';
import type { GameFile } from '../types';

const OBJECT_KEY = 'nuzlocke-current-game-file';
const ID_KEY = 'nuzlocke-current-game-file-id';

const runFile = {
  id: 42,
  trainer_name: 'May',
  game_name: 'Emerald',
} as unknown as GameFile;

function ShowSelection() {
  const { currentGameFile } = useGameFile();
  return <div data-testid="sel">{currentGameFile ? `${currentGameFile.id}:${currentGameFile.trainer_name}` : 'none'}</div>;
}

describe('GameFileContext offline-durable selection', () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it('hydrates the full selection synchronously from localStorage (offline cold start)', () => {
    localStorage.setItem(OBJECT_KEY, JSON.stringify(runFile));
    render(
      <GameFileProvider>
        <ShowSelection />
      </GameFileProvider>
    );
    // No gameFiles list was ever loaded — selection must still be available.
    expect(screen.getByTestId('sel').textContent).toBe('42:May');
  });

  it('ignores a corrupt stored object instead of crashing', () => {
    localStorage.setItem(OBJECT_KEY, '{not json');
    render(
      <GameFileProvider>
        <ShowSelection />
      </GameFileProvider>
    );
    expect(screen.getByTestId('sel').textContent).toBe('none');
  });

  it('clearStoredGameFile removes both keys', () => {
    localStorage.setItem(OBJECT_KEY, JSON.stringify(runFile));
    localStorage.setItem(ID_KEY, '42');
    clearStoredGameFile();
    expect(localStorage.getItem(OBJECT_KEY)).toBeNull();
    expect(localStorage.getItem(ID_KEY)).toBeNull();
  });
});
