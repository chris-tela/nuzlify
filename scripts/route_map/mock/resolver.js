// GENERATED from the Nuzlify map mock (template.html) by a one-off extraction. Do not edit by hand:
// fix layouts in the mock, then re-copy. Contains the mock's game table, layouts, line alignment and name
// resolver, plus its terrain builder and name helpers, so build.js produces exactly what the mock drew.
// eslint-disable
module.exports = function loadResolver(LISTS, el) {
  globalThis.__aligned = globalThis.__aligned || {};
  globalThis.__alignSkipped = globalThis.__alignSkipped || {};
  let svg = null;
  let G = null;

// Location orders, copied from the *_LOCATIONS_ORDERED lists in src/backend/utils.py

const SPRITES = {};
// ---------- Encounters (lazy) ----------
const METHOD_GROUPS = [
  ["Walking", /^(walk|dark-grass|grass-spots|shaking-grass|rough-terrain|.*-flowers|horde|cave-spots|bridge-spots|.*ambush|sos.*|devon-scope|squirt-bottle|wailmer-pail|pokeflute|island-scan|hidden-grotto)$/],
  ["Surfing", /^(surf.*|dive|seaweed|bubbling-spots)$/],
  ["Fishing", /^(old-rod|good-rod|super-rod.*|fish-rippling|feebas-tile-fishing)$/],
  ["Headbutt, Rock Smash & more", /^(headbutt.*|rock-smash|honey-tree|berry-trees)$/],
  ["Gifts, trades & one-time", /^(gift.*|static|npc-trade)$/],
];
const ONE_TIME = /^(gift.*|static|npc-trade)$/;
const METHOD_LABEL = { "walk": "Walk", "sos": "SOS", "npc-trade": "Trade", "gift-egg": "Egg", "pokeflute": "Poké Flute", "sos-from-bubbling-spot": "SOS (bubbles)", "headbutt-normal": "Headbutt", "headbutt-low": "Headbutt (low)", "headbutt-high": "Headbutt (high)", "old-rod": "Old Rod", "good-rod": "Good Rod", "super-rod": "Super Rod", "super-rod-spots": "Super Rod (spots)" };
const COND_LABEL = { "time-morning": "Morning", "time-day": "Day", "time-night": "Night", "season-spring": "Spring", "season-summer": "Summer", "season-autumn": "Autumn", "season-winter": "Winter",
  "radar": "Poké Radar", "radio-hoenn": "Hoenn Sound", "radio-sinnoh": "Sinnoh Sound", "swarm": "Swarm", "special": "Special",
  "bug-catching-contest-yes": "Bug-Catching Contest", "great-marsh-daily-slot-1-of-32": "Daily (1 in 32)", "great-marsh-daily-slot-none": "Daily (none)",
  "johto-safari-blocks-inactive": "No blocks placed" };
const cap = (x) => (x ? x[0].toUpperCase() + x.slice(1) : x);
const methodLabel = (m) => METHOD_LABEL[m] || cap(m.replace(/-/g, " "));
function condLabel(c, m) {
  if (!c) return "";
  if (COND_LABEL[c]) return COND_LABEL[c];
  let m2 = c.match(/^dual-slot \((.+)\)$/);
  if (m2) return m2[1] + " in GBA slot";
  m2 = c.match(/^johto-safari-blocks-(\w+)-min-(\d+)$/);
  if (m2) return m2[2] + "+ " + m2[1] + " blocks";
  let l = c.toLowerCase();
  if (l.startsWith(m + "-")) l = l.slice(m.length + 1);
  return cap(l.replace(/^tree-/, "").replace(/^.*-group-/, "group ").replace(/-/g, " "));
}
const MON_FIX = { "nidoran-f": "Nidoran♀", "nidoran-m": "Nidoran♂", "mr-mime": "Mr. Mime", "mime-jr": "Mime Jr.", "farfetchd": "Farfetch'd", "ho-oh": "Ho-Oh", "porygon-z": "Porygon-Z", "type-null": "Type: Null", "flabebe": "Flabébé" };
const REGIONAL = { alola: "Alolan", galar: "Galarian", hisui: "Hisuian", paldea: "Paldean" };
function monName(s) {
  const f = s.match(/^(.+)-(alola|galar|hisui|paldea)$/);
  if (f && !MON_FIX[s]) return REGIONAL[f[2]] + " " + monName(f[1]);
  return MON_FIX[s] || s.replace(/\(.*?\)/g, "").split("-").filter(Boolean).map(cap).join(" ");
}
const ENC_DATA = new Map();    // game id -> loaded { norates, places, sprites }
const ENC_LOADING = new Map(); // game id -> in-flight request, so quick repeat clicks share one fetch
function loadEncounters(gid) {
  if (ENC_DATA.has(gid)) return Promise.resolve(ENC_DATA.get(gid));
  if (!ENC_LOADING.has(gid)) {
    ENC_LOADING.set(gid, fetch("enc/" + gid + ".json")
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d) => { ENC_DATA.set(gid, d); return d; })
      .finally(() => ENC_LOADING.delete(gid)));
  }
  return ENC_LOADING.get(gid);
}
function encountersOf(n, d) {
  const groups = METHOD_GROUPS.map(([label]) => ({ label, mons: new Map() }));
  for (const raw of n.names) for (const [sp, lo, hi, ways] of d.places[raw.toLowerCase()] || []) {
    for (const [method, cond, rlo, rhi] of ways.length ? ways : [["walk", "", 0, 0]]) {
      let gi = METHOD_GROUPS.findIndex(([, re]) => re.test(method));
      if (gi < 0) gi = 3;
      const g = groups[gi];
      const m = g.mons.get(sp) || { sp, lo, hi, ways: new Map(), top: 0 };
      g.mons.set(sp, m);
      if (lo && (!m.lo || lo < m.lo)) m.lo = lo;
      if (hi > m.hi) m.hi = hi;
      const k = method + "|" + cond, w = m.ways.get(k);
      if (!w) m.ways.set(k, { method, cond, lo: rlo, hi: rhi });
      else { w.lo = Math.min(w.lo, rlo); w.hi = Math.max(w.hi, rhi); }
      if (rhi <= 100) m.top = Math.max(m.top, rhi);
    }
  }
  return groups.filter((g) => g.mons.size).map((g) => ({ label: g.label, mons: [...g.mons.values()].sort((a, b) => b.top - a.top || a.sp.localeCompare(b.sp)) }));
}
const TIMELIKE = /^(time|season)-/;
function mergeWays(ways) {
  const out = [], byKey = new Map();
  for (const w of ways) {
    if (!TIMELIKE.test(w.cond)) { out.push({ ...w, conds: [w.cond] }); continue; }
    const k = w.method + "|" + w.lo + "|" + w.hi, hit = byKey.get(k);
    if (hit) hit.conds.push(w.cond);
    else { const x = { ...w, conds: [w.cond] }; byKey.set(k, x); out.push(x); }
  }
  return out;
}
function wayHTML(w, norates) {
  const conds = (w.conds || [w.cond]).map((c) => condLabel(c, w.method)).filter(Boolean).join(", ");
  const label = [methodLabel(w.method), conds].filter(Boolean).join(" · ");
  const show = !norates && !ONE_TIME.test(w.method) && w.hi > 0 && w.hi <= 100;
  const rate = show ? (w.lo === w.hi ? w.hi + "%" : w.lo + "–" + w.hi + "%") : "";
  return `<li class="way">${label}${rate ? ` <b>${rate}</b>` : ""}</li>`;
}
function monsHTML(n, d) {
  const groups = encountersOf(n, d);
  if (!groups.length) return unpopulated(n) ? "" : `<p class="note">No wild Pokémon recorded here.</p>`;
  return `<h3 class="eyebrow" id="mons-h">Pokémon here</h3>` + groups.map((g) =>
    `<div class="mon-group"><h4>${g.label}</h4><ul class="mon-list">` + g.mons.map((m) => {
      const src = d.sprites[m.sp] || SPRITES[m.sp] || "";
      const lv = m.lo ? (m.hi && m.hi !== m.lo ? `Lv. ${m.lo}–${m.hi}` : `Lv. ${m.lo}`) : "";
      const ways = [...m.ways.values()].sort((a, b) => (b.hi <= 100 ? b.hi : 0) - (a.hi <= 100 ? a.hi : 0));
      return `<li class="mon">${src ? `<img src="${src}" alt="" width="40" height="40" decoding="async">` : `<span class="mon-blank" aria-hidden="true"></span>`}`
        + `<div class="mon-body"><div class="mon-top"><b>${monName(m.sp)}</b>${lv ? `<small>${lv}</small>` : ""}</div>`
        + `<ul class="ways">${mergeWays(ways).map((w) => wayHTML(w, d.norates)).join("")}</ul></div></li>`;
    }).join("") + `</ul></div>`).join("") + (d.norates ? `<p class="note">This game's data has no encounter rates.</p>` : "");
}
// The panel renders at once with an empty slot; the list fills in once this game's file is loaded.
function encounterHTML(n) { return `<section class="mons" id="mons" aria-labelledby="mons-h" aria-busy="true"></section>`; }
function fillEncounters(n) {
  const box = document.getElementById("mons"), gid = activeGame, key = n.key;
  if (!box) return;
  const put = (d) => {
    if (state.selected !== key || activeGame !== gid || !box.isConnected) return;
    const html = monsHTML(n, d);
    if (!html) { box.remove(); return; }
    box.innerHTML = html; box.removeAttribute("aria-busy");
  };
  if (ENC_DATA.has(gid)) { put(ENC_DATA.get(gid)); return; }
  // a skeleton only when loading is slow enough to notice, so a fast load doesn't flash
  const slow = setTimeout(() => {
    if (box.isConnected && box.hasAttribute("aria-busy")) box.innerHTML = `<h3 class="eyebrow">Pokémon here</h3><div class="mon-skel" aria-hidden="true"><span></span><span></span><span></span></div><span class="sr-only">Loading Pokémon</span>`;
  }, 150);
  loadEncounters(gid).then(put, () => {
    if (!box.isConnected || state.selected !== key) return;
    box.removeAttribute("aria-busy");
    box.innerHTML = `<div class="unpop" role="note"><div><b>Couldn't load Pokémon</b><span>Check your connection and try again.</span></div></div><button class="btn" type="button">Try again</button>`;
    box.querySelector("button").onclick = () => { box.setAttribute("aria-busy", "true"); box.innerHTML = ""; fillEncounters(n); };
  }).finally(() => clearTimeout(slow));
}
const UNPOP = {};
// every list name the place covers has no route rows and no known encounters (export-unpopulated.py)
const unpopulated = (n) => { if (n.offList) return true; const u = UNPOP[G.id]; if (!u) return false; const set = u._set || (u._set = new Set(u.map(norm))); return n.names.length > 0 && n.names.every(x => set.has(norm(x))); };

const GAMES = {
  "red-blue": { name: "Red / Blue", gen: 1, list: "RED_BLUE", regions: ["kanto"], sample: "kanto" },
  "yellow": { name: "Yellow", gen: 1, list: "YELLOW", regions: ["kanto"], sample: "kanto" },
  "gold-silver": { name: "Gold / Silver", gen: 2, list: "GOLD_SILVER", regions: ["johto", "kanto"], sample: "johto" },
  "crystal": { name: "Crystal", gen: 2, list: "CRYSTAL", regions: ["johto", "kanto"], sample: "johto" },
  "ruby-sapphire": { name: "Ruby / Sapphire", gen: 3, list: "RUBY_SAPPHIRE", regions: ["hoenn"], sample: "hoenn" },
  "emerald": { name: "Emerald", gen: 3, list: "EMERALD", regions: ["hoenn"], sample: "hoenn" },
  "firered-leafgreen": { name: "FireRed / LeafGreen", gen: 3, list: "FIRERED_LEAFGREEN", regions: ["kanto"], sample: "kanto" },
  "diamond-pearl": { name: "Diamond / Pearl", gen: 4, list: "DIAMOND_PEARL", regions: ["sinnoh"], sample: "dp" },
  "platinum": { name: "Platinum", gen: 4, list: "PLATINUM", regions: ["sinnoh"], sample: "pt" },
  "heartgold-soulsilver": { name: "HeartGold / SoulSilver", gen: 4, list: "HEARTGOLD_SOULSILVER", regions: ["johto", "kanto"], sample: "johto" },
  "black-white": { name: "Black / White", gen: 5, list: "BLACK_WHITE", regions: ["unova"], sample: "bw" },
  "black-2-white-2": { name: "Black 2 / White 2", gen: 5, list: "BLACK_2_WHITE_2", regions: ["unova"], sample: "b2w2" },
  "x-y": { name: "X / Y", gen: 6, list: "X_Y", regions: ["kalos"], sample: "xy" },
  "heart-and-soul": { name: "Heart & Soul", gen: 4, list: "HEART_AND_SOUL", regions: ["johto","kanto"], sample: "johto", base: "heartgold-soulsilver", hack: true },
  "renegade-platinum": { name: "Renegade Platinum", gen: 4, list: "RENEGADE_PLATINUM", regions: ["sinnoh"], sample: "pt", base: "platinum", hack: true },
  "emerald-kaizo": { name: "Emerald Kaizo", gen: 3, list: "EMERALD_KAIZO", regions: ["hoenn"], sample: "hoenn", base: "emerald", hack: true },
  // an Emerald hack: Gen 8 battle mechanics, but Emerald's Hoenn and Town Map
  "run-and-bun": { name: "Run & Bun", gen: 3, list: "RUN_AND_BUN", regions: ["hoenn"], sample: "hoenn", base: "emerald", hack: true },
  "bb2-vw2-redux": { name: "Blaze Black 2 / Volt White 2 Redux", gen: 5, list: "BB2_VW2_REDUX", regions: ["unova"], sample: "b2w2", base: "black-2-white-2", hack: true },
  "unbound": { name: "Unbound", gen: 3, list: "UNBOUND", regions: ["borrius"], sample: "unbound", hack: true },
  "sun-moon": { name: "Sun / Moon", gen: 7, list: "SUN_MOON", regions: ["melemele", "akala", "ulaula", "poni"], sample: "sm" },
  "ultra-sun-ultra-moon": { name: "Ultra Sun / Ultra Moon", gen: 7, list: "ULTRA_SUN_ULTRA_MOON", regions: ["melemele", "akala", "ulaula", "poni"], sample: "sm" },
  "omega-ruby-alpha-sapphire": { name: "Omega Ruby / Alpha Sapphire", gen: 6, list: "OMEGA_RUBY_ALPHA_SAPPHIRE", regions: ["hoenn"], sample: "oras" },
};

// Example runs: [location, species, level, outcome if not caught]. In the app these come from route_progress.
const SAMPLES = {
  kanto: [["Route 1","Pidgey",3],["Route 2 (West)","Rattata",4],["Viridian Forest","Pikachu",5],["Route 3","Spearow",8],["Mt. Moon","Paras",9],["Route 4","Sandshrew",10],["Route 24","Abra",10],["Route 25","Bellsprout",12,"Fainted"]],
  johto: [["Route 29","Sentret",3],["Route 30","Hoothoot",4],["Route 31","Bellsprout",5],["Sprout Tower","Gastly",5],["Route 32","Mareep",6],["Ruins of Alph","Natu",7],["Union Cave","Geodude",7],["Route 33","Hoppip",6],["Slowpoke Well","Slowpoke",9],["Ilex Forest","Oddish",7],["Route 34","Drowzee",11,"Fled"]],
  hoenn: [["Route 101","Zigzagoon",2],["Route 103","Poochyena",3],["Route 103 (West)","Poochyena",3],["Route 102","Ralts",4],["Route 104","Taillow",5],["Petalburg Woods","Shroomish",5],["Route 116","Nincada",6],["Rusturf Tunnel","Whismur",6],["Route 105","Wingull",10,"Fled"],["Granite Cave","Makuhita",9]],
  pt: [["Route 201","Starly",3],["Route 202","Shinx",4],["Route 203","Kricketot",5],["Oreburgh Gate","Zubat",7],["Oreburgh Mine","Geodude",9],["Route 204 (south)","Budew",6],["Ravaged Path","Psyduck",12,"Fainted"],["Route 204 (north)","Wurmple",7],["Valley Windworks","Shellos",13],["Route 205 (south)","Pachirisu",12],["Eterna Forest","Hoothoot",13],["Route 205 (east)","Bidoof",13,"Fled"],["Old Chateau","Gastly",16],["Route 206","Ponyta",17],["Route 207","Machop",18],["Mt. Coronet (south)","Bronzor",18]],
  dp: [["Route 201","Starly",3],["Route 202","Shinx",4],["Route 204","Budew",5],["Ravaged Path","Zubat",6,"Fainted"],["Route 203","Kricketot",6],["Oreburgh Gate","Geodude",7],["Route 207","Machop",8],["Oreburgh Mine","Onix",9]],
  bw: [["Route 1","Lillipup",3],["Route 2","Purrloin",4],["The Dreamyard","Munna",8],["Route 3","Blitzle",9],["Wellspring Cave","Roggenrola",10],["Pinwheel Forest","Sewaddle",11],["Route 4","Sandile",15],["Desert Resort","Darumaka",18,"Fainted"]],
  oras: [["Route 101","Zigzagoon",2],["Route 103","Poochyena",3],["Route 102","Ralts",4],["Route 104","Taillow",5],["Petalburg Woods","Shroomish",5],["Route 116","Nincada",6],["Rusturf Tunnel","Whismur",6],["Route 105","Wingull",10,"Fled"],["Granite Cave","Makuhita",9]],
  unbound: [["Route 1","Snorunt",null],["Icicle Cave","Zubat",null],["Route 2","Pikipek",null],["Dresco Town","Tentacool",null,"Fainted"],["Route 3","Wingull",null],["Flower Paradise","Cutiefly",null],["Grim Woods","Caterpie",null,"Fled"],["Route 4","Starly",null],["Cinder Volcano","Woobat",null]],
  sm: [["Route 1 (Hau'oli Outskirts)","Yungoos",3],["Route 1","Pikipek",3],["Route 2","Grubbin",6],["Hau'oli Cemetery","Zubat",7],["Verdant Cavern","Rattata",9],["Route 3","Cutiefly",10],["Melemele Meadow","Rockruff",10,"Fainted"],["Kala'e Bay","Wingull",11],["Ten Carat Hill","Pichu",12,"Fled"]],
  xy: [["Route 2","Fletchling",3],["Santalune Forest","Scatterbug",4],["Route 3","Pidgey",5],["Route 4","Flabebe",6],["Route 5","Pancham",9],["Route 7 (East)","Bunnelby",12,"Fainted"],["Route 6","Honedge",13],["Parfum Palace","Litleo",14],["Route 7 (West)","Skiddo",15,"Fled"]],
  b2w2: [["Route 19","Purrloin",3],["Route 20","Sewaddle",5],["Floccesy Ranch","Mareep",6],["Virbank Complex","Magnemite",12],["Castelia Sewers","Rattata",14],["Route 4","Sandile",16],["Desert Resort","Darumaka",19],["Relic Castle","Yamask",20],["Lostlorn Forest","Cottonee",22,"Fled"]],
};

// ---------- Region layouts (grid units = Town Map cells; placements approximate) ----------
const R = (name, lines, o = {}) => ({ name, type: "route", lines, ...o });
const T = (name, x, y, w, h, kind, o = {}) => ({ name, type: "town", x, y, w, h, kind, ...o });
const S = (name, x, y, kind, o = {}) => ({ name, type: "spot", x, y, kind, ...o });

// Coordinates are in Town Map tiles (8px cells of the in-game map), tile edges: cell (x,y) spans x..x+1.
// Sources: Kanto RBY Town Map, Johto GSC Town Map (+HGSS west extension, schematic), Hoenn RSE Town Map,
// Sinnoh DPPt Town Map, Unova B2W2 Town Map (BW map for BW-only spots). Positions come from Bulbapedia's
// per-location highlight images unless listed in `approx`.
const K = 2;
const P = (p) => [+(p[0] * K).toFixed(2), +(p[1] * K).toFixed(2)];
const TB = (name, x0, y0, x1, y1, kind, o = {}) => T(name, x0 * K, y0 * K, (x1 - x0) * K, (y1 - y0) * K, kind, o);
const TC = (name, cx, cy, kind, o = {}) => TB(name, cx - 0.45, cy - 0.45, cx + 0.45, cy + 0.45, kind, o);
const RT = (name, lines, o = {}) => R(name, lines.map(l => l.map(P)), o);
const SP = (name, x, y, kind, o = {}) => { const q = P([x, y]); const r = { ...o }; if (o.stub) r.stub = o.stub.map(l => l.map(P)); if (o.passage) r.passage = o.passage.map(l => l.map(P)); return S(name, q[0], q[1], kind, r); };
const VB = (x, y, w, h) => ({ x: x * K, y: y * K, w: w * K, h: h * K });
const Z = (t, x, y, w, h) => ({ t, x: x * K, y: y * K, w: w * K, h: h * K });
const LB = (x, y, text, needs) => ({ x: x * K, y: y * K, text, needs });

const MR = (rows) => rows.map(r => r.replace(/[=ToC]/g, "#").replace(/w/g, "~"));


// shorten a polyline's ends by ra / rb tiles so it meets node edges instead of centres
const cut = (pts, ra = 0.45, rb = 0.45) => {
  const mv = (p, q, r) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [+(p[0] + (q[0] - p[0]) * r / d).toFixed(2), +(p[1] + (q[1] - p[1]) * r / d).toFixed(2)]; };
  const o = pts.slice(); o[0] = mv(o[0], o[1], ra); o[o.length - 1] = mv(o[o.length - 1], o[o.length - 2], rb); return o;
};

const LAYOUTS = {
  kanto: {
    name: "Kanto", source: "Red/Blue Town Map", vb: VB(-0.5, -0.5, 28.5, 18),
    mask: { x: 0, y: 0, rows: MR([
      "############===#~~~~",
      "############=#####~~",
      "##=####==========##~",
      "##=#====####=###=##~",
      "##=#=#######=###=#~~",
      "##=#=#===========~~~",
      "##=#=#=#####=###=~~~",
      "##=#=#=#####=###=~~~",
      "##===#=~~~##=###=~~~",
      "####=#=#~~~#=====#~~",
      "#~~#=#=#~~~#####=#~~",
      "~~~#=#~~~~~~#====~~~",
      "~~~#~~~~~####=##~~~~",
      "~~~~~~~=======##~~~~",
      "~~~#~#~~##~#~~~~~~~~",
      "~~~##~~#~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~",
    ]) },
    zones: [],
    labels: [LB(21, 0.75, "SEVII ISLANDS", ["One Island", "Four Island", "Sevii Islands"])],
    approx: ["Diglett's Cave", "Cerulean Cave", "Power Plant", "S.S. Anne", "Safari Zone", "Pokémon Mansion", "Underground Path (Routes 7-8)", "Sevii Islands"],
    locs: [
      TC("Indigo Plateau", 2.5, 2.5, "League", { landmark: true }),
      TC("Pewter City", 4.5, 3.5, "City", { subs: ["Pewter Museum of Science"] }),
      TC("Viridian City", 4.5, 8.5, "City"),
      TC("Pallet Town", 4.5, 11.5, "Town", { subs: ["Professor Oak's Lab", "Oak's Lab"] }),
      TC("Cinnabar Island", 4.5, 15.5, "Town", { subs: ["Pokémon Lab"] }),
      TC("Cerulean City", 12.5, 2.5, "City"),
      TC("Celadon City", 9.5, 5.5, "City", { subs: ["Rocket Hideout"] }),
      TC("Saffron City", 12.5, 5.5, "City", { subs: ["Silph Co.", "Fighting Dojo"] }),
      TC("Lavender Town", 16.5, 5.5, "Town", { subs: ["Pokémon Tower"] }),
      TC("Vermilion City", 12.5, 9.5, "City", { subs: ["S.S. Aqua"] }),
      TC("Fuchsia City", 10.5, 13.5, "City"),
      RT("Route 1", [[[4.5, 11.5], [4.5, 8.5]]]),
      RT("Route 22", [[[4.5, 8.5], [2.5, 8.5]]]),
      RT("Route 23", [[[2.5, 8.5], [2.5, 4.9]]], { landmark: true }),
      SP("Victory Road", 2.5, 3.95, "Cave", { landmark: true, passage: [[[2.5, 4.9], [2.5, 2.95]]] }),
      RT("Route 2 (West)", [[[4.5, 8.5], [4.5, 4.9]]], { alt: ["Route 2"] }),
      SP("Viridian Forest", 4.5, 4.4, "Forest"),
      RT("Route 2 (East)", [[[4.5, 7.6], [5.1, 7.6], [5.1, 5.6]]], { alt: ["Route 2"] }),
      SP("Diglett's Cave", 5.5, 4.6, "Cave", { stub: [[[5.1, 5.6], [5.3, 5.0]]] }),
      RT("Route 3", [[[4.5, 3.5], [7.5, 3.5], [7.5, 2.5], [7.9, 2.5]]]),
      SP("Mt. Moon", 8.5, 2.5, "Cave"),
      RT("Route 4", [[[9.1, 2.5], [12.5, 2.5]]]),
      RT("Route 24", [[[12.5, 2.5], [12.5, 0.5]]]),
      RT("Route 25", [[[12.5, 0.5], [15, 0.5]]]),
      SP("Cerulean Cave", 11.3, 1.4, "Cave", { games: ["red-blue", "yellow", "firered-leafgreen", "heartgold-soulsilver"], stubWater: true, stub: [[[12.1, 2.2], [11.6, 1.7]]] }),
      RT("Route 5", [[[12.5, 2.5], [12.5, 5.5]]]),
      RT("Route 6", [[[12.5, 5.5], [12.5, 9.5]]]),
      SP("S.S. Anne", 11.5, 10.6, "Landmark", { games: ["red-blue", "yellow", "firered-leafgreen"], stubWater: true, stub: [[[12.2, 9.9], [11.8, 10.3]]] }),
      RT("Route 9", [[[12.5, 2.5], [16.5, 2.5]]]),
      RT("Route 10 (North)", [[[16.5, 2.5], [16.5, 2.9]]], { alt: ["Route 10"] }),
      SP("Rock Tunnel", 16.5, 3.5, "Cave"),
      RT("Route 10 (South)", [[[16.5, 4.1], [16.5, 5.5]]], { alt: ["Route 10"] }),
      SP("Power Plant", 17.6, 3.0, "Landmark", { stubWater: true, stub: [[[16.5, 2.7], [17.2, 2.9]]] }),
      RT("Route 8", [[[16.5, 5.5], [12.5, 5.5]]]),
      RT("Route 7", [[[12.5, 5.5], [9.5, 5.5]]]),
      SP("Underground Path (Routes 7-8)", 11.1, 6.6, "Cave", { games: ["red-blue", "yellow", "firered-leafgreen"], stub: [[[11, 5.5], [11.1, 6.2]], [[11.5, 6.6], [14.5, 6.6], [14.5, 5.5]]] }),
      RT("Route 16", [[[9.5, 5.5], [6.5, 5.5]]]),
      RT("Route 17", [[[6.5, 5.5], [6.5, 13.5]]]),
      RT("Route 18", [[[6.5, 13.5], [10.5, 13.5]]]),
      SP("Safari Zone", 10.5, 12.3, "Area", { games: ["red-blue", "yellow", "firered-leafgreen", "heart-and-soul"], alt: ["Kanto Safari Zone"], stub: [[[10.5, 13.1], [10.5, 12.7]]] }),
      RT("Route 15", [[[10.5, 13.5], [13.5, 13.5]]]),
      RT("Route 14", [[[13.5, 13.5], [13.5, 11.5]]]),
      RT("Route 13", [[[13.5, 11.5], [16.5, 11.5]]]),
      RT("Route 12", [[[16.5, 5.5], [16.5, 11.5]]]),
      RT("Route 11", [[[12.5, 9.5], [16.5, 9.5]]]),
      RT("Route 19", [[[10.5, 13.5], [10.5, 15.5]]], { water: true }),
      RT("Route 20 (East)", [[[10.5, 15.5], [8.0, 15.5]]], { water: true, alt: ["Route 20"] }),
      SP("Seafoam Islands", 7.5, 15.5, "Cave"),
      RT("Route 20 (West)", [[[7.0, 15.5], [4.5, 15.5]]], { water: true, alt: ["Route 20"] }),
      SP("Pokémon Mansion", 3.4, 15.0, "Landmark", { games: ["red-blue", "yellow", "firered-leafgreen"], stub: [[[4.1, 15.3], [3.7, 15.1]]] }),
      RT("Route 21", [[[4.5, 15.5], [4.5, 11.5]]], { water: true }),
      // Sevii Islands: separate screens in FireRed/LeafGreen, shown here as a schematic inset.
      SP("Sevii Islands", 26.6, 0.9, "Area", { games: ["firered-leafgreen"] }),
      TC("One Island", 22, 2.2, "Town", { games: ["firered-leafgreen"] }), TC("Two Island", 25.2, 2.6, "Town", { games: ["firered-leafgreen"] }), TC("Three Island", 22.6, 4.6, "Town", { games: ["firered-leafgreen"] }),
      TC("Four Island", 22, 7.6, "Town", { games: ["firered-leafgreen"] }), TC("Five Island", 25.2, 8.2, "Town", { games: ["firered-leafgreen"] }),
      TC("Six Island", 22, 11.2, "Town", { games: ["firered-leafgreen"] }), TC("Seven Island", 25.6, 11.8, "Town", { games: ["firered-leafgreen"] }),
    ],
  },

  johto: {
    name: "Johto", source: "Gold/Silver Town Map (HGSS west area schematic)", vb: VB(-3.5, -0.5, 26, 16),
    mask: { x: 0, y: 0, rows: MR([
      "^^^^^^########^^^^^^^^",
      "^^^^^^#####~o~#^^^^^^^",
      "^^^^^#######=#^o^^^^o^",
      "^^^====T=o==T==T^^##=^",
      "^##=###=#^^##^^=^^##o#",
      "##=T#o===T==##^=^^##=#",
      "~~~~#=#^^=^=##^=^o====",
      "~~~~~=#^o=^=##==^^##=#",
      "~~~~~=##^=#=##=^####=~",
      "#~o~~T###=#=##=#####=~",
      "#T~~~=###=~T====T=o==~",
      "#~~~~=###=~~####~~~~#~",
      "~~~~#=###=~~~#~~~~~~~~",
      "~~~~~==T=o~~~~~~~~~~~~",
      "~~~~~####~~~~~~~~~~~~~",
    ]) },
    zones: [],
    labels: [],
    offmap: { "faraway island": "Reached by boat from the Olivine docks", "southern island": "Reached by boat from the Olivine docks", "birth island": "Reached by boat from the Olivine docks", "melemele isle": "An Alola area Heart & Soul adds, not on the Johto map", "melemele sea": "An Alola area Heart & Soul adds, not on the Johto map", "akala isle": "An Alola area Heart & Soul adds, not on the Johto map", "akala forest": "An Alola area Heart & Soul adds, not on the Johto map", "akala cave": "An Alola area Heart & Soul adds, not on the Johto map", "ula ula isle": "An Alola area Heart & Soul adds, not on the Johto map", "ula ula cave": "An Alola area Heart & Soul adds, not on the Johto map", "ula ula cave 2": "An Alola area Heart & Soul adds, not on the Johto map", "poni isle": "An Alola area Heart & Soul adds, not on the Johto map", "poni cave": "An Alola area Heart & Soul adds, not on the Johto map", "snowswept cavern": "Added by Heart & Soul; the walkthrough doesn't say where it is", "new sinjoh": "Part of the Sinjoh area Heart & Soul adds, not on the Johto map", "route 49": "Part of the Sinjoh area Heart & Soul adds, not on the Johto map", "route 50": "Part of the Sinjoh area Heart & Soul adds, not on the Johto map", "sinjoh ruins": "Reached through a story event, not on the Johto map" },
    approx: ["Trainer Hill", "Dark Cave", "Mr. Pokémon's House", "Sprout Tower", "Burned Tower", "Bellchime Trail", "Tin Tower", "Olivine Lighthouse", "Pokéathlon Dome", "Slowpoke Well", "Ice Path", "Dragon's Den", "Cliff Edge Gate", "Route 47", "Cliff Cave", "Embedded Tower", "Route 48", "Safari Zone Gate", "Safari Zone", "Frontier Access", "Battle Frontier"],
    locs: [
      TC("New Bark Town", 16.5, 10.5, "Town", { subs: ["Professor Elm's Lab"] }),
      TC("Cherrygrove City", 11.5, 10.5, "City"),
      TC("Violet City", 9.5, 5.5, "City"),
      TC("Azalea Town", 7.5, 13.5, "Town"),
      TC("Goldenrod City", 5.5, 9.5, "City", { subs: ["Goldenrod Radio Tower", "Goldenrod Underground", "Goldenrod Tunnel"] }),
      TC("Ecruteak City", 7.5, 3.5, "City", { subs: ["Ecruteak Dance Theater"] }),
      TC("Olivine City", 3.5, 5.5, "City"),
      TC("Cianwood City", 1.5, 10.5, "City"),
      TC("Mahogany Town", 12.5, 3.5, "Town", { subs: ["Rocket Hideout", "Team Rocket HQ"] }),
      TC("Blackthorn City", 15.5, 3.5, "City"),
      RT("Route 29", [[[16.5, 10.5], [11.5, 10.5]]]),
      RT("Route 46", [[[14.5, 10.5], [14.5, 7.5]]]),
      RT("Route 45", [[[14.5, 7.5], [15.5, 7.5], [15.5, 3.5]]]),
      RT("Route 30", [[[11.5, 10.5], [11.5, 5.5]]]),
      RT("Route 31", [[[11.5, 5.5], [9.5, 5.5]]]),
      SP("Dark Cave", 12.5, 5.5, "Cave", { stub: [[[11.6, 5.5], [12.1, 5.5]]] }),
      SP("Mr. Pokémon's House", 12.4, 6.9, "Landmark", { stub: [[[11.6, 7.2], [12, 7]]] }),
      SP("Sprout Tower", 8.5, 4.5, "Landmark", { stub: [[[9.2, 5.2], [8.8, 4.8]]] }),
      RT("Route 32", [[[9.5, 5.5], [9.5, 12.9]]]),
      SP("Ruins of Alph", 8.5, 7.5, "Landmark", { stub: [[[9.5, 7.5], [8.9, 7.5]]] }),
      SP("Union Cave", 9.5, 13.5, "Cave"),
      RT("Route 33", [[[8.9, 13.5], [7.5, 13.5]]]),
      SP("Slowpoke Well", 7.5, 14.6, "Cave", { stub: [[[7.5, 13.9], [7.5, 14.2]]] }),
      SP("Ilex Forest", 6.5, 13.5, "Forest"),
      RT("Route 34", [[[5.5, 9.5], [5.5, 13.5], [6.1, 13.5]]]),
      RT("Route 35", [[[5.5, 9.5], [5.5, 6.1]]]),
      SP("National Park", 5.5, 5.5, "Area"),
      SP("Pokéathlon Dome", 6.5, 7.5, "Landmark", { games: ["heartgold-soulsilver"], stub: [[[5.5, 7.5], [6.1, 7.5]]] }),
      RT("Route 36", [[[6.1, 5.5], [9.5, 5.5]]]),
      RT("Route 37", [[[7.5, 5.5], [7.5, 3.5]]]),
      SP("Burned Tower", 6.5, 2.5, "Landmark", { stub: [[[7.1, 3.1], [6.8, 2.8]]] }),
      SP("Bellchime Trail", 8.5, 2.5, "Area", { games: ["heartgold-soulsilver"], stub: [[[7.9, 3.1], [8.2, 2.8]]] }),
      SP("Tin Tower", 8.5, 1.3, "Landmark", { alt: ["Tin Tower (1F)", "Bell Tower"], stub: [[[8.5, 2.1], [8.5, 1.7]]] }),
      RT("Route 38", [[[7.5, 3.5], [3.5, 3.5]]]),
      RT("Route 39", [[[3.5, 3.5], [3.5, 5.5]]]),
      SP("Olivine Lighthouse", 4.5, 6.5, "Landmark", { stub: [[[3.9, 5.9], [4.2, 6.2]]] }),
      RT("Route 40", [[[3.5, 5.5], [2.5, 5.5], [2.5, 8.6]]], { water: true }),
      SP("Frontier Access", 1.5, 5.5, "Area", { games: ["heartgold-soulsilver"], stub: [[[2.5, 5.5], [1.9, 5.5]]] }),
      SP("Battle Frontier", 1.5, 4.3, "Landmark", { games: ["heartgold-soulsilver"], stub: [[[1.5, 5.1], [1.5, 4.7]]] }),
      SP("Trainer Hill", 2.5, 4.3, "Landmark", { games: ["heart-and-soul"], stub: [[[2.5, 5.5], [2.5, 4.7]]] }),
      SP("Whirl Islands", 2.5, 9.2, "Cave"),
      RT("Route 41", [[[2.5, 9.8], [2.5, 10.5], [1.5, 10.5]]], { water: true }),
      SP("Cliff Edge Gate", 0.5, 10.5, "Area", { games: ["heartgold-soulsilver"] }),
      RT("Route 47", [[[0.1, 10.5], [-2.1, 10.5]]], { games: ["heartgold-soulsilver"] }),
      SP("Cliff Cave", -0.9, 11.6, "Cave", { games: ["heartgold-soulsilver"], stub: [[[-0.9, 10.5], [-0.9, 11.2]]] }),
      SP("Embedded Tower", -2.7, 10.5, "Landmark", { games: ["heartgold-soulsilver"] }),
      RT("Route 48", [[[-1.6, 10.5], [-1.6, 5.9]]], { games: ["heartgold-soulsilver"] }),
      SP("Safari Zone Gate", -1.6, 5.4, "Area", { games: ["heartgold-soulsilver"] }),
      SP("Safari Zone", -1.6, 4.1, "Area", { games: ["heartgold-soulsilver"], stub: [[[-1.6, 4.9], [-1.6, 4.5]]] }),
      RT("Route 42", [[[7.5, 3.5], [8.9, 3.5]], [[10.1, 3.5], [12.5, 3.5]]]),
      SP("Mt. Mortar", 9.5, 3.5, "Cave"),
      RT("Route 43", [[[12.5, 3.5], [12.5, 2.0]]]),
      SP("Lake of Rage", 12.5, 1.4, "Lake", { lake: true }),
      RT("Route 44", [[[12.5, 3.5], [13.9, 3.5]]]),
      SP("Ice Path", 14.5, 3.5, "Cave", { stub: [[[14.9, 3.5], [15.1, 3.5]]] }),
      SP("Dragon's Den", 15.5, 2.3, "Cave", { stub: [[[15.5, 3.1], [15.5, 2.7]]] }),
      RT("Route 27", [[[16.5, 10.5], [20.5, 10.5]]]),
      SP("Tohjo Falls", 18.5, 10.5, "Cave", { landmark: true }),
      RT("Route 26", [[[20.5, 10.5], [20.5, 6.5]]]),
      RT("Route 28", [[[20.5, 6.5], [18.1, 6.5]]]),
      RT("Route 22", [[[20.5, 6.5], [21.6, 6.5]]], { landmark: true }),
      SP("Victory Road", 20.5, 4.6, "Cave", { prefer: true, landmark: true, passage: [[[20.5, 6.5], [20.5, 2.95]]] }),
      TC("Indigo Plateau", 20.5, 2.5, "League", { prefer: true, landmark: true }),
      SP("Mt. Silver", 17.5, 6.5, "Cave"),
    ],
  },

  hoenn: {
    name: "Hoenn", source: "Ruby/Sapphire/Emerald Town Map",
    offmap: { "Terra Cave": "Its entrance moves to a different route each time", "Marine Cave": "Its entrance moves to a different route each time" },
    vb: VB(-0.5, 0.5, 30, 18),
    mask: { x: 0, y: 0, rows: MR([
      "~~~~~###~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~######~~~#~~~~~~~~~~~~~~~~~~",
      "~~==~=====##=C=###~~~~~~~~~~~~~~",
      "~#=######=##=#=####~~~~~~~~~~~~~",
      "~==######=##=#=#####~~~~~~~~~~~~",
      "~=####~===##=#=====CCwwwwww~~~~~",
      "~=#######=##=####=###wwwwww~~~~~",
      "#C====###=##=#######~wwwwCC~~~~~",
      "#C###~===CC=======##~w#wwww~~~~~",
      "#=#######=#######~##~#C#www##~~~",
      "~=###=====######~~~~~w#wwww#C~~~",
      "~wC==~###=~###~~~~#~~#~~www#C~~~",
      "~w~##=###Cwwwwwwww~wwwwwwww~###~",
      "~w~##~###C#~~~~~~~#~~~~~~~~~~##~",
      "~w~~#####w~~~~~~~~##~~~#~##~~~~~",
      "~www~##~~w~~~~~~~~~###~~~##~~~~~",
      "~##~wwwwww~~~#~~~~~~~~~~~~~~#~~~",
      "~~####~~~##~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~#~~~~~~~~~~~~~~~~~~~~~",
    ]) },
    zones: [],
    labels: [],
    approx: ["Meteor Falls", "Mt. Chimney", "Team Magma Hideout", "Mirage Tower", "Cave of Origin", "Battle Tower", "Weather Institute", "Scorched Slab", "Ancient Tomb", "Altering Cave"],
    locs: [
      TC("Littleroot Town", 5.5, 13.5, "Town"),
      TC("Oldale Town", 5.5, 11.5, "Town"),
      TC("Petalburg City", 2.5, 11.5, "City"),
      TB("Rustboro City", 1.05, 7.05, 1.95, 8.95, "City", { subs: ["Devon Corporation"] }),
      TC("Dewford Town", 3.5, 16.5, "Town"),
      TB("Slateport City", 9.05, 12.05, 9.95, 13.95, "City", { subs: ["Oceanic Museum", "S.S. Tidal", "Slateport Harbor", "Contest Spectacular Hall"] }),
      TB("Mauville City", 9.05, 8.05, 10.95, 8.95, "City", { subs: ["Mauville Hills"] }),
      TC("Verdanturf Town", 5.5, 8.5, "Town"),
      TC("Fallarbor Town", 4.5, 2.5, "Town"),
      TC("Lavaridge Town", 6.5, 5.5, "Town"),
      TC("Fortree City", 13.5, 2.5, "City"),
      TB("Lilycove City", 19.05, 5.05, 20.95, 5.95, "City"),
      TB("Mossdeep City", 25.05, 7.05, 26.95, 7.95, "City", { subs: ["Space Center"] }),
      TC("Sootopolis City", 22.5, 9.5, "City"),
      TC("Pacifidlog Town", 18.5, 12.5, "Town"),
      TB("Ever Grande City", 28.05, 10.05, 28.95, 11.95, "City", { subs: ["The Pokémon League"] }),
      RT("Route 101", [[[5.5, 13.5], [5.5, 11.5]]]),
      RT("Route 102", [[[5.5, 11.5], [2.5, 11.5]]]),
      RT("Route 103", [[[5.5, 11.5], [5.5, 10.5], [9.5, 10.5]]], { alt: ["Route 103 (West)"] }),
      SP("Altering Cave", 7.5, 9.5, "Cave", { games: ["emerald"], stub: [[[7.5, 10.4], [7.5, 9.9]]] }),
      RT("Route 104", [[[2.5, 11.5], [1.5, 11.5], [1.5, 10.9]], [[1.5, 10.1], [1.5, 8.9]]]),
      SP("Petalburg Woods", 1.5, 10.5, "Forest"),
      RT("Route 105", [[[1.5, 11.5], [1.5, 15.5]]], { water: true }),
      SP("Island Cave", 0.5, 13.5, "Cave", { island: true }),
      RT("Route 106", [[[1.5, 15.5], [2.1, 15.5]], [[2.9, 15.5], [3.5, 15.5], [3.5, 16.5]]], { water: true }),
      SP("Granite Cave", 2.5, 15.5, "Cave"),
      RT("Route 107", [[[3.5, 16.5], [6.1, 16.5]]], { water: true }),
      SP("Abandoned Ship", 6.5, 16.5, "Landmark", { games: ["ruby-sapphire", "emerald"] }),
      SP("Sea Mauville", 6.5, 16.5, "Landmark", { games: ["omega-ruby-alpha-sapphire"] }),
      RT("Route 108", [[[6.9, 16.5], [9.5, 16.5]]], { water: true }),
      RT("Route 109", [[[9.5, 16.5], [9.5, 13.9]]], { water: true }),
      RT("Route 110", [[[9.5, 12.1], [9.5, 11.9]], [[9.5, 11.1], [9.5, 8.9]]]),
      SP("Trick House", 9.5, 11.5, "Landmark"),
      SP("New Mauville", 10.5, 10.2, "Landmark", { stub: [[[9.6, 10.2], [10.1, 10.2]]] }),
      RT("Route 117", [[[9.1, 8.5], [5.5, 8.5]]]),
      SP("Rusturf Tunnel", 5.5, 7.4, "Cave", { stub: [[[5.5, 8.1], [5.5, 7.8]]] }),
      RT("Route 116", [[[1.9, 7.5], [5.1, 7.4]]]),
      RT("Route 115", [[[1.5, 7.1], [1.5, 2.9]]]),
      SP("Meteor Falls", 1.5, 2.4, "Cave"),
      RT("Route 114", [[[1.9, 2.5], [4.5, 2.5]]]),
      SP("Desert Underpass", 4.5, 1.4, "Cave", { games: ["emerald"], stub: [[[4.5, 2.1], [4.5, 1.8]]] }),
      RT("Route 113", [[[4.5, 2.5], [9.5, 2.5]]]),
      RT("Route 111 (North)", [[[9.5, 2.5], [9.5, 3.6]]], { alt: ["Route 111"] }),
      RT("Route 111 (Desert)", [[[9.5, 3.6], [9.5, 6.2]]], { alt: ["Route 111"] }),
      RT("Route 111 (South)", [[[9.5, 6.2], [9.5, 8.1]]], { alt: ["Route 111"] }),
      SP("Mirage Tower", 10.6, 4.0, "Landmark", { games: ["emerald"], stub: [[[9.6, 4], [10.2, 4]]] }),
      SP("Desert Ruins", 10.6, 5.6, "Landmark", { stub: [[[9.6, 5.6], [10.2, 5.6]]] }),
      SP("Trainer Hill", 10.6, 7.2, "Landmark", { games: ["emerald"], stub: [[[9.6, 7.2], [10.2, 7.2]]] }),
      RT("Route 112 (South)", [[[9.5, 6.4], [6.5, 6.4], [6.5, 5.9]]], { alt: ["Route 112"] }),
      SP("Fiery Path", 8.2, 5.5, "Cave", { stub: [[[8.2, 6.4], [8.2, 5.9]]] }),
      RT("Route 112 (North)", [[[8.2, 5.1], [8.2, 4.5], [9.5, 4.5]]], { alt: ["Route 112"] }),
      RT("Jagged Pass", [[[6.5, 5.1], [6.5, 4.2], [6.9, 4.2]]]),
      SP("Mt. Chimney", 7.4, 3.7, "Landmark"),
      SP("Team Magma Hideout", 5.6, 4.3, "Cave", { alt: ["Team Magma Hideout/Team Aqua Hideout"], stub: [[[6.5, 4.4], [6.0, 4.3]]] }),
      RT("Route 118", [[[10.9, 8.5], [12.5, 8.5]]]),
      RT("Route 119", [[[12.5, 8.5], [12.5, 2.5], [13.1, 2.5]]]),
      SP("Weather Institute", 11.5, 4.5, "Landmark", { stub: [[[12.4, 4.5], [11.9, 4.5]]] }),
      RT("Route 120", [[[13.9, 2.5], [14.5, 2.5], [14.5, 5.5]]]),
      SP("Scorched Slab", 15.5, 2.0, "Cave", { stub: [[[14.6, 2.3], [15.1, 2.1]]] }),
      SP("Ancient Tomb", 13.5, 4.5, "Landmark", { stub: [[[14.4, 4.5], [13.9, 4.5]]] }),
      RT("Route 121", [[[14.5, 5.5], [19.05, 5.5]]]),
      SP("Safari Zone", 17.5, 4.4, "Area", { stub: [[[17.5, 5.4], [17.5, 4.8]]] }),
      RT("Route 122", [[[17.5, 5.5], [17.5, 7.0]]], { water: true }),
      SP("Mt. Pyre", 17.5, 7.5, "Landmark"),
      RT("Route 123", [[[17.5, 8.0], [17.5, 8.5], [12.5, 8.5]]]),
      SP("Team Aqua Hideout", 21.3, 4.7, "Cave", { alt: ["Team Magma Hideout/Team Aqua Hideout"], stubWater: true, stub: [[[20.95, 5.1], [21.0, 4.9]]] }),
      RT("Route 124", [[[20.95, 5.6], [22, 6.4], [24.6, 6.4], [25.05, 7.2]]], { water: true }),
      RT("Route 125", [[[26.2, 7.05], [26.2, 5.6]]], { water: true }),
      SP("Shoal Cave", 25.6, 5.3, "Cave", { stubWater: true, stub: [[[26.1, 5.6], [25.9, 5.5]]] }),
      RT("Route 126", [[[25.05, 7.6], [23.5, 8.3], [22.9, 9.1]]], { water: true }),
      SP("Cave of Origin", 22.5, 10.6, "Cave", { stub: [[[22.5, 9.95], [22.5, 10.2]]] }),
      RT("Route 127", [[[26, 7.95], [26, 10.6]]], { water: true }),
      SP("Seafloor Cavern", 25.3, 11.4, "Cave", { stubWater: true, stub: [[[26, 11.2], [25.7, 11.35]]] }),
      RT("Route 128", [[[26, 10.6], [26, 11.2], [28.05, 11.2]]], { water: true }),
      SP("Victory Road", 28.5, 9.75, "Cave"),
      RT("Route 129", [[[26, 11.2], [26, 12.5], [24.5, 12.5]]], { water: true }),
      RT("Route 130", [[[24.5, 12.5], [22.0, 12.5]]], { water: true }),
      SP("Mirage Island", 23.5, 13.5, "Island", { with: "Route 130", games: ["ruby-sapphire", "emerald"], island: true, stubWater: true, stub: [[[23.5, 12.5], [23.5, 13.1]]] }),
      RT("Route 131", [[[22.0, 12.5], [18.5, 12.5]]], { water: true }),
      SP("Sky Pillar", 20.5, 11.4, "Landmark", { island: true, stubWater: true, stub: [[[20.5, 12.5], [20.5, 11.8]]] }),
      RT("Route 132", [[[18.5, 12.5], [16.2, 12.5]]], { water: true }),
      RT("Route 133", [[[16.2, 12.5], [13.8, 12.5]]], { water: true }),
      RT("Route 134", [[[13.8, 12.5], [9.95, 12.5]]], { water: true, alt: ["Route 13"] }),
      SP("Sealed Chamber", 12.5, 13.5, "Cave", { stubWater: true, stub: [[[12.5, 12.5], [12.5, 13.1]]] }),
      SP("Battle Tower", 28.5, 16.5, "Island", { games: ["ruby-sapphire", "emerald"], island: true, alt: ["Battle Frontier"] }),
    ],
  },

  sinnoh: {
    name: "Sinnoh", source: "Diamond/Pearl/Platinum Town Map",
    offmap: { "Distortion World": "A separate dimension, reached through Turnback Cave" },
    vb: VB(-0.5, -0.5, 27.5, 21.5),
    mask: { x: 0, y: 0, rows: [
      "~~~~~~#####~~~~~~####~~~~#~",
      "~~~~~~#####~~~~~~#####~~##~",
      "~#~~#~#####~~~~~~#####~~##~",
      "~#~~#~######~~~~~#####~~~#~",
      "~~~~~~#######~~~~#####~~~#~",
      "~~~~~~#######~~~###~~#~~~#~",
      "~~~~~~########~~~##~~##~~#~",
      "~~~~~~#########~~##~~##~~#~",
      "~~~#~~##########~~~~~##~~##",
      "~~~~~############~~~~~~~###",
      "~~~~###############~~####~~",
      "~~~###################~#~~~",
      "~~~##################~~#~~~",
      "~~~~##################~#~~~",
      "##~###################~#~~~",
      "#########################~~",
      "#########################~~",
      "########################~~~",
      "####################~~~~~~~",
      "##################~~~~~~~~~",
      "~###~###########~~~~~~~~~~~",
    ] },
    zones: [],
    labels: [LB(16.6, 3.2, "BATTLE ZONE", ["Fight Area", "Survival Area", "Resort Area"])],
    approx: ["Ravaged Path", "Floaroma Meadow", "Fuego Ironworks", "Old Chateau", "Wayward Cave", "Mt. Coronet (south)", "Mt. Coronet (north)", "Spear Pillar", "Lost Tower", "Solaceon Ruins", "Trophy Garden", "Maniac Tunnel", "Valor Lakefront", "Acuity Lakefront", "Oreburgh Mine"],
    locs: [
      TB("Snowpoint City", 9.8, 0.45, 10.65, 1.9, "City", { subs: ["Snowpoint Temple"] }),
      TB("Canalave City", 1.05, 14.45, 1.85, 16.1, "City", { subs: ["Canalave Library"] }),
      TB("Jubilife City", 3.75, 15.3, 5.35, 16.95, "City"),
      TB("Oreburgh City", 7.2, 15.3, 8.85, 16.95, "City"),
      TB("Eterna City", 8.05, 9.2, 9.7, 10.85, "City", { subs: ["Galactic Eterna Building"] }),
      TB("Hearthome City", 12.45, 13.55, 14.15, 15.2, "City", { subs: ["Amity Square"] }),
      TB("Veilstone City", 18.55, 10.9, 20.25, 12.55, "City", { subs: ["Galactic HQ", "Galactic Warehouse"] }),
      TB("Pastoria City", 15.95, 17.05, 17.65, 18.7, "City", { subs: ["Great Marsh"] }),
      TB("Sunyshore City", 22.95, 15.3, 24.65, 16.95, "City", { subs: ["Vista Lighthouse"] }),
      TB("Pokémon League (south)", 22.95, 10.05, 23.8, 10.85, "League", { alt: ["Sinnoh Pokémon League", "Pokémon League (north)"] }),
      TB("Floaroma Town", 4.6, 11.8, 5.4, 13.45, "Town"),
      TB("Twinleaf Town", 2.8, 18.8, 3.65, 19.65, "Town"),
      TB("Sandgem Town", 4.55, 17.9, 5.4, 18.8, "Town", { subs: ["Sandgem Beach", "Pokémon Research Lab"] }),
      TB("Celestic Town", 12.55, 9.2, 13.4, 10.0, "Town"),
      TB("Solaceon Town", 15.05, 12.7, 16.75, 13.5, "Town"),
      TB("Fight Area", 16.8, 6.55, 18.5, 7.4, "Town"),
      TB("Survival Area", 17.7, 3.9, 18.55, 4.8, "Town"),
      TB("Resort Area", 22.05, 7.4, 22.9, 8.3, "Town"),
      SP("Lake Verity", 2.2, 18.3, "Lake", { lake: true, alt: ["Verity Lakefront"] }),
      RT("Route 201", [[[2.6, 18.35], [4.55, 18.35]], [[3.2, 18.35], [3.2, 18.8]]]),
      RT("Route 202", [[[5.0, 17.9], [5.0, 16.95]]]),
      RT("Route 219", [[[5.0, 18.8], [5.0, 20.3]]], { water: true }),
      RT("Route 220", [[[5.0, 20.3], [6.8, 20.3]]], { water: true }),
      RT("Route 221", [[[6.8, 20.3], [8.1, 20.3]]]),
      SP("Pal Park", 8.55, 20.05, "Area"),
      RT("Route 218", [[[1.85, 15.6], [3.75, 15.6]]], { water: true }),
      SP("Iron Island", 3.5, 8.5, "Island", { island: true, stubWater: true, stub: [[[1.5, 14.45], [3.4, 8.9]]] }),
      SP("Fullmoon Island", 1.55, 2.6, "Island", { island: true }),
      SP("Newmoon Island", 4.5, 3.0, "Island", { island: true }),
      RT("Route 203", [[[5.35, 15.6], [6.3, 15.6]]]),
      SP("Oreburgh Gate", 6.75, 15.6, "Cave"),
      SP("Oreburgh Mine", 8.0, 17.6, "Cave", { stub: [[[8.0, 16.95], [8.0, 17.2]]] }),
      RT("Route 204 (south)", [[[5.0, 15.3], [5.0, 14.85]]], { alt: ["Route 204 (South)", "Route 204"] }),
      SP("Ravaged Path", 5.0, 14.4, "Cave"),
      RT("Route 204 (north)", [[[5.0, 13.95], [5.0, 13.45]]], { alt: ["Route 204 (North)", "Route 204"] }),
      SP("Floaroma Meadow", 4.0, 12.0, "Landmark", { alt: ["Floaroma Meadow (South)", "Floaroma Meadow (North)"] }),
      SP("Fuego Ironworks", 4.4, 10.9, "Landmark", { stubWater: true, stub: [[[5.4, 11.5], [4.8, 11.1]]] }),
      RT("Route 205 (south)", [[[5.4, 11.5], [6.4, 11.5], [6.4, 10.4]]], { alt: ["Route 205", "Route 205 (Parts 1-2)"] }),
      SP("Valley Windworks", 6.8, 13.2, "Landmark", { stub: [[[5.4, 13.2], [6.4, 13.2]]] }),
      SP("Eterna Forest", 6.4, 9.9, "Forest"),
      SP("Old Chateau", 5.4, 9.4, "Landmark", { stub: [[[6.0, 9.7], [5.8, 9.6]]] }),
      RT("Route 205 (east)", [[[6.85, 9.7], [8.05, 9.7]]], { alt: ["Route 205", "Route 205 (Part 3)"] }),
      RT("Route 206", [[[8.45, 10.85], [8.45, 14.6]]]),
      SP("Wayward Cave", 7.6, 12.6, "Cave", { alt: ["Wayward Cave (Main part)", "Wayward Cave (Basement)"], stub: [[[8.4, 12.6], [8.0, 12.6]]] }),
      RT("Route 207", [[[8.45, 15.3], [8.45, 14.6], [9.8, 14.6]]]),
      SP("Mt. Coronet (south)", 10.3, 14.6, "Cave", { alt: ["Mt. Coronet", "Mt. Coronet (Southern Area Part 1)", "Mt. Coronet (Southern Area Part 2)"] }),
      RT("Route 208", [[[10.8, 14.6], [12.45, 14.6]]]),
      RT("Route 211 (West)", [[[9.7, 9.65], [10.5, 9.65]]], { alt: ["Route 211"] }),
      SP("Mt. Coronet (north)", 11.0, 9.65, "Cave", { alt: ["Mt. Coronet", "Mt. Coronet (Northern Area Part 1)", "Mt. Coronet (Northern Area Part 2)", "Mt. Coronet (Mountainside)", "Mt. Coronet (Upper Caverns)"] }),
      RT("Route 211 (East)", [[[11.5, 9.65], [12.55, 9.65]]], { alt: ["Route 211"] }),
      SP("Spear Pillar", 11.0, 12.0, "Landmark", { stub: [[[11.0, 10.15], [11.0, 11.6]]] }),
      RT("Route 216", [[[11.0, 9.15], [11.0, 6.3], [9.0, 6.3]]]),
      RT("Route 217", [[[9.0, 6.3], [9.0, 2.6]]]),
      SP("Acuity Lakefront", 9.0, 2.15, "Area", { stub: [[[9.3, 1.9], [9.8, 1.6]]] }),
      SP("Lake Acuity", 8.5, 1.3, "Lake", { lake: true }),
      RT("Route 209", [[[14.15, 14.6], [15.6, 14.6], [15.6, 13.5]]]),
      SP("Lost Tower", 14.9, 15.4, "Landmark", { stub: [[[14.9, 14.6], [14.9, 15.0]]] }),
      SP("Solaceon Ruins", 16.9, 14.0, "Cave", { stub: [[[16.2, 13.5], [16.6, 13.8]]] }),
      RT("Route 212", [[[13.1, 15.2], [13.1, 18.2], [15.95, 18.2]]]),
      SP("Trophy Garden", 12.3, 16.6, "Landmark", { alt: ["Pokémon Mansion"], stub: [[[13.1, 16.6], [12.7, 16.6]]] }),
      RT("Route 210 (south)", [[[15.6, 12.7], [15.6, 11.0]]], { alt: ["Route 210 (whole)", "Route 210 (South)"] }),
      RT("Route 210", [[[15.6, 11.0], [15.6, 9.65], [13.4, 9.65]]], { alt: ["Route 210 (whole)", "Route 210 (North)"] }),
      RT("Route 215", [[[15.6, 11.6], [18.55, 11.6]]]),
      RT("Route 214", [[[19.8, 12.55], [19.8, 15.6], [20.2, 16.4]]]),
      SP("Maniac Tunnel", 19.0, 13.4, "Cave", { with: "Solaceon Ruins", stub: [[[19.8, 13.4], [19.4, 13.4]]] }),
      SP("Sendoff Spring", 21.0, 14.3, "Landmark", { stub: [[[19.8, 14.3], [20.6, 14.3]]] }),
      SP("Turnback Cave", 22.1, 13.6, "Cave", { stub: [[[21.3, 14.1], [21.8, 13.8]]] }),
      SP("Lake Valor", 19.0, 15.9, "Lake", { lake: true }),
      SP("Valor Lakefront", 20.4, 16.9, "Area", { alt: ["Hotel Grand Lake"] }),
      RT("Route 213", [[[17.65, 17.9], [20.0, 17.9], [20.3, 17.3]]]),
      RT("Route 222", [[[20.8, 16.7], [22.95, 16.4]]]),
      RT("Route 223", [[[23.4, 15.3], [23.4, 11.8]]], { water: true }),
      SP("Victory Road", 23.4, 11.35, "Cave", { alt: ["Sinnoh Victory Road"], passage: [[[23.4, 11.8], [23.4, 10.85]]] }),
      RT("Route 224", [[[23.8, 10.4], [25.0, 9.8], [25.4, 8.8]]]),
      RT("Route 225", [[[17.2, 6.55], [17.2, 4.35], [17.7, 4.35]]]),
      RT("Route 226", [[[18.55, 4.35], [21.6, 4.35]]]),
      RT("Route 227", [[[20.9, 4.35], [20.9, 2.25]]]),
      SP("Stark Mountain", 20.9, 1.75, "Cave"),
      RT("Route 228", [[[21.6, 4.35], [21.6, 6.6]]]),
      RT("Route 229", [[[21.6, 6.6], [21.6, 7.85], [22.05, 7.85]]]),
      RT("Route 230", [[[18.5, 7.0], [21.6, 7.0]]], { water: true }),
    ],
  },

  unova: {
    name: "Unova", source: "Black 2/White 2 Town Map",
    vb: VB(-0.5, 0.5, 32.5, 20.5),
    mask: { x: 0, y: 0, res: 0.5, rows: [
      "#######################~########################################",
      "###################################~############################",
      "########################~##########~############################",
      "###################################~######~#####################",
      "###################################~######~#####################",
      "###################################~###########################~",
      "###################################~##########################~~",
      "###################################~#########################~~~",
      "#########################~################################~##~~~",
      "##########################~#########~#####################~####~",
      "##################~#######~#####~~#############~############~~~~",
      "##################~#####################~~#####~###########~~~~~",
      "##########################~~############~~#################~~~~~",
      "##########################~#############~~#################~~~~~",
      "###################~~####~~#############~~~################~~~~~",
      "########################~~~#############~~~###############~~#~~~",
      "#########~~###~~#~######~~~#############~~~#~#~~#######~~#~~#~~~",
      "#############~~##~##########################~#~################~",
      "##############~#########~~##############~~##~~##~########~~~~~~~",
      "###############~~######~~~###############~##~~~~#########~~~~~~~",
      "################~######~~~###############~###~~~~#######~~~~~~~~",
      "#######~################~~###############~##############~~~~~~~~",
      "##########~#######~#############~~#############~########~~~~~~~~",
      "##################~####~~~################~~###~#######~~~~~~~~~",
      "######################~#~~~##############~~~~##########~~~~~~~~~",
      "#############~~####~###~~~~###############~~~###########~~~~~~~~",
      "##############~#~######~~~~~###############~~~~##########~~~~~~~",
      "#######################~~~~################~~~~~##########~~~~~~",
      "#######################~~~~###############~~~~~~#############~~~",
      "######################~~~##################~~~####~~####~~####~~",
      "#####################~~~~~####################################~~",
      "#######~~#######~~#~~~~~~~~###############~~~~################~~",
      "########~########~#~~~~~~~~#####~~#######~~~~~~################~",
      "##################~~~~~~~~~~#############~~~~~~################~",
      "##################~~~~~~~~~~############~~~~~~~##########~~###~~",
      "##############~##~~~~~~~~~~~#############~~~~~~~##############~~",
      "############~~~~~##~~~~~~~~~#############~~~~~~~~~~~~~########~~",
      "##########~~~~~~~##~~~~~~~~~#########~~~~~~~~~~~~~~~~#~#######~~",
      "#########~~~~~~~~~~~~~~~#~~~~~#####~#~~~~~~~~~~~~~~~~#~######~~~",
      "########~~~~~~~~~~~~~~~~~#~~~~##~##~#~~~~~~~~~~~~~~######~~#~~~~",
      "########~~~~~~~~~~~~~~~###~~~~~~~##~~~~~~~~~~~~~~~~~~~~~####~~~~",
      "########~~~~~~~~~~~~~~~~#~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~###~~~~~",
    ] },
    zones: [Z("sand", 14, 12, 6, 3)],
    labels: [],
    approx: ["Pledge Grove", "Rumination Field", "Plasma Frigate", "Challenger's Cave", "Desert Resort", "P2 Laboratory", "Anville Town"],
    locs: [
      TC("Aspertia City", 1.7, 19.4, "City", { games: ["black-2-white-2"] }),
      RT("Route 19", [[[1.7, 19.0], [1.5, 16.5], [3.6, 15.6]]], { games: ["black-2-white-2"] }),
      TC("Floccesy Town", 4.0, 15.6, "Town", { games: ["black-2-white-2"] }),
      SP("Floccesy Ranch", 4.9, 14.5, "Area", { stub: [[[4.3, 15.2], [4.6, 14.8]]], games: ["black-2-white-2"] }),
      SP("Pledge Grove", 3.4, 14.4, "Forest", { stub: [[[3.8, 15.2], [3.6, 14.8]]], games: ["black-2-white-2"] }),
      RT("Route 20", [[[4.4, 15.6], [8.1, 15.8]]], { games: ["black-2-white-2"] }),
      TB("Virbank City", 8.05, 15.1, 8.95, 16.9, "City", { subs: ["Pokéstar Studios"], games: ["black-2-white-2"] }),
      SP("Virbank Complex", 7.9, 17.6, "Landmark", { stub: [[[8.2, 16.9], [8.05, 17.2]]], games: ["black-2-white-2"] }),
      TC("Castelia City", 16.5, 16.2, "City", { subs: ["The Royal Unova", "Join Avenue"] }),
      SP("Castelia Sewers", 19.3, 17.9, "Cave", { stub: [[[16.95, 16.5], [18.9, 17.7]]], games: ["black-2-white-2"] }),
      RT("Skyarrow Bridge", [[[16.95, 16.1], [23.85, 15.6]]]),
      SP("Pinwheel Forest", 24.3, 15.6, "Forest", { passage: [[[24.3, 15.6], [25.3, 14.7]]] }),
      SP("Rumination Field", 24.9, 16.6, "Forest", { with: "Pinwheel Forest", stub: [[[24.5, 16.0], [24.7, 16.2]]] }),
      TC("Nacrene City", 25.3, 14.7, "City", { subs: ["Nacrene Museum"] }),
      RT("Route 3", [[[25.75, 14.7], [28.05, 14.7]]]),
      SP("Wellspring Cave", 26.8, 13.7, "Cave", { stub: [[[26.8, 14.6], [26.8, 14.1]]] }),
      TC("Striaton City", 28.5, 14.7, "City"),
      SP("The Dreamyard", 29.85, 14.7, "Landmark", { stub: [[[28.95, 14.7], [29.45, 14.7]]] }),
      RT("Route 2", [[[28.5, 15.15], [29.0, 15.6], [29.0, 16.65]]]),
      TC("Accumula Town", 29.0, 17.1, "Town"),
      RT("Route 1", [[[29.0, 17.55], [29.0, 19.25]]]),
      TC("Nuvema Town", 29.0, 19.7, "Town", { subs: ["Juniper's Lab"] }),
      RT("Route 17", [[[28.55, 19.7], [27.0, 19.7]]], { water: true }),
      RT("Route 18", [[[27.0, 19.7], [26.0, 19.7]]]),
      SP("P2 Laboratory", 25.5, 19.7, "Landmark"),
      RT("Route 4", [[[16.5, 15.75], [16.5, 11.85]]]),
      SP("Desert Resort", 15.4, 13.3, "Area", { stub: [[[16.5, 13.3], [15.8, 13.3]]] }),
      SP("Relic Castle", 14.3, 12.9, "Landmark", { stub: [[[15.0, 13.2], [14.7, 13.0]]] }),
      SP("Relic Passage", 13.0, 14.5, "Cave", { stub: [[[10.2, 12.9], [12.6, 14.3]], [[13.4, 14.7], [16.05, 16.0]]], games: ["black-2-white-2"] }),
      TC("Nimbasa City", 16.5, 11.4, "City"),
      RT("Route 5", [[[16.05, 11.4], [14.0, 11.4]]]),
      RT("Driftveil Drawbridge", [[[14.0, 11.4], [9.7, 11.4]]]),
      TC("Driftveil City", 9.25, 11.4, "City"),
      SP("Cold Storage", 9.85, 12.6, "Landmark", { alt: ["Pokémon World Tournament"], stub: [[[9.5, 11.8], [9.7, 12.2]]] }),
      SP("Plasma Frigate", 8.3, 12.6, "Landmark", { stubWater: true, stub: [[[8.9, 11.8], [8.5, 12.2]]], games: ["black-2-white-2"] }),
      RT("Route 6", [[[8.85, 11.1], [6.0, 9.4]]]),
      SP("Chargestone Cave", 5.5, 9.4, "Cave", { stub: [[[5.3, 9.0], [5.05, 8.85]]] }),
      SP("Mistralton Cave", 8.2, 8.6, "Cave", { stub: [[[7.9, 10.5], [8.15, 9.0]]] }),
      TC("Mistralton City", 5.0, 8.4, "City"),
      RT("Route 7", [[[5.4, 8.15], [8.85, 5.65]]]),
      SP("Celestial Tower", 6.7, 6.25, "Landmark", { stub: [[[7.0, 6.9], [6.85, 6.6]]] }),
      SP("Twist Mountain", 8.9, 6.8, "Cave", { stub: [[[8.0, 6.3], [8.5, 6.6]]] }),
      TC("Icirrus City", 9.25, 5.4, "City"),
      SP("Dragonspiral Tower", 8.3, 3.85, "Landmark", { stub: [[[9.0, 5.0], [8.55, 4.25]]] }),
      SP("Moor of Icirrus", 11.0, 4.45, "Area", { alt: ["Route 8 Moor of Icirrus"], stub: [[[10.6, 5.4], [10.85, 4.85]]] }),
      TC("Anville Town", 0.85, 3.75, "Town"),
      RT("Route 8", [[[9.7, 5.4], [11.6, 5.4]]], { alt: ["Route 8 Moor of Icirrus"] }),
      RT("Tubeline Bridge", [[[11.6, 5.4], [14.0, 5.4]]]),
      RT("Route 9", [[[14.0, 5.4], [16.05, 5.4]]]),
      SP("Challenger's Cave", 14.6, 6.4, "Cave", { games: ["black-white"], stub: [[[14.6, 5.45], [14.6, 6.0]]] }),
      TC("Opelucid City", 16.5, 5.4, "City"),
      RT("Route 10", [[[16.6, 4.95], [17.0, 3.75], [19.7, 3.75]]], { games: ["black-white"] }),
      SP("Victory Road", 20.35, 3.0, "Cave", { games: ["black-white"], passage: [[[19.7, 3.75], [20.35, 3.0], [20.85, 2.3]]] }),
      SP("Victory Road", 23.0, 2.0, "Cave", { games: ["black-2-white-2"], passage: [[[23.4, 2.0], [21.65, 2.0]]] }),
      TB("The Pokémon League", 20.75, 1.45, 21.65, 2.35, "League", { alt: ["Pokémon League"], landmark: true }),
      RT("Route 11", [[[16.95, 5.4], [18.8, 5.4]]]),
      RT("Village Bridge", [[[18.8, 5.4], [21.0, 5.4]]]),
      RT("Route 12", [[[21.0, 5.4], [23.25, 5.4]]]),
      TC("Lacunosa Town", 23.7, 5.4, "Town"),
      RT("Route 13", [[[24.1, 5.7], [27.6, 8.1]]]),
      TC("Lentimas Town", 23.5, 8.5, "Town", { games: ["black-2-white-2"] }),
      SP("Strange House", 24.5, 7.4, "Landmark", { games: ["black-2-white-2"] }),
      SP("Reversal Mountain", 25.7, 8.45, "Cave", { stub: [[[23.95, 8.45], [25.3, 8.45]], [[26.1, 8.45], [27.55, 8.45]]], games: ["black-2-white-2"] }),
      TC("Undella Town", 28.0, 8.4, "Town"),
      RT("Undella Bay", [[[28.45, 8.75], [30.9, 8.75]]], { water: true }),
      SP("Abyssal Ruins", 30.2, 7.8, "Cave", { stubWater: true, stub: [[[30.2, 8.7], [30.2, 8.2]]] }),
      SP("Marine Tube", 31.3, 6.5, "Landmark", { stub: [[[29.95, 4.5], [31.3, 4.6], [31.3, 6.1]], [[31.3, 6.9], [31.3, 8.75], [30.9, 8.75]]], games: ["black-2-white-2"] }),
      RT("Route 21", [[[29.5, 4.95], [29.5, 6.1]]], { water: true, games: ["black-2-white-2"] }),
      SP("Seaside Cave", 29.5, 6.6, "Cave", { stubWater: true, stub: [[[29.3, 7.0], [28.4, 8.0]]], games: ["black-2-white-2"] }),
      TC("Humilau City", 29.5, 4.5, "City", { games: ["black-2-white-2"] }),
      RT("Route 22", [[[29.05, 4.45], [24.5, 4.45]]], { games: ["black-2-white-2"] }),
      SP("Giant Chasm", 26.0, 3.6, "Cave", { games: ["black-2-white-2"], stub: [[[26.0, 4.4], [26.0, 4.0]]] }),
      SP("Giant Chasm", 24.7, 3.8, "Cave", { games: ["black-white"], stub: [[[24.35, 5.55], [24.65, 4.2]]] }),
      RT("Route 23", [[[24.5, 4.45], [24.5, 2.0], [23.4, 2.0]]], { games: ["black-2-white-2"] }),
      RT("Route 14", [[[27.6, 8.8], [24.15, 11.1]]]),
      SP("Abundant Shrine", 24.5, 9.5, "Landmark", { stub: [[[25.3, 10.2], [24.9, 9.8]]] }),
      TC("Black City", 23.7, 11.4, "City", { alt: ["White Forest"] }),
      RT("Route 15", [[[23.25, 11.4], [21.0, 11.4]]]),
      SP("Poké Transfer Lab", 22.1, 10.45, "Landmark", { stub: [[[22.1, 11.35], [22.1, 10.85]]] }),
      RT("Marvelous Bridge", [[[21.0, 11.4], [18.8, 11.4]]]),
      RT("Route 16", [[[18.8, 11.4], [16.95, 11.4]]]),
      SP("Lostlorn Forest", 18.2, 10.45, "Forest", { stub: [[[18.2, 11.35], [18.2, 10.85]]] }),
    ],
  },

  kalos: {
    name: "Kalos", source: "X/Y Town Map",
    vb: VB(-0.5, 0.5, 41, 25),
    mask: { x: 0, y: 0, res: 0.5, rows: [
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#########################################",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~##########################################",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~##########################################",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~###########################################",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~############################################",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#############################################",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#############################################",
      "~~~~~~~~~~~~~~~~~~~##~~~~~~~~~~~~~~~~###########################################",
      "~~~~~~~~~~~~~~~~~~####~~~~~~~~~~~~~~~###########################################",
      "~~~~~~~~~~~~~~~~~~####~~~~~~~~~~~~~#############################################",
      "~~~~~~~~~~~~~~~~~~#####~~~~~~~~~~###############################################",
      "~~~~~~~~~~~~~~~~~~~#####~~~~~~##################################################",
      "~~~~~~~~~~~~~~~~~~~~~~~##~~~####################################################",
      "~~~~~~~~~~~~####~~~~~~~~########################################################",
      "~~~~~~~~~#~~#####~~~#~~~########################################################",
      "~~~~~~~~~~~~#########~~~##############################~#########################",
      "~~~~~~~~~#######################################################################",
      "~~~~~~~~~##############################~~~~~####################################",
      "~~~~~~~####~~###################################################################",
      "~~~~~######~~###################################################################",
      "~~~#############################################################################",
      "~~##############################################################################",
      "~###############################################################################",
      "~~##############################################################################",
      "~~##############################################################################",
      "~~##############################################################################",
      "~~~#############################################################################",
      "~~~~############################################################################",
      "~~~~~~~#########################################################################",
      "~~~~~~~######~~#################################################################",
      "~~~~~~~~#####~~#################################################################",
      "~~~~~~~~~~######################################################################",
      "~~~~~~~~~~~~~###################################################################",
      "~~~~~~~~~~~~~~##################################################################",
      "~~~~~~~~~~~~~~~#################################################################",
      "~~~~~~~~~~~~~~~#################################################################",
      "~~~~~~~~~~~~~~~~################################################################",
      "~~~~~~~~~~~~~~~~################################################################",
      "~~~~~~~~~~~~~~~~####################################~~##########################",
      "~~~~~~~~~~~~~~~#####################################~~##########################",
      "~~~~~~~~~~~~~~~#################################################################",
      "~~~~~~~~~~~~~~~~################################################################",
      "~~~~~~~~~~~~~~~~~~~~############################################################",
      "~~~~~~~~~~~~~~~~~~~~############################################################",
      "~~~~~~~~~~~~~~~~~~~~################################~~##########################",
      "~~~~~~~~~~~~~~~~~~~#################################~~##########################",
      "~~~~~~~~~~~~~~~~~~~#############################################################",
      "~~~~~~~~~~~~~~~~~~~#############################################################",
      "~~~~~~~~~~~~~~~~~~~##~~#########################################################",
      "~~~~~~~~~~~~~~~~~~~~~~~#########################################################",
      "~~~~~~~~~~~~~~~~~~~~~~##########################################################",
      "~~~~~~~~~~~~~~~~~~~~~~##########################################################"
    ] },
    zones: [],
    labels: [],
    approx: ["Route 7 (East)", "Route 7 (West)", "Power Plant", "Frost Cavern", "Terminus Cave", "Poké Ball Factory"],
    locs: [
      TC("Vaniville Town", 26.4, 22.4, "Town"),
      RT("Route 1", [cut([[26.4, 22.4], [26.4, 19.5]])]),
      TC("Aquacorde Town", 26.4, 19.5, "Town"),
      RT("Route 2", [cut([[26.4, 19.5], [26.4, 16.9]], 0.45, 0.42)]),
      SP("Santalune Forest", 26.4, 16.9, "Forest"),
      RT("Route 3", [cut([[26.4, 16.9], [24.6, 14.8]], 0.42, 0.45)]),
      TC("Santalune City", 24.6, 14.8, "City"),
      RT("Route 4", [cut([[24.6, 14.8], [20.7, 9.75]], 0.45, 0.8)]),
      TB("Lumiose City", 19.9, 8.95, 21.5, 10.55, "City", { alt: ["Lumiose City (South)"], subs: ["Lysandre Labs", "Lysandre Café", "Prism Tower"] }),
      RT("Route 5", [cut([[20.7, 9.75], [16.3, 15.1]], 0.8, 0.45)]),
      TC("Camphrier Town", 16.3, 15.1, "Town"),
      RT("Route 7 (East)", [cut([[16.3, 15.1], [12.6, 15.05]], 0.45, 0)], { alt: ["Route 7"] }),
      RT("Route 7 (West)", [cut([[12.6, 15.05], [8.8, 15.0]], 0, 0.42)], { alt: ["Route 7"] }),
      RT("Route 6", [cut([[16.3, 15.1], [11.75, 11.65]], 0.45, 0.42)]),
      SP("Parfum Palace", 11.75, 11.65, "Landmark"),
      SP("Connecting Cave", 8.8, 15.0, "Cave", { stub: [cut([[8.8, 15.0], [7.0, 15.0]], 0.42, 0.45)] }),
      TC("Cyllage City", 7.0, 15.0, "City"),
      RT("Route 8", [cut([[7.0, 15.0], [8.9, 19.8]])], { alt: ["Route 8 (Upper)", "Route 8 (Lower)"] }),
      TC("Ambrette Town", 8.9, 19.8, "Town", { subs: ["Fossil Lab"] }),
      RT("Route 9", [cut([[8.9, 19.8], [14.4, 19.75]], 0.45, 0.42)]),
      SP("Glittering Cave", 14.4, 19.75, "Cave"),
      RT("Route 10", [cut([[7.0, 15.0], [3.6, 12.5]])]),
      TC("Geosenge Town", 3.6, 12.5, "Town", { subs: ["Team Flare Secret HQ"] }),
      RT("Route 11", [cut([[3.6, 12.5], [5.0, 10.4]], 0.45, 0.42)]),
      SP("Reflection Cave", 5.0, 10.4, "Cave", { stub: [cut([[5.0, 10.4], [6.0, 9.4]], 0.42, 0.45)] }),
      TC("Shalour City", 6.0, 9.4, "City", { subs: ["Tower of Mastery"] }),
      RT("Route 12", [cut([[6.0, 9.4], [13.7, 7.9]])]),
      RT("Azure Bay", [cut([[13.7, 7.9], [10.0, 4.8]], 0.45, 0.42)], { water: true }),
      SP("Sea Spirit's Den", 10.0, 4.8, "Cave", { island: true }),
      TC("Coumarine City", 13.7, 7.9, "City"),
      RT("Route 13", [cut([[13.7, 7.9], [20.7, 9.75]], 0.45, 0.8)]),
      SP("Power Plant", 15.25, 10.6, "Landmark", { alt: ["Kalos Power Plant"], stub: [[[15.25, 8.36], [15.25, 10.18]]] }),
      RT("Route 14", [cut([[20.7, 9.75], [20.6, 3.0]], 0.8, 0.45)]),
      TC("Laverre City", 20.6, 3.0, "City"),
      SP("Poké Ball Factory", 20.6, 1.45, "Landmark", { stub: [cut([[20.6, 3.0], [20.6, 1.45]], 0.45, 0.42)] }),
      RT("Route 15", [cut([[20.6, 3.0], [27.4, 7.8]])]),
      SP("Lost Hotel", 23.8, 6.75, "Landmark", { stub: [[[23.8, 5.3], [23.8, 6.33]]] }),
      RT("Route 16", [cut([[20.7, 9.75], [27.4, 7.8]], 0.8, 0.45)]),
      TC("Dendemille Town", 27.4, 7.8, "Town"),
      SP("Frost Cavern", 28.9, 6.0, "Cave", { stub: [cut([[27.4, 7.8], [28.9, 6.0]], 0.5, 0.42)] }),
      RT("Route 17", [cut([[27.4, 7.8], [35.0, 10.0]])]),
      TC("Anistar City", 35.0, 10.0, "City"),
      RT("Route 18", [cut([[35.0, 10.0], [37.2, 12.0]])]),
      SP("Terminus Cave", 38.4, 9.8, "Cave", { stub: [[[36.15, 11.05], [38.0, 9.98]]] }),
      TC("Couriway Town", 37.2, 12.0, "Town"),
      RT("Route 19", [cut([[37.2, 12.0], [33.8, 14.6]])]),
      TC("Snowbelle City", 33.8, 14.6, "City"),
      RT("Route 20", [cut([[33.8, 14.6], [32.2, 19.75]], 0.45, 0.42)]),
      SP("Pokémon Village", 32.2, 19.75, "Landmark"),
      RT("Route 21", [cut([[33.8, 14.6], [29.3, 14.4]], 0.45, 0.42)]),
      RT("Route 22", [cut([[24.6, 14.8], [29.3, 14.4]], 0.45, 0.42)]),
      SP("Chamber of Emptiness", 27.7, 15.7, "Cave"),
      SP("Victory Road", 29.3, 14.4, "Cave", { passage: [[[29.3, 14.0], [29.3, 11.95]]] }),
      TC("The Pokémon League", 29.3, 11.5, "League", { alt: ["Pokémon League"] }),
      TC("Kiloude City", 30.0, 24.25, "City"),
    ],
  },

  melemele: {
    name: "Melemele", source: "Sun/Moon fan map (user-supplied Reddit map of every location; not an official Town Map)",
    vb: VB(0, 0, 29, 24),
    mask: { x: 0, y: 0, res: 0.5, rows: [
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~###~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~#####~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~##~~######~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~###############~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~##################~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~#####################~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~########################~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~########################~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~##########################~~~#~~##~~~~~~~~~~~~~~~~~~~",
      "~~~~~#########################~~~~#~~~#~~~~~~~~~~~~~~~~~~~",
      "~~~~~###########################~~#~~~#~~~~~~~~~~~~~~~~~~~",
      "~~~~~############################~~~~~#~~~~~~~~~~~~~~~~~~~",
      "~~~~~############################~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~############################~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~###########################~#~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~###################################~~~~~~~~~~~~~~~~~",
      "~~~~~~~###################################~~~~~~~~~~~~~~~~",
      "~~~~~~~###################################~~~~~~~~~~~~~~~~",
      "~~~~~~~~###################################~~~~~~~~~~~~~~~",
      "~~~~~~~~###################################~~~~~~~~~~~~~~~",
      "~~~~~~~~###################################~~~~~~~~~~~~~~~",
      "~~~~~~~#####################################~~~~~~~~~~~~~~",
      "~~~~~~######################################~~~~~~~~~~~~~~",
      "~~~~~~#######################################~~~~~~~~~~~~~",
      "~~~~~~########################################~~~~~~~~~~~~",
      "~~~~~~########################################~~~~~~~~~~~~",
      "~~~~~~########################################~###~~~~~~~~",
      "~~~~~~###############~################~~#####~~###~~~~~~~~",
      "~~~~~~~##############~##################~~~~~~~###~~~~~~~~",
      "~~~~~~~##~~##########~~~~~~~~#############~~~~~~#~~~~~~~~~",
      "~~~~~~~#~~~~~~~~~~~###~~~~~~~~############~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~#~~###~~~~~~~~##########~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~###~~~~~~~~##########~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~###~~~~~~~~~#########~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~########~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~#######~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~###~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~"
    ] },
    zones: [], labels: [],
    approx: ["Big Wave Beach", "Sandy Cave", "Aether Paradise", "Melemele Sea", "Kala'e Bay", "Seaward Cave", "Melemele Meadow"],
    locs: [
      TB("Hau'oli City", 5.98, 13.5, 8.18, 14.5, "City", { alt: ["Hau'oli City (Shopping Mall)", "Hau'oli City (Police Station & Shopping Mall)"] }),
      RT("Route 1 (Hau'oli Outskirts)", [[[8.19, 14], [10.85, 14], [15.35, 16.31], [19.38, 14.19]]], { subs: ["Professor Kukui's Lab"] }),
      RT("Route 1", [[[19.38, 14.19], [17.96, 12], [12.92, 11.92], [12.92, 9.77]], [[14.38, 11.92], [15.35, 11.15], [20, 10.96], [21.23, 13.81]]]),
      SP("Trainers' School", 17, 14.5, "Landmark", { alt: ["Trainer's School", "Trainer's School Mysteries"], stub: [[[17, 15.42], [17, 14.77]]] }),
      SP("Ten Carat Hill", 19.5, 16.23, "Cave", { stub: [[[19.38, 14.19], [19.5, 15.92]]] }),
      TC("Iki Town", 11.96, 9.31, "Town", { subs: ["Iki Town Festival"] }),
      SP("Mahalo Trail", 12, 7.77, "Area", { stub: [[[11.96, 8.85], [12, 8.08]]] }),
      SP("Ruins of Conflict", 11.65, 6.5, "Landmark", { stub: [[[12, 7.46], [11.69, 6.81]]] }),
      RT("Route 2", [[[5.96, 14], [4.69, 14], [4.69, 6.5], [12.58, 3.42]]]),
      SP("Hau'oli Cemetery", 7.58, 9.92, "Landmark", { stub: [[[4.69, 9.92], [7.23, 9.92]]] }),
      SP("Berry Fields", 6, 7.42, "Area", { stub: [[[4.69, 7.42], [5.69, 7.42]]] }),
      SP("Verdant Cavern", 9.69, 6.04, "Cave", { stub: [[[9.15, 4.77], [9.62, 5.73]]] }),
      SP("Big Wave Beach", 3.15, 7.77, "Area", { games: ["ultra-sun-ultra-moon"], stub: [[[4.69, 7.77], [3.46, 7.77]]] }),
      SP("Sandy Cave", 3.15, 9.12, "Cave", { games: ["ultra-sun-ultra-moon"], stub: [[[3.15, 8.08], [3.15, 8.81]]] }),
      RT("Route 3", [[[12.58, 3.42], [14.19, 5.65], [14.19, 9.69], [15.35, 11.15]]]),
      SP("Melemele Meadow", 12.85, 5.85, "Forest", { stub: [[[14.19, 5.85], [13.15, 5.85]]] }),
      SP("Seaward Cave", 11.81, 5.15, "Cave", { stub: [[[12.58, 5.69], [12.08, 5.31]]] }),
      SP("Kala'e Bay", 16.42, 7.77, "Area", { stub: [[[14.19, 7.77], [16.12, 7.77]]] }),
      RT("Melemele Sea", [[[21.31, 14], [23.15, 15.65], [24.12, 17.77]]], { water: true }),
      SP("Aether Paradise", 5.27, 20.27, "Island", { island: true, subs: ["Docks", "Conservation Area", "Secret Labs", "Lusamine's Mansion"] }),
    ],
  },

  akala: {
    name: "Akala", source: "Sun/Moon fan map (user-supplied Reddit map of every location; not an official Town Map)",
    vb: VB(0, 0, 26, 31),
    mask: { x: 0, y: 0, res: 0.5, rows: [
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~#####~~#####~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~######~######~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~##############~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~################~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~#################~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~###################~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~#######################~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~######################~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~#######################~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~########################~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~#####################~~~~~~~~~~",
      "~~~~~~~~~~~~~~~#~~~~~#####################~~~~~~~~~~",
      "~~~~~~~~~~~~~~##~~~~~~~~##################~##~#~~~~~",
      "~~~~~~~~~~~~~~~~~~~~###########################~~~~~",
      "~~~~~~~~~~~~~~~~~~#############################~~~~~",
      "~~~~~~~~~~~~~~~################################~~~~~",
      "~~~~~~~~~~~~~~~~###############################~~~~~",
      "~~~~~~~~~~~~~~~~###############################~~~~~",
      "~~~~~~~~~~~~~~~###############################~~~~~~",
      "~~~~~~~~~~~~~~#############################~~~~~~~~~",
      "~~~~~~~~~~~~#############################~~~~~~~~~~~",
      "~~~~~~~~~~~~############################~~~~~~~~~~~~",
      "~~~~~~~~~~~~############################~~~~~~~~~~~~",
      "~~~~~~~~~~~~############################~~~~~~~~~~~~",
      "~~~~~~~~~~~~############################~~~~~~~~~~~~",
      "~~~~~~~~~~~~~############################~~~~~~~~~~~",
      "~~~~~~~~~~~~~############################~~~~~~~~~~~",
      "~~~~~~~~~~~~~############################~~~~~~~~~~~",
      "~~~~~~~~~~~~~~############################~~~~~~~~~~",
      "~~~~~~~~~~~###############################~~~~~~~~~~",
      "~~~~~~~~~~################################~~~~~~~~~~",
      "~~~~~~~~~~#################################~~~~~~~~~",
      "~~~~~~~~~~#################################~~~~~~~~~",
      "~~~~~~~~~~##################################~~~~~~~~",
      "~~~~~~#####################################~~~~~~~~~",
      "~~~~~~~~###################################~~~~~~~~~",
      "~~~~~~~~###################################~~~~~~~~~",
      "~~~~~#~~#################~~###############~~~~~~~~~~",
      "~~~~~###################~~~~##############~~~~~~~~~~",
      "~~~~~##################~~~~~#############~~~#~~~~~~~",
      "~~~~~~~################~~~~~~###########~~~~#~~~~~~~",
      "~~~~####################~~~~~~############~~#~~~~~~~",
      "~~~~#####################~~~~~~~~~###~~~~#~~~~~~~~~~",
      "~~~~#####################~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~######################~~~~~~~~~~~~~~~~#~~~~~~~~~",
      "~~~~#######################~~~~~~~~~~~~~#~~~~~~~~~~~",
      "~~~~#######################~~~~~~####~~~~~~~~~~~~~~~",
      "~~~~######################~~~~~~~~~~#~~~~~~~~~~~~~~~",
      "~~~~#####################~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~#####################~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~##################~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~###########~#####~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~#########~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~########~####~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~"
    ] },
    zones: [], labels: [],
    approx: ["Heahea Beach", "Pikachu Valley", "Dividing Peak Tunnel", "Route 6 (south coast leg)", "Hano Beach", "Akala Outskirts"],
    locs: [
      TB("Heahea City", 5.51, 20.7, 7.11, 21.6, "City", { subs: ["Dimensional Research Lab", "Tide Song Hotel"] }),
      SP("Heahea Beach", 3.27, 20.46, "Area", { games: ["ultra-sun-ultra-moon"], stub: [[[5.5, 21.15], [3.58, 20.65]]] }),
      RT("Route 4", [[[7.12, 21.15], [7.46, 21.15], [7.58, 19.69], [9.62, 19.69], [9.77, 19.12], [8.62, 17.85], [8.46, 17.19], [8.85, 16.69], [9.62, 17.08], [10.38, 17.77], [10.96, 17.19], [10.85, 16.12]]]),
      SP("Pikachu Valley", 6.62, 18.54, "Area", { games: ["ultra-sun-ultra-moon"], stub: [[[7.58, 19.69], [6.85, 18.77]]] }),
      TC("Paniola Town", 10.77, 15.65, "Town"),
      SP("Paniola Ranch", 11.81, 13.04, "Area"),
      RT("Route 5", [[[10.77, 15.19], [10.77, 13.04], [12.85, 13.04], [12.85, 7.88]], [[12.85, 11.62], [11.81, 10.77], [9.38, 10.54]]], { alt: ["Route 5 (South)", "Route 5 (North)"], subs: ["Pokémon Nursery"] }),
      SP("Brooklet Hill", 9.04, 10.54, "Lake", { lake: true }),
      SP("Lush Jungle", 13.08, 6.15, "Forest", { stub: [[[11.31, 5.85], [12.73, 6.12]]] }),
      RT("Route 8", [[[12.85, 7.88], [10.54, 6.54], [10.46, 6.15], [11.31, 5.27], [11.31, 4.23], [12.19, 3.42], [17.58, 3.42], [17.96, 4.23]]], { subs: ["Fossil Restoration Center"] }),
      RT("Route 7", [[[17.96, 4.23], [18.08, 8.23], [18.62, 10], [19, 12.58], [19, 14.88], [17.04, 14.88]]]),
      SP("Wela Volcano Park", 16.62, 9.31, "Landmark", { stub: [[[18.42, 9.31], [16.92, 9.31]]] }),
      SP("Dividing Peak Tunnel", 20.27, 11.42, "Cave", { games: ["ultra-sun-ultra-moon"], stub: [[[18.85, 11.42], [19.96, 11.42]]] }),
      RT("Route 6", [[[12.85, 13.04], [12.85, 19.5], [13.15, 19.77], [12.19, 20.38], [10.92, 21.15], [7.46, 21.15]], [[12.85, 16.35], [14.12, 16.35], [14.23, 14.88], [16.19, 14.88]]]),
      TB("Royal Avenue", 16.12, 14.43, 17.12, 15.33, "Town", { subs: ["Battle Royal Dome", "Thrifty Megamart"] }),
      SP("Hano Grand Resort", 15.27, 21.54, "Landmark", { stub: [[[13.15, 19.77], [14.12, 20.46], [15, 21.31]]] }),
      SP("Hano Beach", 18.42, 22.77, "Area", { stub: [[[15.58, 21.73], [18.12, 22.65]]] }),
      SP("Diglett's Tunnel", 8.12, 24.19, "Cave", { stub: [[[9.31, 21.15], [9.31, 22.12], [8.27, 23.92]], [[7.96, 24.46], [6.92, 26.31], [5.77, 27.96]]] }),
      RT("Route 9", [[[3.46, 25.65], [5.27, 28.08], [8.92, 28.15]]]),
      TC("Konikoni City", 2.96, 25, "City"),
      SP("Memorial Hill", 9.23, 28.15, "Landmark"),
      SP("Akala Outskirts", 10.73, 27.77, "Area", { stub: [[[9.54, 28.15], [10.42, 27.85]]] }),
      SP("Ruins of Life", 10.58, 25.15, "Landmark", { stub: [[[10.73, 27.46], [10.58, 25.46]]] }),
    ],
  },

  ulaula: {
    name: "Ula'ula", source: "Sun/Moon fan map (user-supplied Reddit map of every location; not an official Town Map)",
    vb: VB(0, 0, 29, 35),
    mask: { x: 0, y: 0, res: 0.5, rows: [
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~######~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~########~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~##########~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~##########~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~###########~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~############~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~#############~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~#################~###~~####~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~############################~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~############################~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~##########################~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~########################~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~#######################~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~#######################~~~~~~####~~~~~~~~~~~~~~~~~",
      "~~~~~~~~###########################~#####~~~~~~~~~~~~~~~~~",
      "~~~~~~~#############################~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~##################################~~~~~~~~~~~~~~~~~",
      "~~~~~~~~#################################~~~~~~~~~~~~~~~~~",
      "~~~~~~~##################################~~~~~~~~~~~~~~~~~",
      "~~~~~~~##################################~~~~~~~~~~~~~~~~~",
      "~~~~~~~##################################~~~~~#~~~~~~~~~~~",
      "~~~~~~###################################~#~~~#~~~~~~~~~~~",
      "~~~~~~#####################################~~~#~~~~~~~~~~~",
      "~~~~~##########################################~~~~~~~~~~~",
      "~~~~~##########################################~~~~~~~~~~~",
      "~~~~###########################################~~~~~~~~~~~",
      "~~~~~#########################################~~~~~~~~~~~~",
      "~~~~~########################################~~~~~~~~~~~~~",
      "~~~~~########################################~~~~~~~~~~~~~",
      "~~~~~#########################################~~~~~~~~~~~~",
      "~~~~~##########################################~##~~~~~~~~",
      "~~~~~~#############################################~~~~~~~",
      "~~~~~~#############################################~~~~~~~",
      "~~~~~##############################################~~~~~~~",
      "~~~~~~##############################################~~~~~~",
      "~~~~~~~##############################################~~~~~",
      "~~~~~~~~~~~~#########################################~~~~~",
      "~~~~#####~~##########################################~~~~~",
      "~~~~######~~~#~######################################~~~~~",
      "~~~~###~~~~~~~~#####################################~~~~~~",
      "~~~~~~~~~~~~~~~#####################################~~~~~~",
      "~~~~~~#~~~~~~~~~####################################~~~~~~",
      "~~~~~###############################################~~~~~~",
      "~~~~~######~~~~~###############################~~##~~~~~~~",
      "~~~~~~~####~~~~~~###############################~#~~~~~~~~",
      "~~~~~~#~~###~#################################~~~~~~~~~~~~",
      "~~~~~#######~###############################~~~~~~~~~~~~~~",
      "~~~~~~~~#~##~###########################~~~~~~~~~~~~~~~~~~",
      "~~~~~~~##~##~#~#######################~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~#~##~#~####################~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~#~~~~#~##############~##~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~#######~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~#####~~#~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~#####~~#~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~##~#####~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~###~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~##~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~##~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~"
    ] },
    zones: [Z("snow", 8.92, 15.85, 4.23, 7.88), Z("sand", 13.54, 18.54, 5.19, 6.73)], labels: [],
    approx: ["Ula'ula Beach", "Lake of the Sunne", "Ruins of Abundance", "Abandoned Megamart", "Aether House"],
    locs: [
      TB("Malie City", 15.72, 12.24, 17.12, 13.14, "City", { subs: ["Kantonian Gym", "Outer Cape", "Malie Library"] }),
      SP("Malie Garden", 18.73, 11.5, "Area", { stub: [[[17.12, 12.38], [18.42, 11.62]]] }),
      RT("Route 10", [[[15.73, 14], [14.88, 14], [13.73, 14.42], [12.19, 15.46], [11.42, 15.19], [9.88, 14.19], [9.38, 13.15], [9.23, 12]]]),
      SP("Mount Hokulani", 10.08, 11.81, "Landmark"),
      SP("Hokulani Observatory", 11.62, 8.85, "Landmark", { stub: [[[10.27, 11.5], [11.42, 9.15]]] }),
      RT("Route 11", [[[15.73, 13.38], [15.73, 14.96], [16.31, 15.35], [20.15, 15.46]]]),
      RT("Route 12", [[[20.15, 15.46], [24.5, 18.23], [24.58, 21.88], [21.81, 23.81]]]),
      SP("Blush Mountain", 23.23, 21.35, "Cave", { stub: [[[24.58, 21.35], [23.54, 21.35]]] }),
      SP("Ula'ula Beach", 24, 23.92, "Area", { alt: ["Secluded Shore"], stub: [[[21.81, 23.81], [23.69, 23.88]]] }),
      RT("Route 13", [[[21.81, 23.81], [18.73, 24.58], [13.35, 26.04], [11.73, 26.35]]]),
      SP("Haina Desert", 15.15, 24.42, "Area", { stub: [[[15.15, 25.46], [15.15, 24.73]]] }),
      SP("Ruins of Abundance", 15.73, 16.92, "Landmark", { stub: [[[15.19, 24.12], [15.69, 17.23]]] }),
      TC("Tapu Village", 11.23, 26.42, "Town"),
      SP("Mount Lanakila", 11.12, 23.23, "Cave", { stub: [[[11.23, 25.96], [11.12, 23.54]]] }),
      TC("The Pokémon League", 11.04, 17.58, "League", { alt: ["Pokémon League"] }),
      RT("Route 14", [[[10.77, 26.73], [9.62, 26.73], [9.62, 28.92], [10.92, 29.58], [12.96, 29.81]]]),
      SP("Abandoned Megamart", 12.5, 28.65, "Landmark", { alt: ["Thrifty Megamart Abandoned Site"], stub: [[[12.58, 29.69], [12.5, 28.96]]] }),
      RT("Route 15", [[[10.77, 26.23], [9.12, 25.85], [8.08, 25.08], [6.69, 25.08], [6.62, 26.35], [5.15, 27.88], [4.12, 26.73], [2.96, 24.42], [2.96, 23.15], [6.42, 21.23], [5.27, 20.19], [4, 19.96]]], { water: true }),
      SP("Aether House", 9.5, 24.19, "Landmark", { stub: [[[9.12, 25.85], [9.46, 24.5]]] }),
      RT("Route 16", [[[4, 19.96], [4, 15.5]]]),
      SP("Ula'ula Meadow", 4, 15.19, "Forest"),
      SP("Lake of the Sunne", 7.12, 14.12, "Lake", { lake: true, alt: ["Lake of the SunneS / Lake of the MooneM", "Lake of the Moone", "Lake of the MooneUS / Lake of the SunneUM"], stub: [[[4.31, 15], [6.81, 14.23]]] }),
      RT("Route 17", [[[4, 14.88], [4, 12.65], [4.12, 12.12], [5, 11.35], [6.42, 10.08], [7.19, 8.81], [7.85, 8.04], [7.85, 7.5], [7.08, 6.62]]]),
      TB("Po Town", 5.72, 5.51, 7.12, 6.41, "Town", { subs: ["Shady House"] }),
    ],
  },

  poni: {
    name: "Poni", source: "Sun/Moon fan map (user-supplied Reddit map of every location; not an official Town Map)",
    vb: VB(0, 0, 22, 20),
    mask: { x: 0, y: 0, res: 0.5, rows: [
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~##~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~######~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~########~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~########~~~#~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~#########~####~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~##################~~~~~~~~~~",
      "~~~~~~~~~~~~~~~####################~~~~~~~~~",
      "~~~~~~~~~~~~~~~####################~~~~~~~~~",
      "~~~~~~~~~~~~~~######################~~~~~~~~",
      "~~~~~~~~~~~~~~#######################~~~~~~~",
      "~~~~~~~~~~~~~#########################~~~~~~",
      "~~~~~~~~~~~~#########################~~~~~~~",
      "~~~~~~~~~~~~##########################~~~~~~",
      "~~~~~~~~~~~###########################~~~~~~",
      "~~~~~~~~~~############################~~~~~~",
      "~~~~~~~~##############################~~~~~~",
      "~~~~~~~##############################~~~~~~~",
      "~~~~~~~~##############################~~~~~~",
      "~~~~~~~###############################~~~~~~",
      "~~~~~~~#############################~~~~~~~~",
      "~~~~~~##############################~~~~~~~~",
      "~~~~~~~#############################~~~~~~~~",
      "~~~~~~~~############################~~~~~~~~",
      "~~~~~~~~#####~~#####################~~~~~~~~",
      "~~~~~~~~#####~~####################~~~~~~~~~",
      "~~~~~~~~######~####################~~~~~~~~~",
      "~~~~#########~~~##############~~#~~~~~~~~~~~",
      "~~~~########~~~~~~~###########~~~~~~~~~~~~~~",
      "~~~~~~###########~~~############~~~~~~~~~~~~",
      "~~~~~~#########~#~~~##~~~######~~~~~~~~~~~~~",
      "~~~~~~########~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~######~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~"
    ] },
    zones: [], labels: [],
    approx: ["Poni Beach", "Exeggutor Island", "Poni Grove", "Poni Plains", "Poni Coast", "Poni Meadow"],
    locs: [
      TC("Seafolk Village", 5.38, 16.15, "Town", { subs: ["Mina's Trial"] }),
      SP("Exeggutor Island", 1.04, 14.5, "Island", { island: true, stubWater: true, stub: [[[4.88, 16.04], [1.35, 14.58]]] }),
      RT("Poni Wilds", [[[5.35, 15.65], [5.35, 11.31]]]),
      SP("Poni Beach", 4.04, 13.35, "Area", { games: ["ultra-sun-ultra-moon"], stub: [[[5.35, 13.35], [4.35, 13.35]]] }),
      RT("Ancient Poni Path", [[[5.35, 11.31], [7.08, 11.35], [7.27, 12.46], [7.85, 12.69], [8.35, 14.42], [8.73, 14.81], [11.42, 14.81]]]),
      SP("Vast Poni Canyon", 11.15, 11.73, "Cave", { subs: ["The Captainless Trial"], stub: [[[11.42, 14.81], [11.35, 12.04]]] }),
      SP("Altar of the Sunne", 8.92, 5.92, "Landmark", { alt: ["Altar of the Moone", "Altar of the SunneS / Altar of the MooneM", "Altar of the SunneUS / Altar of the MooneUM"], stub: [[[10.96, 11.46], [9.12, 6.23]]] }),
      RT("Poni Breaker Coast", [[[12.58, 14.81], [13.08, 15.54], [15.19, 15.58]]]),
      SP("Ruins of Hope", 15.54, 15.58, "Landmark"),
      RT("Poni Grove", [[[11.42, 14.81], [12.85, 14.81], [12.96, 13.08], [15.92, 14.62]]]),
      RT("Poni Plains", [[[15.92, 14.62], [16.04, 11.42], [17.31, 10.15]]]),
      RT("Poni Coast", [[[17.31, 10.15], [18.35, 9.12], [17.58, 7.58]]]),
      RT("Poni Meadow", [[[17.31, 10.15], [16.42, 9.88]]]),
      SP("Resolution Cave", 14.62, 7.31, "Cave", { stub: [[[16.42, 9.88], [14.81, 7.58]]] }),
      RT("Poni Gauntlet", [[[17.58, 7.58], [16.69, 6.04], [11.23, 4.12]]]),
      SP("Battle Tree", 10.92, 4, "Landmark"),
    ],
  },

  borrius: {
    name: "Borrius", source: "Unbound Town Map (labels from a fan overlay of it)",
    vb: VB(-0.5, -0.5, 23, 16),
    mask: { x: -0.5, y: -0.5, res: 0.5, rows: [
      "~~~~~~~~~~~~~~~~~~~~~##~~~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~~#####~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~######~~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~#######~~~~~~~~~~~~~~~~~~~~",
      "~~~~~~~~~~~~~~~~~~~######~~~~~~~~~~~~~~~~~~~~~",
      "~#~~~~~~~~~~~~~~~~~~#####~~~~~~~~~~~~###~~~###",
      "~###~~~~~~~##~~~~~~~####~~~~~~~~~~~~~###~~####",
      "#####~~~~~~###~#########~~~~~~~#~~~~####~~####",
      "#####~~~~~##############~~~~~~###~~~####~~####",
      "#####~~~~~#########~####~~~~~#####~~##########",
      "####~~~~~~##################~######~##########",
      "####~~~~##~############~~###~~####~~##########",
      "~##~~~~###~############~~####~~##~~~##########",
      "~##~~~#######~~#~##~~~#~####~~~##~~~##########",
      "####~########~~~############~~~##~~~##########",
      "####~########~~~~###########~~~~~~~~~#########",
      "#############~~~~###########~~~~~~~~~#####~~##",
      "##########~~~~~~~######~####~~~~~~~~~~~~~~~~~~",
      "##########~~~~~~~######~####~~~~~~~~~~~~~~~~~~",
      "####~####~~~~~~~~######~~###~~~~#~~~~~~~~~~~~~",
      "#######~~~#~~~~~########~##~#######~~~~#~~~~~~",
      "#######~~~~~~~~~~#################~~~~~##~~~~~",
      "~######~~~~~~~~~~#################~~~~####~~~~",
      "#####~~###~##~~~#########~~#######~~~~####~~~~",
      "#####~~##################~~~~~~~~~~~~~~##~~~~~",
      "#####~~~~~~##############~~~~~~~~~~~~~~~~~~~~~",
      "#####~~~~~~~~############~~~~~~~~~~~~~~~~~~~~~",
      "#########~~~~~~~###########~~~~~#~~~~~##~~~~~~",
      "#########~~#################~~~~###~~###~~~~~~",
      "~###########################~~~####~~###~~~~~~",
      "~###########################~~~~###~~###~~~~~~",
      "~###########~###########~##~~~~~~#~~~~#~~~~~~~"
    ] },
    zones: [Z("snow", 9.5, 0.5, 2, 3), Z("sand", 9, 7, 3, 2.5)],
    labels: [],
    // spots the overlay labels loosely (a word beside the road, not a tile) or that the list implies
    offmap: { "Distortion World": "A separate dimension; Hoopa sends you there from Vivill Town", "Cube Space": "Not shown on the Town Map, and the walkthrough doesn't say where it is" },
    approx: ["Safari Zone", "Cliff Cave", "Lost Tunnel", "Icicle Cave", "Icy Hole", "Flower Paradise", "Cinder Volcano", "Frozen Forest", "Frost Mountain", "Valley Cave", "Tomb of Borrius", "Crystal Peak", "Ruins of Void"],
    locs: [
      TC("Frozen Heights", 10.5, 1.5, "Town", { subs: ["Shadow Base"] }),
      RT("Route 1", [[[10.5, 1.95], [10.5, 3.05]]]),
      TC("Bellin Town", 10.5, 3.5, "Town"),
      SP("Icicle Cave", 10.5, 4.45, "Cave", { passage: [[[10.5, 3.95], [10.5, 5.05]]] }),
      SP("Icy Hole", 11.45, 4.1, "Cave", { stub: [[[10.85, 4.35], [11.1, 4.2]]] }),
      RT("Route 2", [[[8.95, 5.5], [10.5, 5.5], [10.95, 5.5]]]),
      RT("Route 15", [[[10.95, 5.5], [12.05, 5.5]]], { water: true }),
      TC("Dresco Town", 8.5, 5.5, "Town", { subs: ["Dresco Gym"] }),
      RT("Route 3", [[[8.5, 5.05], [8.5, 3.0]]]),
      SP("Flower Paradise", 8.5, 2.55, "Area"),
      SP("Grim Woods", 7.5, 5.5, "Forest", { passage: [[[6.95, 5.5], [8.05, 5.5]]] }),
      RT("Route 4", [[[5.5, 5.5], [6.95, 5.5]]]),
      SP("Cinder Volcano", 5.6, 3.7, "Cave", { subs: ["Cinder Volcano Depths"], stub: [[[5.5, 5.5], [5.55, 4.1]]] }),
      RT("Route 5", [[[5.5, 5.5], [5.5, 6.5], [3.5, 6.5], [3.5, 8.05]]], { subs: ["Pokémon Daycare"] }),
      TC("Crater Town", 3.5, 8.5, "Town", { subs: ["KBT Expressway", "Crater Gym"] }),
      SP("Valley Cave", 2.4, 8.55, "Cave", { stub: [[[3.05, 8.5], [2.8, 8.55]]] }),
      RT("Route 6", [[[3.5, 8.95], [3.5, 10.5]]]),
      RT("Route 7", [[[3.5, 10.5], [0.5, 10.5]]]),
      RT("Route 8", [[[0.5, 10.5], [0.5, 4.95]]]),
      SP("Frost Mountain", 1.45, 7.6, "Cave", { alt: ["Frozen Mtn."], stub: [[[0.5, 7.6], [1.05, 7.6]]] }),
      TC("Blizzard City", 0.5, 4.5, "City", { subs: ["Blizzard City Gym"] }),
      SP("Frozen Forest", 1.5, 4.55, "Forest", { stub: [[[0.95, 4.5], [1.1, 4.52]]] }),
      SP("Underground Pass", 0.5, 11.5, "Cave", { passage: [[[0.5, 10.5], [0.5, 12.1]]] }),
      RT("Route 9", [[[0.5, 12.1], [0.5, 14.5], [2.05, 14.5]]]),
      TC("Tehl Town", 2.5, 14.5, "Town"),
      RT("Route 10", [[[2.95, 14.5], [6.05, 14.5]]]),
      RT("Auburn Waterway", [[[2.5, 10.5], [2.5, 12.5], [4.5, 12.5], [4.5, 14.5]]], { water: true }),
      TC("Fallshore City", 6.5, 14.5, "City", { subs: ["Fallshore Gym"] }),
      RT("Route 11", [[[6.95, 14.5], [9.05, 14.5]]]),
      TC("Epidimy Town", 9.5, 14.5, "Town"),
      SP("Cliff Cave", 8.0, 13.45, "Cave", { stub: [[[8.0, 14.5], [8.0, 13.85]]] }),
      SP("Lost Tunnel", 3.5, 13.5, "Cave", { stub: [[[3.5, 12.5], [3.5, 13.1]]] }),
      SP("Thundercap Mountain", 10.7, 14.5, "Cave", { passage: [[[9.95, 14.5], [12.05, 14.5]]] }),
      TC("Antisis City", 12.5, 14.5, "City", { subs: ["Antisis Port", "Antisis Sewers", "Ferrothorn Turf", "Antisis Gym"] }),
      RT("Route 16", [[[12.5, 10.5], [12.5, 14.05]]], { water: true }),
      TB("Dehara City", 8.05, 6.8, 8.95, 8.7, "City", { subs: ["Dehara Gym", "Rift Cave"] }),
      RT("Route 12", [[[8.5, 8.7], [8.5, 12.05]], [[8.5, 12.95], [8.5, 14.5]]]),
      TC("Tarmigan Town", 8.5, 12.5, "Town", { subs: ["Tarmigan Mansion"] }),
      RT("Route 13", [[[8.05, 7.5], [6.5, 7.5], [6.5, 10.5]]], { water: true }),
      RT("Route 14", [[[3.5, 10.5], [8.5, 10.5]]], { water: true }),
      SP("Ruins of Void", 4.5, 9.45, "Landmark", { alt: ["Ruins of Void (Post-Game)"], stub: [[[4.5, 10.5], [4.5, 9.85]]] }),
      RT("The Great Desert", [[[8.95, 7.5], [12.05, 7.5]]], { alt: ["Great Desert"] }),
      SP("Tomb of Borrius", 9.5, 8.4, "Landmark", { stub: [[[9.5, 7.5], [9.5, 8.0]]] }),
      TC("Vivill Town", 12.5, 5.5, "Town", { subs: ["Vivill Warehouse"] }),
      SP("Vivill Woods", 12.5, 6.5, "Forest", { passage: [[[12.5, 5.95], [12.5, 7.05]]] }),
      TC("Gurun Town", 12.5, 7.5, "Town"),
      RT("Route 17", [[[12.5, 7.95], [12.5, 10.5], [15.05, 10.5]]]),
      TC("Seaport City", 15.5, 10.5, "City", { subs: ["Seaport Warehouses", "Battle Frontier"] }),
      RT("Route 18", [[[12.95, 7.5], [15.5, 7.5]]], { water: true }),
      SP("Victory Road", 15.5, 6.5, "Cave", { passage: [[[15.5, 7.5], [15.5, 5.95]]] }),
      TC("Pokémon League", 15.5, 5.5, "League"),
      TC("Magnolia Town", 18.5, 3.5, "Town"),
      SP("Magnolia Fields", 19.75, 3.5, "Area", { passage: [[[18.95, 3.5], [21.05, 3.5]]] }),
      TC("Redwood Village", 21.5, 3.5, "Town", { subs: ["Redwood Gym"] }),
      SP("Redwood Forest", 21.5, 4.95, "Forest", { passage: [[[21.5, 3.95], [21.5, 6.05]]] }),
      TC("Cube Corp.", 21.5, 6.5, "Landmark"),
      RT("Cootes Bog", [[[18.5, 3.95], [18.5, 7.05]]]),
      SP("Crystal Peak", 19.6, 5.6, "Cave", { stub: [[[18.5, 5.55], [19.2, 5.6]]] }),
      TC("Polder Town", 18.5, 7.5, "Town", { subs: ["Polder Gym"] }),
      SP("Safari Zone", 19.6, 7.5, "Area", { stub: [[[18.95, 7.5], [19.2, 7.5]]] }),
      SP("Glimmer Isle", 19.6, 11.5, "Island", { island: true }),
      SP("Fullmoon Island", 15.6, 14.4, "Island", { island: true }),
      SP("Newmoon Island", 18.6, 14.4, "Island", { island: true }),
    ],
  },
};

// ---------- Name matching ----------
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/\s*\(revisited\)/g, "").replace(/,\s*revisited\)/g, ")").replace(/\s+/g, " ").trim();

let activeGame = null;
// ---------- Line alignment (fix-align.js) ----------
const AIM = 0.6;  // a diagonal route end is re-aimed only if its line already passes this close to the centre
function alignLines(L, log, skipped) {
  const towns = L.locs.filter(t => t.type === "town"), spots = L.locs.filter(t => t.type !== "town" && t.type !== "route");
  const polys = [];
  for (const t of L.locs) {
    if (t.type === "route") for (const ln of t.lines) polys.push({ ln, own: t, kind: "route" });
    for (const ln of t.passage || []) polys.push({ ln, own: t, kind: "passage" });
    for (const ln of t.stub || []) polys.push({ ln, own: t, kind: "stub" });
  }
  const attach = (p, own) => {
    let best = null;
    for (const t of towns) {
      if (p[0] < t.x - 0.4 || p[0] > t.x + t.w + 0.4 || p[1] < t.y - 0.4 || p[1] > t.y + t.h + 0.4) continue;
      const c = [t.x + t.w / 2, t.y + t.h / 2], d = Math.hypot(p[0] - c[0], p[1] - c[1]);
      if (!best || d < best.d) best = { t, c, d, town: true };
    }
    for (const t of spots) {
      const c = [t.x, t.y], d = Math.hypot(p[0] - c[0], p[1] - c[1]);
      if (d <= 1.1 && (!best || d < best.d)) best = { t, c, d, town: false };
    }
    return best;
  };
  const orient = (p, q) => { const dx = Math.abs(p[0] - q[0]), dy = Math.abs(p[1] - q[1]); return dy <= dx * 0.14 ? "H" : dx <= dy * 0.14 ? "V" : "D"; };
  const sideOf = (p, t) => p[0] <= t.x + 0.05 ? "L" : p[0] >= t.x + t.w - 0.05 ? "R" : p[1] <= t.y + 0.05 ? "T" : p[1] >= t.y + t.h - 0.05 ? "B" : "in";
  const allPts = polys.flatMap(P => P.ln.map(pt => ({ P, pt })));
  const segD = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const onOtherSeg = (pt, P) => polys.some(Q => Q !== P && Q.ln.some((a, k) => k > 0 && segD(pt, Q.ln[k - 1], a) < 0.06 && Math.hypot(pt[0] - a[0], pt[1] - a[1]) >= 0.06 && Math.hypot(pt[0] - Q.ln[k - 1][0], pt[1] - Q.ln[k - 1][1]) >= 0.06));
  const isJunction = (pt, P) => allPts.some(o => o.P !== P && Math.hypot(o.pt[0] - pt[0], o.pt[1] - pt[1]) < 0.06);
  const ends = [];
  for (const P of polys) {
    if (P.ln.length < 2) continue;
    for (const i of [0, P.ln.length - 1]) {
      const j = i === 0 ? 1 : P.ln.length - 2, a = attach(P.ln[i], P.own);
      if (a) ends.push({ P, i, j, a, o: orient(P.ln[i], P.ln[j]) });
    }
  }
  const sideCount = new Map();
  for (const e of ends) if (e.a.town && e.o !== "D") { const k = e.a.t.name + "|" + sideOf(e.P.ln[e.i], e.a.t) + e.o; sideCount.set(k, (sideCount.get(k) || 0) + 1); }
  const want = (e) => {
    const p = e.P.ln[e.i];
    if (e.o === "D") return null;
    const ax = e.o === "H" ? 1 : 0, sh = e.a.c[ax] - p[ax];
    if (e.a.town && sideCount.get(e.a.t.name + "|" + sideOf(p, e.a.t) + e.o) > 1) return null;
    if (Math.abs(sh) > (e.a.town ? Math.min(e.a.t.w, e.a.t.h) / 2 : 1.1)) return null;
    return { ax, sh };
  };
  const done = new Set();
  for (const e of ends) {
    if (done.has(e)) continue;
    const ln = e.P.ln, p = ln[e.i];
    if (isJunction(p, e.P)) continue;
    if (e.o === "D") {
      if (Math.hypot(p[0] - e.a.c[0], p[1] - e.a.c[1]) < 0.02) continue;
      const q = ln[e.j], dx = p[0] - q[0], dy = p[1] - q[1], len = Math.hypot(dx, dy) || 1;
      const perp = Math.abs((e.a.c[0] - q[0]) * dy - (e.a.c[1] - q[1]) * dx) / len;
      if (e.P.kind !== "stub" && perp > AIM) { skipped.push(e.P.own.name + " -> " + e.a.t.name + " (not aimed: " + perp.toFixed(2) + ")"); continue; }
      log.push(e.P.own.name + " -> " + e.a.t.name + " (aimed at centre, was " + perp.toFixed(2) + " off)"); ln[e.i] = [...e.a.c];
      continue;
    }
    const w = want(e);
    if (!w || Math.abs(w.sh) < 0.02) continue;
    let sh = w.sh;
    // a bend shared with other lines moves with the shift only when every other line meets it at a right angle
    // (that just lengthens or shortens it); otherwise the line is left alone
    if (onOtherSeg(ln[e.j], e.P) || onOtherSeg(p, e.P)) { skipped.push(e.P.own.name + " -> " + e.a.t.name + " (end sits on another line)"); continue; }
    const carry = [];
    if (isJunction(ln[e.j], e.P)) {
      const jp = ln[e.j], perpAx = e.o === "H" ? "V" : "H"; let ok = true;
      for (const Q of polys) if (Q !== e.P) Q.ln.forEach((pt, k) => {
        if (Math.hypot(pt[0] - jp[0], pt[1] - jp[1]) >= 0.06) return;
        if (k !== 0 && k !== Q.ln.length - 1 || Q.kind === "route") { ok = false; return; }  // route junctions carry a waypoint dot: leave them
        const nk = k === 0 ? 1 : k - 1, nb = Q.ln[nk];
        if (!nb) { ok = false; return; }
        if (orient(pt, nb) === perpAx) { carry.push([Q.ln, k]); return; }
        // a parallel first leg travels with the shift if the leg after it is at a right angle
        const nk2 = k === 0 ? 2 : k - 2, nb2 = Q.ln[nk2];
        if (orient(pt, nb) === e.o && nb2 && orient(nb, nb2) === perpAx) carry.push([Q.ln, k], [Q.ln, nk]); else ok = false;
      });
      if (!ok) { skipped.push(e.P.own.name + " -> " + e.a.t.name + " (bend is a junction)"); continue; }
    }
    if (ln.length === 2) {
      const other = ends.find(x => x !== e && x.P === e.P);
      if (other) {
        const w2 = other.o === e.o ? want(other) : null;
        if (!w2 || Math.abs(w2.sh - sh) > 0.12) { skipped.push(e.P.own.name + " -> " + e.a.t.name + " (other end differs)"); continue; }
        sh = (sh + w2.sh) / 2; done.add(other);
      }
    }
    ln[e.i] = ln[e.i].map((v, k) => k === w.ax ? +(v + sh).toFixed(2) : v);
    ln[e.j] = ln[e.j].map((v, k) => k === w.ax ? +(v + sh).toFixed(2) : v);
    for (const [Ql, k] of carry) Ql[k] = Ql[k].map((v, kk) => kk === w.ax ? +(v + sh).toFixed(2) : v);
    log.push(e.P.own.name + " -> " + e.a.t.name + " (shifted " + sh.toFixed(2) + ")");
  }
}
globalThis.__aligned = {}; globalThis.__alignSkipped = {};
if (!/noalign/.test((globalThis.location && location.search) || "")) for (const [r, L] of Object.entries(LAYOUTS)) { alignLines(L, (globalThis.__aligned[r] = []), (globalThis.__alignSkipped[r] = [])); }

const visible = (e) => !e.games || e.games.includes(activeGame) || e.games.includes((GAMES[activeGame] && GAMES[activeGame].base) || activeGame);
const INDEX = {};
function buildIndex() {
for (const [id, L] of Object.entries(LAYOUTS)) {
  const byName = new Map(), byAlt = new Map(), bySub = new Map();
  for (const e of L.locs) {
    if (!visible(e)) continue;
    byName.set(norm(e.name), e);
    for (const a of e.alt || []) { const k = norm(a); if (!byAlt.has(k)) byAlt.set(k, []); byAlt.get(k).push(e); }
    for (const s of e.subs || []) bySub.set(norm(s), e);
  }
  INDEX[id] = { byName, byAlt, bySub, towns: L.locs.filter(e => e.type === "town" && visible(e)) };
}
}
const isVR = (e) => /^victory road/i.test(e.name);
function gymHost(region, k) {
  if (!k.endsWith(" gym")) return null;
  const prefix = k.slice(0, -4);
  return INDEX[region].towns.find(t => { const n = norm(t.name); return n === prefix || n.startsWith(prefix + " "); }) || null;
}

// hack lists spell places their own way; map them onto the vanilla map's names (per game)
const HACK_ALIAS = {
  "renegade-platinum": { "route 210": "Route 210 (whole)", "pokemon league": "Pokémon League (south)" },
  "run-and-bun": { "pokemon league": "Ever Grande City", "magma hideout": "Team Magma Hideout", "aqua hideout": "Team Aqua Hideout" },
  "emerald-kaizo": { "route 104 (south)": "Route 104", "route 104 (north)": "Route 104", "elite four": "Ever Grande City", "magma hideout": "Team Magma Hideout", "aqua hideout": "Team Aqua Hideout", "mossdeep space center": "Space Center" },
  "bb2-vw2-redux": { "virbank complex - outside": "Virbank Complex", "virbank complex - inside": "Virbank Complex", "castelia city gardens": "Castelia City",
    "driftveil drawbridge charizard bridge": "Driftveil Drawbridge", "giant's chasm": "Giant Chasm", "pinwheel forest - inside": "Pinwheel Forest", "pinwheel forest - outside": "Pinwheel Forest", "striation city": "Striaton City",
    "dreamyard": "The Dreamyard", "marvellous bridge": "Marvelous Bridge" },
};
const loose = (k) => k.replace(/[.'’]/g, "");
function keyer(gid, regions) {
  const al = HACK_ALIAS[gid] || {}, lk = new Map();
  for (const r of regions) for (const m of [INDEX[r].byName, INDEX[r].byAlt]) for (const k of m.keys()) if (!lk.has(loose(k))) lk.set(loose(k), k);
  return (raw) => { const k = norm(raw); if (al[k]) return norm(al[k]); if (!GAMES[gid].hack) return k; return lk.get(loose(k)) || k; };
}
function resolveGame(gid) {
  const game = GAMES[gid];
  const list = LISTS[game.list];
  const regions = game.regions;
  const out = { id: gid, game, regions, total: 0, entries: [], byRegion: {}, rawNode: new Map() };
  for (const r of regions) out.byRegion[r] = { nodes: new Map(), unplaced: [], subs: new Map() };
  let cur = regions[0], pos = 0;
  for (const raw of list) {
    const m = raw.match(/^\[region:(\w+)\]$/);
    if (m) { if (regions.includes(m[1])) cur = m[1]; continue; }
    out.entries.push({ raw, pos: ++pos, region: cur });
  }
  out.total = pos;
  const tryOrder = (r) => [r, ...regions.filter(x => x !== r)];
  const addNode = (r, entry, e) => {
    const RR = out.byRegion[r];
    let n = RR.nodes.get(entry.name);
    if (!n) { n = { key: entry.name, entry, region: r, names: [], positions: [], first: Infinity }; RR.nodes.set(entry.name, n); }
    if (e) {
      if (!n.names.includes(e.raw)) n.names.push(e.raw);
      n.positions.push(e.pos); n.first = Math.min(n.first, e.pos);
      out.rawNode.set(e.pos, n);
    }
    return n;
  };
  const twin = (r, t, n0) => { const RR = out.byRegion[r]; if (!RR.nodes.has(t.name)) RR.nodes.set(t.name, { key: t.name, entry: t, region: r, names: n0.names, positions: n0.positions, first: n0.first, twinOf: n0.key }); };
  const keyOf = keyer(gid, regions);
  const pending = [];
  const covered = new Set();  // layout places drawn through a combined-route node
  for (const e of out.entries) {
    const k = keyOf(e.raw);
    // a layout entry marked "prefer" wins over the list's region tag (e.g. GSC's Victory Road, which the list files under Kanto but sits at the top of Route 26 on the Johto map)
    const r = regions.find(r => INDEX[r].byName.get(k)?.prefer) || tryOrder(e.region).find(r => INDEX[r].byName.has(k) && !INDEX[r].byName.get(k).landmark) || tryOrder(e.region).find(r => INDEX[r].byName.has(k));
    if (r) addNode(r, INDEX[r].byName.get(k), e); else pending.push(e);
  }
  for (const e of pending) {
    const k = keyOf(e.raw);
    let done = false;
    for (const r of tryOrder(e.region)) {
      const targets = INDEX[r].byAlt.get(k);
      if (targets) {
        const existing = targets.filter(t => out.byRegion[r].nodes.has(t.name));
        if (targets.length === 1 || existing.length) addNode(r, existing[0] || targets[0], e);
        else if (targets.every(t => t.type === "route")) {
          targets.forEach(t => covered.add(t));
          addNode(r, { name: e.raw, type: "route", lines: targets.flatMap(t => t.lines), water: targets.every(t => t.water) }, e);
        } else { const n0 = addNode(r, targets[0], e); for (const t of targets.slice(1)) twin(r, t, n0); }
        done = true; break;
      }
      const host = INDEX[r].bySub.get(k) || gymHost(r, k);
      if (host) {
        const RR = out.byRegion[r];
        addNode(r, host, null);
        if (!RR.subs.has(host.name)) RR.subs.set(host.name, []);
        if (!RR.subs.get(host.name).includes(e.raw)) RR.subs.get(host.name).push(e.raw);
        done = true; break;
      }
    }
    if (!done && !out.byRegion[e.region].unplaced.includes(e.raw)) out.byRegion[e.region].unplaced.push(e.raw);
  }
  for (const r of regions) for (const t of LAYOUTS[r].locs) {
    const RR = out.byRegion[r];
    if (t.with && (!t.games || t.games.includes(gid) || t.games.includes(GAMES[gid].base || gid)) && !RR.nodes.has(t.name) && RR.nodes.has(t.with)) { const n0 = RR.nodes.get(t.with); twin(r, t, n0.twinOf ? RR.nodes.get(n0.twinOf) : n0); }
  }
  // drawn but not in this game's list: still a clickable place, with no data
  for (const r of regions) for (const t of LAYOUTS[r].locs) {
    const RR = out.byRegion[r];
    if (covered.has(t) || RR.nodes.has(t.name)) continue;
    if (t.landmark && regions.some(x => x !== r && out.byRegion[x].nodes.has(t.name))) continue;
    if (t.games && !t.games.includes(gid) && !t.games.includes(GAMES[gid].base || gid)) continue;
    RR.nodes.set(t.name, { key: t.name, entry: t, region: r, names: [], positions: [], first: Infinity, offList: true });
  }
  // drawn but not in this game's list: still a clickable place, with no data
  for (const r of regions) for (const t of LAYOUTS[r].locs) {
    const RR = out.byRegion[r];
    if (t.landmark || covered.has(t) || RR.nodes.has(t.name)) continue;
    if (t.games && !t.games.includes(gid) && !t.games.includes(GAMES[gid].base || gid)) continue;
    RR.nodes.set(t.name, { key: t.name, entry: t, region: r, names: [], positions: [], first: Infinity, offList: true });
  }
  // sample run
  out.enc = new Map();
  const listed = new Set(out.entries.map(e => norm(e.raw)));
  for (const [name, species, level, outcome] of SAMPLES[game.sample] || []) {
    let k = norm(name);
    if (!listed.has(k)) for (const r of regions) { const n = out.byRegion[r].nodes.get(name); if (n) { k = norm(n.names[0]); break; } }
    if (!out.enc.has(k)) out.enc.set(k, { species, level, outcome });
  }
  const firstPos = new Map();
  for (const e of out.entries) { const k = norm(e.raw); if (out.enc.has(k) && !firstPos.has(k)) firstPos.set(k, e.pos); }
  const last = Math.max(0, ...firstPos.values());
  out.viewed = new Set(out.entries.filter(e => e.pos < last && !out.enc.has(norm(e.raw))).map(e => norm(e.raw)));
  // towns numbered in story order, per region
  for (const r of regions) {
    const towns = [...out.byRegion[r].nodes.values()].filter(n => n.entry.type === "town").sort((a, b) => a.first - b.first);
    out.byRegion[r].towns = towns;
    out.byRegion[r].townNum = new Map(towns.map((n, i) => [n.key, i + 1]));
    const at = (n) => (Number.isFinite(n.first) ? n.first : Infinity);
    out.byRegion[r].all = [...out.byRegion[r].nodes.values()].filter(n => !n.twinOf).sort((a, b) => at(a) - at(b) || a.key.localeCompare(b.key));
  }
  return out;
}


const pts = (line) => line.map(p => p.join(",")).join(" ");
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function lineDist(px, py, line) {
  let d = Infinity;
  for (let i = 0; i < line.length - 1; i++) d = Math.min(d, segDist(px, py, ...line[i], ...line[i + 1]));
  return d;
}
function rectDist(px, py, r) {
  const dx = Math.max(r.x - px, 0, px - (r.x + r.w));
  const dy = Math.max(r.y - py, 0, py - (r.y + r.h));
  return Math.hypot(dx, dy);
}
function anchor(e) {
  if (e.type === "town") return [e.x + e.w / 2, e.y + e.h / 2];
  if (e.type === "spot") return [e.x, e.y];
  const line = e.lines.reduce((a, b) => (len(b) > len(a) ? b : a));
  let half = len(line) / 2;
  for (let i = 0; i < line.length - 1; i++) {
    const l = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
    if (half <= l) { const t = half / l; return [line[i][0] + t * (line[i + 1][0] - line[i][0]), line[i][1] + t * (line[i + 1][1] - line[i][1])]; }
    half -= l;
  }
  return line[0];
}
function len(line) { let s = 0; for (let i = 0; i < line.length - 1; i++) s += Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]); return s; }


function buildTerrain(L, entries) {
  const { x: X0, y: Y0, w: W, h: H } = L.vb, BUF = 1.3, M = L.mask, KK = M ? K : 1;
  const maskAt = (cx, cy) => {
    if (!M) return undefined;
    const RS = KK * (M.res || 1);
    let tx = Math.floor(cx / RS) - M.x / (M.res || 1), ty = Math.floor(cy / RS) - M.y / (M.res || 1);
    const w = M.rows[0].length, h = M.rows.length;
    // the view keeps half a tile of margin around the map: extend the edge tiles into it
    if (tx === -1) tx = 0; if (tx === w) tx = w - 1; if (ty === -1) ty = 0; if (ty === h) ty = h - 1;
    if (ty < 0 || ty >= h || tx < 0 || tx >= w) return undefined;
    return M.rows[ty][tx];
  };
  const grid = [], zch = [];
  for (let j = 0; j < H; j++) {
    grid.push([]); zch.push([]);
    for (let i = 0; i < W; i++) {
      const cx = X0 + i + 0.5, cy = Y0 + j + 0.5, mc = maskAt(cx, cy);
      let land = false, water = false, lake = false;
      for (const e of entries) {
        if (!land) {
          if (e.type === "town" && rectDist(cx, cy, e) <= (mc === undefined ? BUF : 0.2)) land = true;
          else if (e.type === "route" && !e.water && e.lines.some(ln => lineDist(cx, cy, ln) <= (mc === undefined ? BUF : 0.45))) land = true;
          else if (e.type === "spot" && mc === undefined && Math.hypot(cx - e.x, cy - e.y) <= (e.island ? 0.8 : BUF)) land = true;
          else if (e.type === "spot" && e.island && Math.hypot(cx - e.x, cy - e.y) <= 0.8) land = true;
        }
        if (e.type === "route" && e.water && e.lines.some(ln => lineDist(cx, cy, ln) <= 0.55)) water = true;
        if (e.lake && Math.hypot(cx - e.x, cy - e.y) <= 0.75) lake = true;
      }
      if (mc !== undefined && mc !== "~") land = true;
      zch[j].push(mc);
      grid[j].push(lake ? "lake" : water ? "water" : land ? "land" : "sea");
    }
  }
  const seen = grid.map(r => r.map(() => false));
  const q = [];
  for (let i = 0; i < W; i++) q.push([i, 0], [i, H - 1]);
  for (let j = 0; j < H; j++) q.push([0, j], [W - 1, j]);
  while (q.length) {
    const [i, j] = q.pop();
    if (i < 0 || j < 0 || i >= W || j >= H || seen[j][i]) continue;
    const c = grid[j][i];
    if (c === "land" || c === "lake") continue;
    seen[j][i] = true;
    q.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
  }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (grid[j][i] === "sea" && !seen[j][i]) grid[j][i] = "land";

  const forests = entries.filter(e => e.kind === "Forest");
  const CH = { "^": "mtn", "*": "snow", ":": "sand" };
  const zoneAt = (x, y, mc) => {
    if (CH[mc]) return CH[mc];
    for (const z of L.zones || []) if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return z.t;
    if (forests.some(f => Math.hypot(x + 0.5 - f.x, y + 0.5 - f.y) <= 1.2)) return "forest";
    return null;
  };
  const paths = { land: "", edge: "", mtn: "", snow: "", sand: "", forest: "", lake: "" };
  const isLand = (i, j) => j >= 0 && i >= 0 && j < H && i < W && grid[j][i] === "land";
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const c = grid[j][i], x = X0 + i, y = Y0 + j, sq = `M${x} ${y}h1v1h-1z`;
    if (c === "lake") { paths.lake += sq; continue; }
    if (c !== "land") continue;
    paths.land += sq;
    if (!isLand(i, j + 1)) paths.edge += `M${x} ${y + 0.78}h1v0.22h-1z`;
    const z = zoneAt(x, y, zch[j][i]);
    if (z) paths[z] += sq;
  }
  const g = el("g", {}, svg);
  el("rect", { x: X0, y: Y0, width: W, height: H, class: "terrain-sea" }, g);
  for (const k of ["land", "snow", "sand", "forest", "mtn", "edge", "lake"]) el("path", { d: paths[k], class: "terrain-" + k }, g);
  let gl = "";
  const gx0 = Math.ceil(X0 / KK) * KK, gy0 = Math.ceil(Y0 / KK) * KK;
  for (let x = gx0; x <= X0 + W; x += KK) gl += `M${x} ${Y0}v${H}`;
  for (let y = gy0; y <= Y0 + H; y += KK) gl += `M${X0} ${y}h${W}`;
  el("path", { d: gl, class: "gridlines" }, g);
}


function hasGym(n) {
  const subs = G.byRegion[n.region].subs.get(n.key) || [];
  return subs.some(s => / gym$/i.test(s));
}
const SMALL = new Set(["of", "the", "and", "in", "on", "at", "to", "a"]);
const FIXED = { "s.s.": "S.S.", "p2": "P2", "pokemon": "Pokémon", "pokemon's": "Pokémon's", "tv": "TV" };
function prettyName(raw) {
  if (raw !== raw.toLowerCase()) return raw;
  return raw.split(" ").map((w, i) => {
    if (FIXED[w]) return FIXED[w];
    if (i > 0 && SMALL.has(w)) return w;
    return w.replace(/^([(]?)(\p{L})/u, (m, p, c) => p + c.toUpperCase());
  }).join(" ");
}
function displayName(n) {
  if (n.names.length === 1) return prettyName(n.names[0].replace(/\s*\((?:R|r)evisited\)/, ""));
  return n.entry.name;
}


  return {
    GAMES, LAYOUTS, K, resolveGame, norm, visible, isVR, lineDist, pts, buildTerrain, hasGym, prettyName, displayName,
    setActiveGame: (g) => { activeGame = g; buildIndex(); },
    setSvg: (s) => { svg = s; },
    setG: (g) => { G = g; },
  };
};
