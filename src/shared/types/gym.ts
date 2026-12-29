// Types related to gyms & trainer data.

import type { Trainer } from './trainer';

// From GymProgressResponse schema
export interface GymProgressResponse {
  gym_progress: GymProgressEntry[];
  upcoming_gyms: GymSummary[];
}

export interface GymProgressEntry {
  gym_number: string;
  location: string;
  badge_name: string;
}

export type GymSubtype = 'trial' | 'kahuna' | null;

export interface GymSummary {
  gym_number: string;
  gym_path?: string;
  badge_path?: string;
  location: string;
  badge_name: string;
  trainer_name?: string;
  trainer_image?: string;
  badge_type?: string;
  gym_subtype?: GymSubtype;
  difficulty?: string | null;
}

/** A gym's roster as stored on the gym row: bare names or name/level pairs. */
export type GymRosterEntry = string | { name: string; level?: number };

/** A gym row from /api/gyms/version/{version}/gyms. */
export interface VersionGym {
  gym_number: number | string;
  gym_path?: string;
  badge_path?: string;
  location?: string;
  badge_name?: string;
  trainer_name?: string;
  trainer_image?: string;
  badge_type?: string;
  gym_subtype?: GymSubtype;
  difficulty?: string | null;
  pokemon?: GymRosterEntry[];
  trainer_id?: number | null;
  trainer?: Trainer | null;
}
