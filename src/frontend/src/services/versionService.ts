/**
 * Game versions (public endpoints).
 */
import { apiHelpers } from './api';

export interface Version {
  version_id: number;
  version_name: string;
  generation_id: number;
  locations_ordered?: string[] | null;
  region?: string | null;
  /** False for rom hacks and anything the save parser can't read. */
  supports_save_import?: boolean;
  /**
   * No longer offered for new game files because its encounter data can't be
   * trusted. Existing game files keep working, and features whose data is
   * still sound (the damage calculator's trainers) keep offering it -- only
   * the new-game picker filters on this.
   */
  retired?: boolean;
  /** Mechanics generation for types/BST (7 for Renegade Platinum). */
  species_generation?: number;
}

/** Types/BST/calc generation. Rom-hack catalog ids (10+) are not mechanics gens. */
export function mechanicsGeneration(
  version?: Pick<Version, 'generation_id' | 'species_generation'> | null,
): number | null {
  if (!version) return null;
  return version.species_generation ?? version.generation_id ?? null;
}

export const getVersions = async (): Promise<Version[]> => {
  return await apiHelpers.get<Version[]>('/api/versions');
};

export const getVersion = async (versionName: string): Promise<Version> => {
  return await apiHelpers.get<Version>(`/api/versions/${versionName}`);
};
