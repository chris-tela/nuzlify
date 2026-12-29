import { useMutation } from '@tanstack/react-query';
import { useGameFile } from './useGameFile';
import { updateGameFile, type GameFileUpdate } from '../services/gameFileService';
import type { GameFile } from '../types';

export const useUpdateGameFile = () => {
  const { currentGameFile, setCurrentGameFile, gameFiles, setGameFiles } = useGameFile();

  return useMutation<GameFile, Error, { gameFileId: number; update: GameFileUpdate }>({
    mutationFn: ({ gameFileId, update }) => updateGameFile(gameFileId, update),
    onSuccess: (updated) => {
      if (currentGameFile?.id === updated.id) {
        setCurrentGameFile(updated);
      }
      setGameFiles(gameFiles.map((gf) => (gf.id === updated.id ? updated : gf)));
    },
  });
};
