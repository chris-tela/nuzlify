import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { usePageMeta } from '../../hooks/usePageMeta';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { NotFoundPage } from '../NotFoundPage';
import { useRouteMapFile } from '../../features/routeMap/useRouteMapFile';
import { buildPlaceSlugs, type PlaceStatus } from '../../features/routeMap/status';
import { RegionMapSvg } from '../../features/routeMap/RegionMapSvg';
import type { MapRegion } from '../../features/routeMap/types';
import { EncounterTable } from '../../features/publicMaps/EncounterTable';
import { VersionSwitch } from '../../features/publicMaps/VersionSwitch';
import { BackLink, MapsMessage, TrackYourRun } from '../../features/publicMaps/PageParts';
import { SignUpPromptProvider, useSignUpPrompt } from '../../features/publicMaps/SignUpPrompt';
import { exclusiveSpecies, rowsForVersion } from '../../features/publicMaps/encounters';
import { useMapData, useVersionChoice } from '../../features/publicMaps/useMapData';
import {
  SITE,
  breadcrumb,
  mapPath,
  placeDescription,
  placePath,
  placeTitle,
  versionsText,
} from '../../features/publicMaps/mapSeo.mjs';
import type { MapSnapshot, SnapshotPlace } from '../../features/publicMaps/types';
import '../../features/routeMap/routeMap.css';
import '../../features/publicMaps/publicMaps.css';

const unlogged = (): PlaceStatus => 'unlogged';
/** The small map leaves out the story numbers on towns (the full map has them). */
const noTownNumber = (): number | undefined => undefined;

/** The region drawing that holds a place, with its node key and every node's place names. */
function locatePlace(regions: MapRegion[], snap: MapSnapshot, name: string) {
  for (const region of regions) {
    const slugs = buildPlaceSlugs(region, snap.places.map((p) => p.name));
    const key = [...slugs].find(([, p]) => [...p.slugs, ...p.subSlugs].includes(name))?.[0];
    if (key) return { region, slugs, key };
  }
  return null;
}

/** The region map with this place picked; picking another place that has a page goes there. */
function PlaceMiniMap({ snap, place }: { snap: MapSnapshot; place: SnapshotPlace }) {
  const { data: file } = useRouteMapFile(snap.mapId);
  const navigate = useNavigate();
  const found = locatePlace(file?.regions ?? [], snap, place.name);
  const onSelect = (key: string) => {
    const names = found?.slugs.get(key);
    const target =
      names && [...names.slugs, ...names.subSlugs].map((n) => snap.places.find((p) => p.name === n)).find((p) => p?.hasWild);
    if (target && target.slug !== place.slug) navigate(placePath(snap.mapId, target.slug));
  };
  if (!found) return null;
  return (
    <section aria-labelledby="on-the-map">
      <h2 id="on-the-map" className="public-maps-h2">
        On the map
      </h2>
      <div className="route-map-scope public-place-minimap">
        <RegionMapSvg
          region={found.region}
          statusOf={unlogged}
          townNumberOf={noTownNumber}
          selectedKey={found.key}
          hoverKey={null}
          focusStatus={null}
          catches={null}
          onSelect={onSelect}
          panToKey={found.key}
          scrollsPage
        />
      </div>
    </section>
  );
}

function PlacePageBody({ snap, place }: { snap: MapSnapshot; place: SnapshotPlace }) {
  const [version, setVersion] = useVersionChoice(snap.mapId, snap.versions);
  usePageMeta({
    title: placeTitle(snap, place),
    description: placeDescription(snap, place),
    canonical: SITE + placePath(snap.mapId, place.slug),
    jsonLd: breadcrumb(snap, place),
  });

  const versionNames = useMemo(() => snap.versions.map((v) => v.name), [snap]);
  const versionLabel = snap.versions.find((v) => v.name === version)?.label ?? version;
  const askFor = useSignUpPrompt();
  const ask = (pokemon?: string) => askFor({ version, versionLabel, pokemon });

  const areas = useMemo(
    () =>
      place.areas.map((area) => {
        const rows = rowsForVersion(area, version);
        const only = exclusiveSpecies(area, versionNames).get(version) ?? new Set<string>();
        return { area, rows, only };
      }),
    [place, version, versionNames],
  );

  // previous / next place with a page, in story order
  const pages = useMemo(() => snap.places.filter((p) => p.hasWild).sort((a, b) => a.order - b.order), [snap]);
  const at = pages.findIndex((p) => p.slug === place.slug);
  const prev = at > 0 ? pages[at - 1] : null;
  const next = at >= 0 && at < pages.length - 1 ? pages[at + 1] : null;

  return (
    <div className="public-maps">
      <PublicNav />
      <main className="public-maps-main public-maps-narrow">
        <BackLink to={mapPath(snap.mapId)}>Back to the {snap.title} map</BackLink>
        <h1>{place.label}</h1>
        <p className="public-maps-intro">
          Pokémon on {place.label} in {versionsText(snap)}, {snap.norates ? 'with levels and methods.' : 'with levels and rates.'}
        </p>
        <VersionSwitch versions={snap.versions} value={version} onChange={setVersion} />

        {areas.map(({ area, rows, only }) => (
          <div key={area.name} className="public-enc-area">
            {rows.length > 0 ? (
              <>
                <EncounterTable
                  caption={place.areas.length > 1 ? area.label : place.label}
                  rows={rows}
                  norates={snap.norates}
                  tagOf={(p) => (only.has(p.toLowerCase()) ? `${versionLabel} only` : undefined)}
                  onLog={ask}
                />
                <button type="button" className="btn btn-primary place-btn public-enc-logall" onClick={() => ask()}>
                  Log Pokémon
                </button>
              </>
            ) : (
              <>
                <h2 className="public-maps-h2">{area.label}</h2>
                <p className="public-maps-intro">No Pokémon recorded here in {versionLabel}.</p>
              </>
            )}
          </div>
        ))}

        <PlaceMiniMap snap={snap} place={place} />

        <nav aria-label="Story order" className="public-story">
          {prev && (
            <Link to={placePath(snap.mapId, prev.slug)} rel="prev">
              Previous: {prev.label}
            </Link>
          )}
          {next && (
            <Link to={placePath(snap.mapId, next.slug)} rel="next">
              Next: {next.label}
            </Link>
          )}
          <Link to={mapPath(snap.mapId)}>Back to the {snap.title} map</Link>
        </nav>

        {snap.guide && (
          <p className="public-maps-intro" style={{ marginTop: 24 }}>
            <Link className="public-maps-link" to={snap.guide}>
              Read the {snap.title} Nuzlocke guide
            </Link>
          </p>
        )}
        <TrackYourRun title={snap.title} />
      </main>
      <AppFooter />
    </div>
  );
}

export function PlacePage() {
  const { mapId, placeSlug } = useParams();
  const { data, isPending, isError } = useMapData(mapId);
  if (isPending) return <MapsMessage>Loading…</MapsMessage>;
  if (isError) return <MapsMessage>Couldn’t load this page. Try again in a moment.</MapsMessage>;
  const place = data?.places.find((p) => p.slug === placeSlug);
  if (!data || !place || !place.hasWild) return <NotFoundPage />;
  return (
    <SignUpPromptProvider>
      <PlacePageBody key={`${data.mapId}/${place.slug}`} snap={data} place={place} />
    </SignUpPromptProvider>
  );
}
