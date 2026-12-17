// Shape of src/frontend/public/route-maps/<mapId>.json, written by scripts/route_map/build.js.

export type Point = [number, number];

/** A static SVG element recorded by the generator: tag, attributes, optional text and children. */
export interface Shape {
  t: string;
  a: Record<string, string | number>;
  x?: string;
  c?: Shape[];
}

type SpotKind = 'cave' | 'lake' | 'forest' | 'landmark' | 'island' | 'area' | 'victory';

interface NodeBase {
  /** Layout name; unique within a region. */
  key: string;
  /** Display name. */
  label: string;
  stub?: Point[][];
  stubWater?: boolean;
  passage?: Point[][];
  /** Second drawing of another node (e.g. a route split in two on the Town Map). */
  twinOf?: string;
  /** Drawn but not on this game's location list. */
  offList?: boolean;
}

export interface RouteNode extends NodeBase {
  type: 'route';
  lines: Point[][];
  water?: boolean;
}

export interface TownNode extends NodeBase {
  type: 'town';
  x: number;
  y: number;
  w: number;
  h: number;
  gym?: boolean;
}

export interface SpotNode extends NodeBase {
  type: 'spot';
  x: number;
  y: number;
  spotKind: SpotKind;
}

export type MapNode = RouteNode | TownNode | SpotNode;

/** Normalised name -> the node(s) it lights. `sub` = it's a sub-area (gym, floor, ...) of those nodes. */
export interface MatchEntry {
  nodes: string[];
  sub: boolean;
}

export interface StaticLayers {
  base: Shape[];
  casing: Shape[];
  routes: Shape[];
  joins: Shape[];
  towns: Shape[];
  spots: Shape[];
}

export interface MapRegion {
  id: string;
  label: string;
  viewBox: { x: number; y: number; w: number; h: number };
  static: StaticLayers;
  nodes: MapNode[];
  match: Record<string, MatchEntry>;
  unplaced: string[];
}

export interface RouteMapFile {
  mapId: string;
  name: string;
  /** The game's encounter data has no rates (Unbound). */
  norates: boolean;
  regions: MapRegion[];
}

/** A node's live route names from the game file's locations_ordered. */
export interface PlaceSlugs {
  slugs: string[];
  subSlugs: string[];
  /** Index of the node's first appearance in locations_ordered (story order). */
  first: number;
}
