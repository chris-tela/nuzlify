/**
 * Save file import service.
 * Handles uploading .sav files and creating/updating game files from them.
 */
import { api } from './api';
import type { ParsedSavePreview, GameFile, MergePreview, SaveImportChoices } from '../types';

/** How React Native describes a file on the device. */
interface DeviceFile {
  uri: string;
  name: string;
  type: string;
}

/**
 * Upload and parse a .sav file, returning a preview of the contents.
 * Pass the game file id when updating, so route suggestions skip routes
 * that file already has.
 */
export const parseSaveFile = async (file: Blob | DeviceFile, gameFileId?: number): Promise<ParsedSavePreview> => {
  const formData = new FormData();
  formData.append('file', file as Blob);

  const response = await api.post<ParsedSavePreview>(
    '/api/game-files/parse-save',
    formData,
    gameFileId != null ? { params: { game_file_id: gameFileId } } : undefined
  );
  return response.data;
};

/**
 * Create a new game file from a parsed save preview.
 */
export const createGameFileFromSave = async (
  preview: ParsedSavePreview,
  gameName: string,
  choices: SaveImportChoices = {}
): Promise<GameFile> => {
  const response = await api.post<GameFile>('/api/game-files/create-from-save', {
    parsed_preview: preview,
    game_name: gameName,
    ...choices,
  });
  return response.data;
};

/**
 * Show what updating a game file from this save would change. Writes nothing.
 */
export const planUpdateFromSave = async (
  gameFileId: number,
  preview: ParsedSavePreview,
  choices: SaveImportChoices = {}
): Promise<MergePreview> => {
  const response = await api.post<MergePreview>(
    `/api/game-files/${gameFileId}/plan-update-from-save`,
    { parsed_preview: preview, ...choices }
  );
  return response.data;
};

export interface UpdateFromSaveResult extends GameFile {
  possibly_gone?: number[];
  moved_out_of_death_box?: number[];
}

/**
 * Update an existing game file's Pokémon from a parsed save preview.
 * Matches each Pokémon by its save identity and never deletes.
 */
export const updateGameFileFromSave = async (
  gameFileId: number,
  preview: ParsedSavePreview,
  choices: SaveImportChoices = {}
): Promise<UpdateFromSaveResult> => {
  const response = await api.put<UpdateFromSaveResult>(
    `/api/game-files/${gameFileId}/update-from-save`,
    { parsed_preview: preview, ...choices }
  );
  return response.data;
};
