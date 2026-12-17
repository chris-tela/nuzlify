import { Link } from 'react-router-dom';
import { usePageMeta } from '../../hooks/usePageMeta';
import { PublicNav } from '../../components/PublicNav';
import { AppFooter } from '../../components/AppFooter';
import { MapsMessage, TrackYourRun } from '../../features/publicMaps/PageParts';
import { MapPreview } from '../../features/publicMaps/MapPreview';
import { mapRegion, versionArt } from '../../features/publicMaps/gameArt';
import { useMapIndex } from '../../features/publicMaps/useMapData';
import { SITE, indexDescription, indexTitle, mapPath, mapsPath } from '../../features/publicMaps/mapSeo.mjs';
import type { MapIndexEntry } from '../../features/publicMaps/types';
import '../../features/publicMaps/publicMaps.css';

/** One game: its map as the picture, the box art over it, then the name and badges. */
function MapCard({ map }: { map: MapIndexEntry }) {
  const region = mapRegion(map.mapId);
  return (
    <li>
      <Link className="public-map-card" to={mapPath(map.mapId)}>
        <div className="public-map-card-art">
          <MapPreview mapId={map.mapId} />
          <div className="public-map-card-covers">
            {map.versions.map((v) => (
              <img key={v.name} src={versionArt(v.name)} alt="" loading="lazy" />
            ))}
          </div>
        </div>
        <div className="public-map-card-body">
          <h2>{map.title}</h2>
          <div className="public-badges">
            <span className="public-badge public-badge-gen">{map.group}</span>
            {region && <span className="public-badge">{region}</span>}
          </div>
        </div>
      </Link>
    </li>
  );
}

export function MapsIndexPage() {
  usePageMeta({ title: indexTitle(), description: indexDescription(), canonical: SITE + mapsPath() });
  const { data, isPending, isError } = useMapIndex();
  if (isPending) return <MapsMessage>Loading maps…</MapsMessage>;
  if (isError || !data) return <MapsMessage>Couldn’t load the maps. Try again in a moment.</MapsMessage>;

  return (
    <div className="public-maps">
      <PublicNav />
      <main className="public-maps-main public-maps-index-main">
        <header className="public-maps-hero">
          <h1>Pokémon Region Maps</h1>
          <p className="public-maps-intro">
            Each game’s region map with the Pokémon on every route, town and cave, with their levels and how to find them.
          </p>
        </header>
        <ul className="public-map-grid">
          {data.maps.map((m) => (
            <MapCard key={m.mapId} map={m} />
          ))}
        </ul>
        <TrackYourRun />
      </main>
      <AppFooter />
    </div>
  );
}
