import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactElement } from 'react';
import type { MapNode, MapRegion, Point, Shape } from './types';
import type { PlaceStatus } from './status';
import { GymBadgeShape } from './GymBadge';
import { GLYPH_DEFS } from './glyphs';
import { baseViewBox, centreOn, clampView, nodeAnchor, zoomAt, type View, type ViewBox } from './panZoom';
import './routeMap.css';

interface RegionMapSvgProps {
  region: MapRegion;
  statusOf: (node: MapNode) => PlaceStatus;
  /** Story-order number shown inside a town; undefined hides it. */
  townNumberOf: (node: MapNode) => number | undefined;
  selectedKey: string | null;
  hoverKey: string | null;
  /** Status filter: places with another status are dimmed. */
  focusStatus: PlaceStatus | null;
  /** "Show catches" tokens; null hides them. */
  catches: { nodeKey: string; spriteSrc: string }[] | null;
  onSelect: (key: string) => void;
  /** Pan/zoom to this node (e.g. when it is picked from the list). */
  panToKey?: string | null;
  /** The next stop in story order: gets a NEXT pin. */
  nextKey?: string | null;
  /**
   * A small map inside a page (public place pages): plain scroll and one-finger drags always scroll the page, even
   * when zoomed in, so the map never traps a visitor scrolling past it. Ctrl/cmd + wheel, mouse drags and pinch
   * still work.
   */
  scrollsPage?: boolean;
}

const pts = (line: Point[]) => line.map((p) => p.join(',')).join(' ');
const esc = (s: string | number) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Serialise the generator's recorded static shapes; glyph references point at this component's symbols. */
function shapesToSvg(shapes: Shape[]): string {
  return shapes
    .map((s) => {
      const attrs = Object.entries(s.a)
        .map(([k, v]) => ` ${k}="${esc(k === 'href' ? String(v).replace(/^#g-/, '#rm-g-') : v)}"`)
        .join('');
      const inner = (s.x !== undefined ? esc(s.x) : '') + (s.c ? shapesToSvg(s.c) : '');
      return `<${s.t}${attrs}>${inner}</${s.t}>`;
    })
    .join('');
}

export const StaticLayer = ({ shapes, className }: { shapes: Shape[]; className?: string }) => {
  const html = useMemo(() => shapesToSvg(shapes), [shapes]);
  return <g className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} />;
};

const media = (q: string) => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches;
const maxZoom = () => (media('(max-width: 600px)') ? 6 : 4);

interface NodeShapesProps {
  node: MapNode;
  townNumber: number | undefined;
}

/** The status-coloured drawing of one place, ported from the mock with the thinned selection halo. */
export function NodeShapes({ node: n, townNumber }: NodeShapesProps) {
  if (n.type === 'route') {
    return (
      <>
        {n.lines.map((ln, i) => (
          <polyline key={`h${i}`} points={pts(ln)} className="halo" strokeWidth={0.62} />
        ))}
        {n.lines.map((ln, i) => (
          <polyline key={`i${i}`} points={pts(ln)} className="ink" strokeWidth={0.36} />
        ))}
        {n.water && n.lines.map((ln, i) => <polyline key={`l${i}`} points={pts(ln)} className="lane" />)}
        {n.lines.map((ln, i) => (
          <polyline key={`x${i}`} points={pts(ln)} className="hit" />
        ))}
      </>
    );
  }
  if (n.type === 'town') {
    return (
      <>
        <rect x={n.x - 0.07} y={n.y - 0.07} width={n.w + 0.14} height={n.h + 0.14} rx={0.16} className="halo" strokeWidth={0.12} />
        <rect x={n.x + 0.1} y={n.y + 0.1} width={n.w - 0.2} height={n.h - 0.2} rx={0.12} className="body" />
        {townNumber !== undefined && (
          <text
            className="town-num"
            x={n.x + n.w / 2}
            y={n.y + n.h / 2}
            textAnchor="middle"
            dominantBaseline="central"
          >
            {townNumber}
          </text>
        )}
        {n.gym && <GymBadgeShape x={n.x + 0.12} y={n.y + 0.12} size={0.9} />}
        <rect x={n.x} y={n.y} width={n.w} height={n.h} className="hit-area" />
      </>
    );
  }
  const r = 0.42;
  const s = 0.74;
  const fill = n.spotKind === 'victory' ? 'var(--rm-victory)' : `var(--rm-k-${n.spotKind})`;
  return (
    <>
      <circle cx={n.x} cy={n.y} r={r + 0.19} className="halo" strokeWidth={0.09} />
      <circle cx={n.x} cy={n.y} r={r + 0.08} className="ring" />
      <circle cx={n.x} cy={n.y} r={r} className="badge" style={{ fill }} />
      <use href={`#rm-g-${n.spotKind}`} x={n.x - s / 2} y={n.y - s / 2} width={s} height={s} />
      <circle cx={n.x} cy={n.y} r={0.62} className="hit-area" />
    </>
  );
}

function Passage({ node: n }: { node: MapNode }) {
  const vr = n.type === 'spot' && n.spotKind === 'victory';
  const stroke = n.type === 'spot' && !vr ? { stroke: `var(--rm-k-${n.spotKind})` } : undefined;
  return (
    <>
      {(n.passage ?? []).map((ln, i) => (
        <g key={i}>
          <polyline points={pts(ln)} className="halo" strokeWidth={0.62} />
          <polyline points={pts(ln)} className="pass-ink" strokeWidth={0.36} style={stroke} />
          {vr && <polyline points={pts(ln)} className="pass-dash" strokeWidth={0.24} />}
          <polyline points={pts(ln)} className="hit" />
        </g>
      ))}
    </>
  );
}

function tokenSpot(n: MapNode): Point {
  const [x, y] = nodeAnchor(n);
  if (n.type === 'town') return [n.x + n.w, n.y];
  if (n.type === 'spot') return [x + 0.72, y - 0.72];
  return [x, y];
}

/** The mock's purple ring with a NEXT tag above it, on the next stop in story order. */
function NextPin({ node }: { node: MapNode }) {
  const [x, y] = nodeAnchor(node);
  return (
    <g className="next-pin" data-key={node.key} pointerEvents="none" aria-hidden="true">
      <circle cx={x} cy={y} r={0.8} />
      <rect x={x - 0.6} y={y - 1.42} width={1.2} height={0.46} rx={0.1} />
      <text x={x} y={y - 1.07} textAnchor="middle">
        NEXT
      </text>
    </g>
  );
}

export function RegionMapSvg({
  region,
  statusOf,
  townNumberOf,
  selectedKey,
  hoverKey,
  focusStatus,
  catches,
  onSelect,
  panToKey,
  nextKey,
  scrollsPage = false,
}: RegionMapSvgProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const view = useRef<View>({ ...region.viewBox, z: 1 });
  const anim = useRef(0);
  const byKey = useMemo(() => new Map(region.nodes.map((n) => [n.key, n])), [region]);

  const base = useCallback((): ViewBox => {
    const r = svgRef.current?.getBoundingClientRect();
    return baseViewBox(region.viewBox, r && r.width ? r.height / r.width : null);
  }, [region]);

  const apply = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const v = view.current;
    svg.setAttribute('viewBox', `${v.x} ${v.y} ${v.w} ${v.h}`);
    const zoomed = v.z > 1.01;
    frameRef.current?.classList.toggle('zoomed', zoomed);
    // fully zoomed out on a phone, one-finger drags scroll the page; zoomed in, they move the map
    svg.style.touchAction = zoomed && !scrollsPage ? 'none' : 'pan-y';
  }, [scrollsPage]);

  const animateTo = useCallback(
    (t: View) => {
      cancelAnimationFrame(anim.current);
      if (media('(prefers-reduced-motion: reduce)') || typeof requestAnimationFrame === 'undefined') {
        view.current = t;
        apply();
        return;
      }
      const from = { ...view.current };
      const t0 = performance.now();
      const step = (now: number) => {
        // a frame's timestamp is when the frame began, which can be before t0: never run the easing backwards
        const p = Math.min(1, Math.max(0, (now - t0) / 240));
        const k = 1 - Math.pow(1 - p, 3);
        const z = from.z + (t.z - from.z) * k;
        const b = base();
        view.current = { z, x: from.x + (t.x - from.x) * k, y: from.y + (t.y - from.y) * k, w: b.w / z, h: b.h / z };
        apply();
        if (p < 1) anim.current = requestAnimationFrame(step);
      };
      anim.current = requestAnimationFrame(step);
    },
    [apply, base],
  );

  const reset = useCallback(() => {
    cancelAnimationFrame(anim.current);
    view.current = { ...base(), z: 1 };
    apply();
  }, [apply, base]);

  // new region: fully zoomed out
  useLayoutEffect(() => {
    reset();
  }, [reset]);

  useEffect(() => {
    let lastW = window.innerWidth;
    const onResize = () => {
      if (Math.abs(window.innerWidth - lastW) > 40) {
        lastW = window.innerWidth;
        reset();
      }
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(anim.current);
    };
  }, [reset]);

  const toMap = useCallback((cx: number, cy: number): [number, number, number, number] => {
    const r = svgRef.current!.getBoundingClientRect();
    const fx = r.width ? (cx - r.left) / r.width : 0.5;
    const fy = r.height ? (cy - r.top) / r.height : 0.5;
    const v = view.current;
    return [v.x + fx * v.w, v.y + fy * v.h, fx, fy];
  }, []);

  const zoomBy = useCallback(
    (factor: number) => {
      const v = view.current;
      animateTo(zoomAt(v.z * factor, v.x + v.w / 2, v.y + v.h / 2, 0.5, 0.5, base(), maxZoom()));
    },
    [animateTo, base],
  );

  useEffect(() => {
    if (!panToKey) return;
    const n = byKey.get(panToKey);
    if (!n) return;
    const [x, y] = nodeAnchor(n);
    animateTo(centreOn(view.current, x, y, 2, base(), maxZoom()));
  }, [panToKey, byKey, animateTo, base]);

  // wheel: ctrl/cmd zooms at the pointer; plain scroll pans a zoomed map and otherwise scrolls the page
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      const v = view.current;
      if (!e.ctrlKey && !e.metaKey && (v.z <= 1.01 || scrollsPage)) return;
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const [mx, my, fx, fy] = toMap(e.clientX, e.clientY);
        view.current = zoomAt(v.z * Math.exp(-e.deltaY * 0.01), mx, my, fx, fy, base(), maxZoom());
      } else {
        const r = svg.getBoundingClientRect();
        view.current = clampView({ ...v, x: v.x + (e.deltaX / r.width) * v.w, y: v.y + (e.deltaY / r.height) * v.h }, base(), maxZoom());
      }
      apply();
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [apply, base, toMap, scrollsPage]);

  // pointer gestures: drag to pan (when zoomed), pinch to zoom, double-tap empty map to zoom in
  const ptrs = useRef(new Map<number, { x: number; y: number }>());
  const gest = useRef<
    | { kind: 'pan'; sx: number; sy: number; vx: number; vy: number; moved: boolean }
    | { kind: 'pinch'; d0: number; z0: number; m: [number, number] }
    | null
  >(null);
  const suppressClick = useRef(false);
  const lastTap = useRef(0);

  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cancelAnimationFrame(anim.current);
    ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const v = view.current;
    if (ptrs.current.size === 1) {
      gest.current = { kind: 'pan', sx: e.clientX, sy: e.clientY, vx: v.x, vy: v.y, moved: false };
      suppressClick.current = false;
    } else if (ptrs.current.size === 2) {
      const [a, c] = [...ptrs.current.values()];
      const [mx, my] = toMap((a.x + c.x) / 2, (a.y + c.y) / 2);
      gest.current = { kind: 'pinch', d0: Math.hypot(a.x - c.x, a.y - c.y) || 1, z0: v.z, m: [mx, my] };
      suppressClick.current = true;
    }
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const g = gest.current;
      if (!ptrs.current.has(e.pointerId) || !g) return;
      ptrs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const v = view.current;
      if (g.kind === 'pan' && ptrs.current.size === 1) {
        const dx = e.clientX - g.sx;
        const dy = e.clientY - g.sy;
        if (!g.moved && Math.hypot(dx, dy) < 6) return;
        if (!g.moved) {
          g.moved = true;
          suppressClick.current = true;
          frameRef.current?.classList.add('dragging');
        }
        if (v.z <= 1.01) return; // nothing to pan; let the page own the gesture
        const r = svgRef.current!.getBoundingClientRect();
        view.current = clampView({ ...v, x: g.vx - (dx / r.width) * v.w, y: g.vy - (dy / r.height) * v.h }, base(), maxZoom());
        apply();
      } else if (g.kind === 'pinch' && ptrs.current.size === 2) {
        const [a, c] = [...ptrs.current.values()];
        const d = Math.hypot(a.x - c.x, a.y - c.y);
        const r = svgRef.current!.getBoundingClientRect();
        const fx = ((a.x + c.x) / 2 - r.left) / r.width;
        const fy = ((a.y + c.y) / 2 - r.top) / r.height;
        view.current = zoomAt((g.z0 * d) / g.d0, g.m[0], g.m[1], fx, fy, base(), maxZoom());
        apply();
      }
    };
    const onEnd = (e: PointerEvent) => {
      if (!ptrs.current.delete(e.pointerId)) return;
      frameRef.current?.classList.remove('dragging');
      const g = gest.current;
      if (ptrs.current.size === 1) {
        const [p] = [...ptrs.current.values()];
        const v = view.current;
        gest.current = { kind: 'pan', sx: p.x, sy: p.y, vx: v.x, vy: v.y, moved: true };
      } else if (ptrs.current.size === 0) {
        const onPlace = e.target instanceof Element && !!e.target.closest('.loc');
        if (g && g.kind === 'pan' && !g.moved && e.type === 'pointerup' && !onPlace) {
          const now = performance.now();
          if (now - lastTap.current < 300) {
            const [mx, my, fx, fy] = toMap(e.clientX, e.clientY);
            animateTo(zoomAt(view.current.z * 2, mx, my, fx, fy, base(), maxZoom()));
            lastTap.current = 0;
          } else lastTap.current = now;
        }
        gest.current = null;
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onEnd);
    window.addEventListener('pointercancel', onEnd);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
    };
  }, [animateTo, apply, base, toMap]);

  const onKey = (key: string) => (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(key);
    }
  };

  const layers = { route: [] as ReactElement[], town: [] as ReactElement[], spot: [] as ReactElement[] };
  const stubs: ReactElement[] = [];
  const passages: ReactElement[] = [];
  for (const n of region.nodes) {
    const ownerKey = n.twinOf ?? n.key;
    const owner = byKey.get(ownerKey) ?? n;
    const status = statusOf(owner);
    const cls = `loc${selectedKey === ownerKey ? ' is-selected' : ''}${hoverKey === ownerKey ? ' is-hover' : ''}`;
    const select = () => onSelect(ownerKey);
    const offList = owner.offList ? " (not on this game's location list)" : '';
    layers[n.type].push(
      n.twinOf ? (
        <g key={n.key} className={cls} data-key={ownerKey} data-status={status} onClick={select}>
          <NodeShapes node={n} townNumber={undefined} />
        </g>
      ) : (
        <g
          key={n.key}
          className={cls}
          data-key={n.key}
          data-status={status}
          role="button"
          tabIndex={0}
          aria-label={n.label + offList}
          aria-pressed={selectedKey === n.key}
          onClick={select}
          onKeyDown={onKey(n.key)}
        >
          {offList && <title>{n.label + offList}</title>}
          <NodeShapes node={n} townNumber={townNumberOf(n)} />
        </g>
      ),
    );
    if (n.stub) {
      stubs.push(
        <g key={n.key} className={cls} data-key={ownerKey} data-status={status} onClick={select}>
          {n.stub.map((s, i) => (
            <polyline key={i} points={pts(s)} className={n.stubWater ? 'stub water' : 'stub'} />
          ))}
        </g>,
      );
    }
    if (n.passage) {
      passages.push(
        <g key={n.key} className={`${cls} passage`} data-key={ownerKey} data-status={status} onClick={select}>
          <Passage node={n} />
        </g>,
      );
    }
  }

  const nextNode = nextKey ? byKey.get(nextKey) ?? null : null;
  const tokens =
    catches?.flatMap(({ nodeKey, spriteSrc }) => {
      const n = byKey.get(nodeKey);
      if (!n) return [];
      const [x, y] = tokenSpot(n);
      return [
        <g key={nodeKey} className="token caught">
          <circle cx={x} cy={y} r={0.74} />
          <image href={spriteSrc} x={x - 0.9} y={y - 0.98} width={1.8} height={1.8} style={{ imageRendering: 'pixelated' }} />
        </g>,
      ];
    }) ?? null;

  return (
    <div className="route-map-frame" ref={frameRef}>
      <svg
        ref={svgRef}
        className="route-map-svg"
        role="group"
        aria-label={`${region.label} map`}
        data-focus={focusStatus ?? undefined}
        onPointerDown={onPointerDown}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            e.stopPropagation();
            suppressClick.current = false;
          }
        }}
      >
        <defs dangerouslySetInnerHTML={{ __html: GLYPH_DEFS }} />
        <StaticLayer shapes={region.static.base} />
        <g>{stubs}</g>
        <StaticLayer shapes={region.static.casing} />
        <g>
          {layers.route}
          {passages}
          <StaticLayer shapes={region.static.routes} />
        </g>
        <StaticLayer shapes={region.static.joins} />
        <g>
          {layers.town}
          <StaticLayer shapes={region.static.towns} />
        </g>
        <g>
          {layers.spot}
          <StaticLayer shapes={region.static.spots} />
        </g>
        {tokens && <g aria-hidden="true">{tokens}</g>}
        {nextNode && <NextPin node={nextNode} />}
      </svg>
      <div className="route-map-zoom">
        <button type="button" className="route-map-zoom-btn" aria-label="Zoom out" onClick={() => zoomBy(1 / 1.6)}>
          <svg viewBox="0 0 14 14" aria-hidden="true">
            <path d="M2 7h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <button type="button" className="route-map-zoom-btn" aria-label="Zoom in" onClick={() => zoomBy(1.6)}>
          <svg viewBox="0 0 14 14" aria-hidden="true">
            <path d="M2 7h10M7 2v10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}
