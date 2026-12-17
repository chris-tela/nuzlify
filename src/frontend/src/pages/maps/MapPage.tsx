import { Link, useParams } from 'react-router-dom';
import { usePageMeta } from '../../hooks/usePageMeta';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { BackLink, MapsMessage, TrackYourRun } from '../../features/publicMaps/PageParts';
import { NotFoundPage } from '../NotFoundPage';
import { PublicMapView } from '../../features/publicMaps/PublicMapView';
import { SignUpPromptProvider } from '../../features/publicMaps/SignUpPrompt';
import { VersionSwitch } from '../../features/publicMaps/VersionSwitch';
import { mapRegion, versionArt } from '../../features/publicMaps/gameArt';
import { useMapData, useVersionChoice } from '../../features/publicMaps/useMapData';
import { SITE, breadcrumb, mapDescription, mapPath, mapTitle } from '../../features/publicMaps/mapSeo.mjs';
import type { MapSnapshot } from '../../features/publicMaps/types';
import '../../features/publicMaps/publicMaps.css';

function MapPageBody({ snap }: { snap: MapSnapshot }) {
  const [version, setVersion] = useVersionChoice(snap.mapId, snap.versions);
  usePageMeta({
    title: mapTitle(snap),
    description: mapDescription(snap),
    canonical: SITE + mapPath(snap.mapId),
    jsonLd: breadcrumb(snap),
  });
  const region = mapRegion(snap.mapId);

  return (
    <div className="public-maps">
      <PublicNav />
      <main className="public-maps-main">
        <BackLink to="/maps">All maps</BackLink>
        <header className="public-map-head">
          {snap.versions.length === 1 && (
            <img className="public-map-head-art" src={versionArt(snap.versions[0].name)} alt="" width={64} height={64} />
          )}
          <div>
            <h1>{snap.title} Map</h1>
            <div className="public-badges">
              <span className="public-badge public-badge-gen">{snap.group}</span>
              {region && <span className="public-badge">{region}</span>}
            </div>
          </div>
        </header>
        <p className="public-maps-intro">
          Pick a place on the map or from the list to see its Pokémon,{' '}
          {snap.norates ? 'with levels and how to find them.' : 'with levels and encounter rates.'}
        </p>
        <VersionSwitch versions={snap.versions} value={version} onChange={setVersion} />
        <PublicMapView snap={snap} version={version} />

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

export function MapPage() {
  const { mapId } = useParams();
  const { data, isPending, isError } = useMapData(mapId);
  if (isPending) return <MapsMessage>Loading map…</MapsMessage>;
  if (isError) return <MapsMessage>Couldn’t load this map. Try again in a moment.</MapsMessage>;
  if (!data) return <NotFoundPage />;
  return (
    <SignUpPromptProvider>
      <MapPageBody key={data.mapId} snap={data} />
    </SignUpPromptProvider>
  );
}
