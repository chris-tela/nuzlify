import type { EncounterRowData, MapSnapshot, MapVersion, SnapshotArea, SnapshotPlace } from './types';

type SnapLike = Pick<MapSnapshot, 'mapId' | 'title' | 'versions' | 'norates' | 'places'>;

export declare const SITE: string;
export declare function mapsPath(): string;
export declare function mapPath(mapId: string): string;
export declare function placePath(mapId: string, slug: string): string;
export declare function indexTitle(): string;
export declare function indexDescription(): string;
export declare function mapTitle(snap: Pick<MapSnapshot, 'title'>): string;
export declare function placeTitle(snap: Pick<MapSnapshot, 'title'>, place: Pick<SnapshotPlace, 'label'>): string;
export declare function versionsText(snap: Pick<MapSnapshot, 'versions'>): string;
export declare function speciesName(name: string): string;
export declare function placeSpecies(place: Pick<SnapshotPlace, 'areas'>): string[];
export declare function placeDescription(snap: SnapLike, place: SnapshotPlace): string;
export declare function mapDescription(snap: SnapLike): string;
export declare function breadcrumb(snap: SnapLike, place?: SnapshotPlace): Record<string, unknown>;
export declare function mergedAreaRows(
  area: SnapshotArea,
  versions: MapVersion[],
): { row: EncounterRowData; versions: string[] }[];
export declare function escapeHtml(s: string): string;
