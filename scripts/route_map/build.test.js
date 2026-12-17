// Coverage checks for the generated route map files. Run: node --test scripts/route_map/build.test.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const OUT = path.join(__dirname, "..", "..", "src", "frontend", "public", "route-maps");
const LISTS = require("./location_lists.json");
const IDS = Object.keys(LISTS);
const load = (id) => JSON.parse(fs.readFileSync(path.join(OUT, id + ".json"), "utf8"));
const region = (id, r) => load(id).regions.find((x) => x.id === r);
const { normKey } = require("./normKey.js");

// the same lookup the app does at runtime: exact key first, then with parentheses stripped
const lookup = (file, name) => {
  for (const strip of [false, true]) {
    const k = normKey(name, strip);
    const hits = file.regions.flatMap((r) => (r.match[k] ? [{ region: r.id, ...r.match[k] }] : []));
    if (hits.length) return hits;
  }
  return [];
};

test("normKey matches the shared fixtures", () => {
  for (const [input, full, stripped] of require("./normkey-fixtures.json")) {
    assert.equal(normKey(input, false), full, input);
    assert.equal(normKey(input, true), stripped, input);
  }
});

test("every game has a map file with regions and nodes", () => {
  assert.equal(IDS.length, 21);
  for (const id of IDS) {
    const f = load(id);
    assert.equal(f.mapId, id);
    assert.ok(f.regions.length >= 1, id);
    for (const r of f.regions) assert.ok(r.nodes.length > 0, `${id}/${r.id}`);
  }
});

test("node counts match the mock", () => {
  assert.equal(region("platinum", "sinnoh").nodes.filter((n) => !n.twinOf).length, 80);
  assert.equal(region("red-blue", "kanto").nodes.filter((n) => !n.twinOf).length, 51);
  assert.deepEqual(region("platinum", "sinnoh").unplaced, ["Distortion World"]);
});

test("live slugs and raw names both find their node; revisits fold onto one node", () => {
  const f = load("red-blue");
  assert.deepEqual(lookup(f, "pallet-town").map((h) => h.nodes), [["Pallet Town"]]);
  assert.deepEqual(lookup(f, "Pallet Town (Revisited)").map((h) => h.nodes), [["Pallet Town"]]);
  assert.deepEqual(lookup(f, "kanto-route-1")[0].nodes, ["Route 1"]);
});

test("gyms resolve to their town as a sub", () => {
  const [hit] = lookup(load("red-blue"), "Pewter Gym");
  assert.deepEqual(hit.nodes, ["Pewter City"]);
  assert.equal(hit.sub, true);
  assert.equal(region("red-blue", "kanto").nodes.find((n) => n.key === "Pewter City").gym, true);
});

test("hack lists match case-insensitively", () => {
  assert.ok(lookup(load("unbound"), "shadow base").length > 0);
  assert.ok(lookup(load("heart-and-soul"), "New Bark Town").length > 0);
});

test("every list entry resolves or is reported unplaced", () => {
  for (const id of IDS) {
    const f = load(id);
    const unplaced = new Set(f.regions.flatMap((r) => r.unplaced));
    const { list, slugs } = LISTS[id];
    const entries = list.filter((x) => !x.startsWith("["));
    entries.forEach((raw, i) => {
      if (unplaced.has(raw)) return;
      assert.ok(lookup(f, raw).length > 0, `${id}: raw "${raw}"`);
      assert.ok(lookup(f, slugs[i]).length > 0, `${id}: slug "${slugs[i]}"`);
    });
  }
});

test("static layers and node geometry are present", () => {
  const r = region("platinum", "sinnoh");
  assert.ok(r.static.base.length > 0);
  assert.ok(r.viewBox.w > 0 && r.viewBox.h > 0);
  const route = r.nodes.find((n) => n.key === "Route 201");
  assert.equal(route.type, "route");
  assert.ok(route.lines.length > 0);
  const town = r.nodes.find((n) => n.key === "Twinleaf Town");
  assert.equal(town.label, "Twinleaf Town");
  assert.ok(town.w > 0);
});
