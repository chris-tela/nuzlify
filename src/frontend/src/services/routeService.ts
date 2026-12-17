import { apiHelpers } from './api';
import type { PokemonCreate } from './pokemonService';
import type { Pokemon } from '../types';

export interface RouteListResponse {
  data: string[];
}

export interface RouteDetailResponse {
  route: string;
  data: unknown[]; // Encounter data array
  route_id: number | null; // Database route primary key (null for 404 fallbacks)
}

export interface RouteProgressApiResponse {
  routes_discovered: string[];
}

export interface UpcomingRoutesResponse {
  upcoming_routes: string[];
}

export interface DerivedRoutesResponse {
  derived_routes: string[];
}

export interface ParentRouteResponse {
  parent_route: string | null;
  is_derived: boolean;
}

export interface AddRouteResponse {
  message: string;
  route_progress: string[];
}

export const getRoutes = async (gameFileId: number): Promise<string[]> => {
  const response = await apiHelpers.get<RouteListResponse>(
    `/api/routes/game-files/${gameFileId}/routes`
  );
  return response.data;
};

/**
 * Get encounter data for a route by ID or name
 * Requires version_id to ensure version-specific encounters
 */
export const getRouteEncounters = async (
  versionId: number,
  route: string | number
): Promise<RouteDetailResponse> => {
  return await apiHelpers.get<RouteDetailResponse>(`/api/routes/${versionId}/${route}`);
};

/**
 * Get which Pokemon can be found on each route of a version, keyed by the
 * route names in the version's ordered route list (sub-areas fold into their
 * parent). Powers the Routes page "filter by Pokemon" input.
 */
export const getPokemonRouteIndex = async (
  versionId: number
): Promise<Record<string, string[]>> => {
  const response = await apiHelpers.get<{ index: Record<string, string[]> }>(
    `/api/routes/versions/${versionId}/pokemon-index`
  );
  return response.index;
};

export const getRouteProgress = async (gameFileId: number): Promise<string[]> => {
  const response = await apiHelpers.get<RouteProgressApiResponse>(
    `/api/routes/game-files/${gameFileId}/route-progress`
  );
  return response.routes_discovered;
};

export const getUpcomingRoutes = async (gameFileId: number): Promise<string[]> => {
  const response = await apiHelpers.get<UpcomingRoutesResponse>(
    `/api/routes/game-files/${gameFileId}/upcoming_routes`
  );
  return response.upcoming_routes;
};

/**
 * Mark a route as progressed/completed
 */
export const addRouteProgress = async (
  gameFileId: number,
  route: string,
  includeParent: boolean = false
): Promise<AddRouteResponse> => {
  const url = `/api/routes/game-files/${gameFileId}/route-progressed/${route}${includeParent ? '?include_parent=true' : ''}`;
  return await apiHelpers.post<AddRouteResponse>(url);
};

export const addPokemonFromRoute = async (
  gameFileId: number,
  routeName: string,
  pokemon: PokemonCreate,
  allowOffRoute: boolean = false,
  idempotencyKey?: string,
): Promise<Pokemon> => {
  const url = `/api/routes/game-files/${gameFileId}/route-pokemon/${routeName}${allowOffRoute ? '?allow_off_route=true' : ''}`;
  return await apiHelpers.post<Pokemon>(url, pokemon, idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined);
};

/**
 * Get routes that are derived from a given route name
 */
export const getDerivedRoutes = async (
  gameFileId: number,
  routeName: string
): Promise<string[]> => {
  const response = await apiHelpers.get<DerivedRoutesResponse>(
    `/api/routes/game-files/${gameFileId}/derived-routes/${routeName}`
  );
  return response.derived_routes;
};

/**
 * Get the parent route for a derived route
 */
export const getParentRoute = async (
  gameFileId: number,
  routeName: string
): Promise<ParentRouteResponse> => {
  return await apiHelpers.get<ParentRouteResponse>(
    `/api/routes/game-files/${gameFileId}/parent-route/${routeName}`
  );
};

