// Mirrors GameFileResponse schema in backend api/schemas.py
import type { GymProgressEntry } from './gym';

export interface GameFile {
  id: number;
  user_id: number;
  trainer_name: string;
  game_name: string;
  starter_pokemon?: string | null;
  starter_selected?: string | null;
  romhack_variant?: string | null;
  notes?: string | null;
  gym_progress?: GymProgressEntry[] | null;
  route_progress?: string[] | null;
  created_at?: string | null;
  last_accessed?: string | null;
}
