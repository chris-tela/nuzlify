/**
 * Which files the save upload accepts. The backend recognises a save by its
 * size, not its name, so any raw cartridge save works: emulators just name
 * them differently. Save states are emulator snapshots, not game saves.
 */
export const SAVE_FILE_ACCEPT = '.sav,.dsv,.srm,.sa1,.sa2,.dat,.bin,main';

const SAVE_STATE = /\.(ss\d|st\d|state\d*|sgm|ml\d|dst|ds\d|savestate)$/i;

/** A message when the file is a save state, otherwise null. */
export const saveStateMessage = (fileName: string): string | null =>
  SAVE_STATE.test(fileName)
    ? 'This is a save state. Save in the game itself, then upload that save file (.sav, .srm, .dsv).'
    : null;
