// Pan/zoom maths for the region map, ported from the map mock. A view is an SVG viewBox plus its zoom level.
import type { MapNode, Point } from './types';

export interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface View extends ViewBox {
  z: number;
}

/** The fully zoomed-out view: the region, padded with sea above and below when the frame is taller than it. */
export function baseViewBox(vb: ViewBox, frameAspect: number | null): ViewBox {
  if (!frameAspect || frameAspect <= vb.h / vb.w + 0.01) return vb;
  const h = vb.w * frameAspect;
  return { x: vb.x, y: vb.y - (h - vb.h) / 2, w: vb.w, h };
}

/** Clamp zoom to [1, maxZoom] and keep the view inside the base view. */
export function clampView(v: View, base: ViewBox, maxZoom: number): View {
  const z = Math.max(1, Math.min(maxZoom, v.z));
  const w = base.w / z;
  const h = base.h / z;
  return {
    x: Math.max(base.x, Math.min(base.x + base.w - w, v.x)),
    y: Math.max(base.y, Math.min(base.y + base.h - h, v.y)),
    w,
    h,
    z,
  };
}

/** Zoom to z so that map point (mx, my) stays under the frame point at fractions (fx, fy) of its width/height. */
export function zoomAt(z: number, mx: number, my: number, fx: number, fy: number, base: ViewBox, maxZoom: number): View {
  const zz = Math.max(1, Math.min(maxZoom, z));
  const w = base.w / zz;
  const h = base.h / zz;
  return clampView({ z, x: mx - fx * w, y: my - fy * h, w, h }, base, maxZoom);
}

/** Centre map point (mx, my), zooming in to at least minZ. */
export function centreOn(view: View, mx: number, my: number, minZ: number, base: ViewBox, maxZoom: number): View {
  const z = Math.max(view.z, minZ);
  return clampView({ z, x: mx - base.w / z / 2, y: my - base.h / z / 2, w: 0, h: 0 }, base, maxZoom);
}

const lineLen = (line: Point[]) => {
  let s = 0;
  for (let i = 0; i < line.length - 1; i++) s += Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
  return s;
};

/** Where a node sits: a town's centre, a spot's point, or halfway along a route's longest line. */
export function nodeAnchor(n: MapNode): Point {
  if (n.type === 'town') return [n.x + n.w / 2, n.y + n.h / 2];
  if (n.type === 'spot') return [n.x, n.y];
  const line = n.lines.reduce((a, b) => (lineLen(b) > lineLen(a) ? b : a));
  let half = lineLen(line) / 2;
  for (let i = 0; i < line.length - 1; i++) {
    const l = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
    if (half <= l) {
      const t = half / l;
      return [line[i][0] + t * (line[i + 1][0] - line[i][0]), line[i][1] + t * (line[i + 1][1] - line[i][1])];
    }
    half -= l;
  }
  return line[0];
}
