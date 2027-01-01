// Build src/frontend/public/route-maps/<mapId>.json for every game the map covers.
//
// Runs the map mock's own resolver (mock/resolver.js) per game, so places resolve exactly as they did in the
// mock, then writes:
//   - each region's clickable nodes (geometry + display label),
//   - its static drawing (terrain, labels, faded unused places, landmarks, route joins, node casings), recorded
//     from the mock's drawing code as plain shapes,
//   - a name lookup (`match`) from normalised location names/slugs to node keys. The app matches the game file's
//     live locations_ordered against it, so list differences between repo, local DB and prod don't matter.
//
// Usage: node scripts/route_map/build.js [mapId ...]   (after python scripts/route_map/dump_location_lists.py)
// With map ids it builds only those.
//
// Hacks with a world of their own have a layout in layouts/, which this adds to the mock's. Their location list is
// the hack's own locations_ordered.json, so they need no dump_location_lists.py run.
const fs = require("fs");
const path = require("path");
const loadResolver = require("./mock/resolver.js");
const { normKey } = require("./normKey.js");

const OUT = path.join(__dirname, "..", "..", "src", "frontend", "public", "route-maps");
const HACKS = path.join(__dirname, "..", "..", "src", "data", "rom_hacks");
const LISTS_FILE = path.join(__dirname, "location_lists.json");
const LOC = fs.existsSync(LISTS_FILE) ? require(LISTS_FILE) : {};
const OWN_LAYOUTS = fs.readdirSync(path.join(__dirname, "layouts")).filter((f) => f.endsWith(".js")).map((f) => require("./layouts/" + f));

// Records what the mock's drawing code would have put in the DOM.
class Shape {
  constructor(t, a) { this.t = t; this.a = { ...a }; this.c = []; }
  set textContent(v) { this.x = String(v); }
  toJSON() {
    const o = { t: this.t, a: this.a };
    if (this.x !== undefined) o.x = this.x;
    if (this.c.length) o.c = this.c;
    return o;
  }
}
const el = (tag, attrs = {}, parent) => { const s = new Shape(tag, attrs); if (parent) parent.c.push(s); return s; };

// the resolver reads lists by its own game table's list key (RED_BLUE, ...); fill them in once it's loaded
const LISTS = {};
const R = loadResolver(LISTS, el);
for (const { id, hackFolder, game, layouts } of OWN_LAYOUTS) {
  R.GAMES[id] = game;
  Object.assign(R.LAYOUTS, layouts);
  const file = path.join(HACKS, hackFolder, "locations", "locations_ordered.json");
  if (!fs.existsSync(file)) { console.warn(`${id}: skipped, run the hack's parsers first (${file} is missing)`); delete LOC[id]; continue; }
  const list = JSON.parse(fs.readFileSync(file, "utf8")).locations.map((l) => l.name);
  LOC[id] = { list, slugs: list };
}
for (const [id, v] of Object.entries(LOC)) LISTS[R.GAMES[id].list] = v.list;

function staticLayers(L, RR, G) {
  const nodes = [...RR.nodes.values()];
  const used = new Set(nodes.map((n) => n.entry));
  const base = new Shape("g", {}), casing = new Shape("g", {}), routes = new Shape("g", {});
  const joins = new Shape("g", { class: "joins" }), towns = new Shape("g", {}), spots = new Shape("g", {});
  R.setSvg(base);
  R.buildTerrain(L, nodes.map((n) => n.entry));
  for (const lb of L.labels || []) {
    if (!lb.needs.some((k) => RR.nodes.has(k))) continue;
    el("text", { x: lb.x, y: lb.y, class: "region-label" }, base).textContent = lb.text;
  }
  // places on the Town Map that this game doesn't list: drawn faded so the map still reads like the original
  const ghost = el("g", { class: "ghost" }, base);
  const gCase = el("g", {}, ghost), gInk = el("g", {}, ghost), gRest = el("g", {}, ghost);
  const landmarks = [];
  for (const e of L.locs) {
    if (used.has(e) || !R.visible(e)) continue;
    if (e.landmark) { landmarks.push(e); continue; }
    if (e.type === "route") for (const ln of e.lines) {
      el("polyline", { points: R.pts(ln), class: "outline", "stroke-width": 0.5 }, gCase);
      el("polyline", { points: R.pts(ln), class: "ink", "stroke-width": 0.28 }, gInk);
      if (e.water) el("polyline", { points: R.pts(ln), class: "lane" }, gInk);
    } else if (e.type === "town") el("rect", { x: e.x + 0.2, y: e.y + 0.2, width: e.w - 0.4, height: e.h - 0.4, rx: 0.12, class: "ghost-town" }, gRest);
    else {
      for (const ln of e.passage || []) {
        el("polyline", { points: R.pts(ln), class: "outline", "stroke-width": 0.5 }, gCase);
        el("polyline", { points: R.pts(ln), class: "ink", "stroke-width": 0.28 }, gInk);
      }
      el("circle", { cx: e.x, cy: e.y, r: 0.24, class: "ghost-spot" }, gRest);
    }
  }
  // node casings sit under every route, whatever its status
  for (const n of nodes) {
    const e = n.entry;
    if (e.type === "route") for (const ln of e.lines) el("polyline", { points: R.pts(ln), class: "casing", "stroke-width": 0.6 }, casing);
    for (const ln of e.passage || []) el("polyline", { points: R.pts(ln), class: "casing", "stroke-width": 0.6 }, casing);
  }
  // fixed landmarks this map doesn't track: drawn in full, not clickable
  for (const e of landmarks) {
    const g = el("g", { class: "landmark" }, e.type === "route" ? routes : e.type === "town" ? towns : spots);
    const elsewhere = G.regions.find((r) => r !== RR.id && G.byRegion[r].nodes.has(e.name));
    el("title", {}, g).textContent = elsewhere ? `${e.name} (tracked on the ${R.LAYOUTS[elsewhere].name} map)` : `${e.name} (not on this game's location list)`;
    if (e.type === "route") for (const ln of e.lines) {
      el("polyline", { points: R.pts(ln), class: "casing", "stroke-width": 0.6 }, casing);
      el("polyline", { points: R.pts(ln), class: "lm-ink", "stroke-width": 0.36 }, g);
    } else if (e.type === "town") {
      el("rect", { x: e.x + 0.1, y: e.y + 0.1, width: e.w - 0.2, height: e.h - 0.2, rx: 0.12, class: "lm-body" }, g);
      el("text", { class: "lm-mark", x: e.x + e.w / 2, y: e.y + e.h / 2, "text-anchor": "middle", "dominant-baseline": "central" }, g).textContent = "★";
    } else {
      const k = e.kind.toLowerCase();
      for (const ln of e.passage || []) {
        el("polyline", { points: R.pts(ln), class: "casing", "stroke-width": 0.6 }, casing);
        el("polyline", { points: R.pts(ln), class: "pass-ink", "stroke-width": 0.36, style: R.isVR(e) ? "" : `stroke:var(--k-${k})` }, routes);
        if (R.isVR(e)) el("polyline", { points: R.pts(ln), class: "pass-dash", "stroke-width": 0.24 }, routes);
      }
      el("circle", { cx: e.x, cy: e.y, r: 0.5, class: "lm-ring" }, g);
      el("circle", { cx: e.x, cy: e.y, r: 0.42, style: R.isVR(e) ? "fill:var(--victory)" : `fill:var(--k-${k})` }, g);
      el("use", { href: "#g-" + (R.isVR(e) ? "victory" : k), x: e.x - 0.37, y: e.y - 0.37, width: 0.74, height: 0.74 }, g);
    }
  }
  // where one route hands over to another (not inside a town or at a landmark), mark the boundary
  const rts = L.locs.filter((e) => e.type === "route" && R.visible(e));
  const inTown = (x, y) => L.locs.some((e) => e.type === "town" && x > e.x - 0.15 && x < e.x + e.w + 0.15 && y > e.y - 0.15 && y < e.y + e.h + 0.15);
  const atSpot = (x, y) => L.locs.some((e) => e.type === "spot" && Math.hypot(e.x - x, e.y - y) < 0.7);
  const seen = [];
  for (const e of rts) for (const ln of e.lines) for (const [x, y] of [ln[0], ln[ln.length - 1]]) {
    if (inTown(x, y) || atSpot(x, y) || seen.some(([a, b]) => Math.hypot(a - x, b - y) < 0.35)) continue;
    const other = rts.find((o) => o !== e && o.lines.some((l2) => R.lineDist(x, y, l2) < 0.3));
    if (!other) continue;
    seen.push([x, y]);
    el("circle", { cx: x, cy: y, r: 0.2, class: "join" + (!used.has(e) && !used.has(other) ? " faint" : "") }, joins);
  }
  return { base: base.c, casing: casing.c, routes: routes.c, joins: [joins], towns: towns.c, spots: spots.c };
}

function nodeJSON(n) {
  const e = n.entry;
  const o = { key: n.key, type: e.type, label: R.displayName(n) };
  if (e.type === "route") { o.lines = e.lines; if (e.water) o.water = true; }
  else if (e.type === "town") Object.assign(o, { x: e.x, y: e.y, w: e.w, h: e.h });
  else Object.assign(o, { x: e.x, y: e.y, spotKind: R.isVR(e) ? "victory" : e.kind.toLowerCase() });
  if (e.stub) { o.stub = e.stub; if (e.stubWater) o.stubWater = true; }
  if (e.passage) o.passage = e.passage;
  if (e.type === "town" && R.hasGym(n)) o.gym = true;
  if (n.twinOf) o.twinOf = n.twinOf;
  if (n.offList) o.offList = true;
  return o;
}

function buildMatch(RR, rawToSlugs) {
  const match = {};
  const add = (name, nodeKey, sub) => {
    if (!name) return;
    for (const strip of [false, true]) {
      const k = normKey(name, strip);
      if (!k) continue;
      const m = (match[k] = match[k] || { nodes: [], sub: true });
      if (!m.nodes.includes(nodeKey)) m.nodes.push(nodeKey);
      if (!sub) m.sub = false;
    }
  };
  const addName = (name, nodeKey, sub) => { add(name, nodeKey, sub); for (const s of rawToSlugs.get(name) || []) add(s, nodeKey, sub); };
  for (const n of RR.nodes.values()) {
    const e = n.entry;
    for (const raw of n.names) addName(raw, n.key, false);
    addName(e.name, n.key, false);
    for (const a of [].concat(e.alt || [])) addName(a, n.key, false);
    for (const s of [].concat(e.subs || [])) addName(s, n.key, true);
  }
  for (const [host, raws] of RR.subs) for (const raw of raws) addName(raw, host, true);
  return match;
}

fs.mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2);
const unknown = only.filter((id) => !LOC[id]);
if (unknown.length) throw new Error(`no location list for: ${unknown.join(", ")}`);
for (const [id, { list, slugs }] of Object.entries(LOC)) {
  if (only.length && !only.includes(id)) continue;
  R.setActiveGame(id);
  const G = R.resolveGame(id);
  R.setG(G);
  const rawToSlugs = new Map();
  list.filter((x) => !x.startsWith("[")).forEach((raw, i) => {
    if (!rawToSlugs.has(raw)) rawToSlugs.set(raw, []);
    if (!rawToSlugs.get(raw).includes(slugs[i])) rawToSlugs.get(raw).push(slugs[i]);
  });
  const regions = G.regions.map((r) => {
    const L = R.LAYOUTS[r], RR = G.byRegion[r];
    RR.id = r;
    return {
      id: r,
      label: L.name,
      viewBox: L.vb,
      static: staticLayers(L, RR, G),
      nodes: [...RR.nodes.values()].map(nodeJSON),
      match: buildMatch(RR, rawToSlugs),
      unplaced: RR.unplaced,
    };
  });
  const file = { mapId: id, name: R.GAMES[id].name, norates: id === "unbound", regions };
  const body = JSON.stringify(file);
  fs.writeFileSync(path.join(OUT, id + ".json"), body);
  console.log(id, `${Math.round(body.length / 1024)}KB`, "|", regions.map((r) => `${r.id}: ${r.nodes.length} nodes, unplaced ${JSON.stringify(r.unplaced)}`).join(" | "));
}
