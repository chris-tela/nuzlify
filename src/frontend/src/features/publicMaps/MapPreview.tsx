import { useEffect, useRef, useState } from 'react';
import { useRouteMapFile } from '../routeMap/useRouteMapFile';
import { NodeShapes, StaticLayer } from '../routeMap/RegionMapSvg';
import { GLYPH_DEFS } from '../routeMap/glyphs';
import type { MapNode } from '../routeMap/types';
import '../routeMap/routeMap.css';

/** True once the element comes within a screen of the viewport (always true without IntersectionObserver). */
function useNearViewport(ref: React.RefObject<HTMLElement | null>) {
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (near || !el) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setNear(true), {
      rootMargin: '100% 0px',
    });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, near]);
  return near;
}

const byLayer = (nodes: MapNode[], type: MapNode['type']) =>
  nodes
    .filter((n) => n.type === type)
    .map((n) => (
      <g key={n.key} className="loc" data-status="unlogged">
        <NodeShapes node={n} townNumber={undefined} />
      </g>
    ));

/**
 * A still picture of the game's first region map for the /maps cards: the same drawing as the map page, without
 * any controls. The map file loads only when the card nears the screen.
 */
export function MapPreview({ mapId }: { mapId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useNearViewport(ref);
  const { data } = useRouteMapFile(near ? mapId : null);
  const region = data?.regions[0];
  const vb = region?.viewBox;

  return (
    <div ref={ref} className="route-map-scope public-map-preview" aria-hidden="true">
      {region && vb && (
        <svg className="route-map-svg" viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} preserveAspectRatio="xMidYMid slice">
          <defs dangerouslySetInnerHTML={{ __html: GLYPH_DEFS }} />
          <StaticLayer shapes={region.static.base} />
          <StaticLayer shapes={region.static.casing} />
          <g>
            {byLayer(region.nodes, 'route')}
            <StaticLayer shapes={region.static.routes} />
          </g>
          <StaticLayer shapes={region.static.joins} />
          <g>
            {byLayer(region.nodes, 'town')}
            <StaticLayer shapes={region.static.towns} />
          </g>
          <g>
            {byLayer(region.nodes, 'spot')}
            <StaticLayer shapes={region.static.spots} />
          </g>
        </svg>
      )}
    </div>
  );
}
