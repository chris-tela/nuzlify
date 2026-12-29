/**
 * Manages current game file selection and game files list
 */
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { platform } from '../platform';
import type { GameFile } from '../types';

interface GameFileContextType {
  currentGameFile: GameFile | null;
  gameFiles: GameFile[];
  setCurrentGameFile: (gameFile: GameFile | null) => void;
  setGameFiles: (gameFiles: GameFile[]) => void;
  selectGameFileById: (gameFileId: number) => void;
  clearGameFile: () => void;
}

const GameFileContext = createContext<GameFileContextType | undefined>(undefined);

export const useGameFile = () => {
  const context = useContext(GameFileContext);
  if (context === undefined) {
    throw new Error('useGameFile must be used within a GameFileProvider');
  }
  return context;
};

/** The open run, or null when there is none or the page is outside the provider. */
export const useOpenRun = (): GameFile | null => useContext(GameFileContext)?.currentGameFile ?? null;

interface GameFileProviderProps {
  children: ReactNode;
}

// Exported so the cache persister can tell which run is open (main.tsx).
export const STORAGE_KEY = 'nuzlocke-current-game-file-id';
const OBJECT_KEY = 'nuzlocke-current-game-file';

function readStoredGameFile(): GameFile | null {
  try {
    const raw = platform().storage.getItem(OBJECT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.id === 'number') return parsed as GameFile;
  } catch { /* corrupt data */ }
  return null;
}

export function clearStoredGameFile(): void {
  platform().storage.removeItem(OBJECT_KEY);
  platform().storage.removeItem(STORAGE_KEY);
}

export const GameFileProvider = ({ children }: GameFileProviderProps) => {
  const [currentGameFile, setCurrentGameFileState] = useState<GameFile | null>(
    () => readStoredGameFile(),
  );
  const [gameFiles, setGameFilesState] = useState<GameFile[]>([]);

  const [pendingGameFileId] = useState<number | null>(() => {
    const stored = platform().storage.getItem(STORAGE_KEY);
    if (!stored) return null;
    const parsed = parseInt(stored, 10);
    return Number.isNaN(parsed) ? null : parsed;
  });
  const restoredRef = useRef(false);

  // The first non-empty list refreshes the stored run with its server copy.
  const setGameFiles = useCallback((files: GameFile[]) => {
    setGameFilesState(files);
    if (!restoredRef.current && pendingGameFileId !== null && files.length > 0) {
      const found = files.find((gf) => gf.id === pendingGameFileId);
      if (found) {
        setCurrentGameFileState(found);
        platform().storage.setItem(OBJECT_KEY, JSON.stringify(found));
      }
      restoredRef.current = true;
    }
  }, [pendingGameFileId]);

  const setCurrentGameFile = (gameFile: GameFile | null) => {
    setCurrentGameFileState(gameFile);
    if (gameFile) {
      platform().storage.setItem(STORAGE_KEY, String(gameFile.id));
      platform().storage.setItem(OBJECT_KEY, JSON.stringify(gameFile));
    } else {
      clearStoredGameFile();
    }
  };

  const selectGameFileById = (gameFileId: number) => {
    const gameFile = gameFiles.find((gf) => gf.id === gameFileId);
    if (gameFile) {
      setCurrentGameFile(gameFile);
    } else {
      console.warn(`Game file with ID ${gameFileId} not found`);
    }
  };

  const clearGameFile = () => {
    setCurrentGameFile(null);
  };

  const value: GameFileContextType = {
    currentGameFile,
    gameFiles,
    setCurrentGameFile,
    setGameFiles,
    selectGameFileById,
    clearGameFile,
  };

  return <GameFileContext.Provider value={value}>{children}</GameFileContext.Provider>;
};
