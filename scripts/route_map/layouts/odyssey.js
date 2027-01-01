// Map layout for Pokémon Odyssey, a rom hack with its own world. build.js adds it to the mock's layouts.
//
// Sea of Galazeah: island positions are traced from the picture in the "Sea Map" tab of the boss workbook, 30 pixels
// to a unit: https://docs.google.com/spreadsheets/d/1XsXn87pb3vMSFTrtQerWnfmf1SAAMRzVoeT1wQ9uwug
// Where places sit on an island, and the ship lanes, are schematic. Auburn Thicket stands for the island of Gorenil
// (the workbook's "Sidequests" tab puts it there).
//
// Yggdrasil Labyrinth: nobody has published a map of it, so this is a diagram, one row per stratum in the order the
// player explores it. Distances and directions mean nothing. Places whose position isn't documented anywhere are in
// a row of their own at the bottom.
const route = (name, lines, o = {}) => ({ name, type: "route", lines, ...o });
const town = (name, cx, cy, o = {}) => ({ name, type: "town", x: cx - 0.9, y: cy - 0.9, w: 1.8, h: 1.8, kind: "Town", ...o });
const spot = (name, x, y, kind, o = {}) => ({ name, type: "spot", x, y, kind, ...o });

const sea = {
  name: "Sea of Galazeah", source: "Sea Map tab, Pokémon Odyssey boss workbook", vb: { x: 2, y: 0, w: 60, h: 30 },
  zones: [], labels: [], approx: [],
  locs: [
    town("Fibernia", 16, 22.7),
    spot("Fibernia Woods", 18.4, 22.2, "Forest", { stub: [[[16.9, 22.5], [17.8, 22.3]]] }),
    spot("Fibernia Promontory", 16, 25, "Area", { stub: [[[16, 23.6], [16, 24.4]]] }),
    town("Talrega", 30.7, 13.3),
    spot("Yggdrasil (outside)", 30.3, 10, "Landmark", { stub: [[[30.5, 12.4], [30.3, 10.6]]] }),
    spot("Talrega Farm", 32.9, 12.3, "Area", { stub: [[[31.6, 12.9], [32.3, 12.6]]] }),
    spot("Seaside Grotto", 28.8, 15.4, "Cave", { stub: [[[30, 14.2], [29.2, 15]]] }),
    spot("Coastal Road", 31.2, 15.9, "Area", { stub: [[[30.9, 14.2], [31.1, 15.3]]] }),
    spot("Varley Woods", 14.2, 13.7, "Forest"),
    spot("Waterfall Wood", 9.3, 16.4, "Forest"),
    spot("Northern Atoll", 24.2, 2.7, "Island"),
    spot("Jagged Mountain", 49.6, 14.7, "Landmark"),
    spot("Arundel Woods", 58.6, 7.2, "Forest"),
    spot("Maple Island", 22.8, 23.7, "Island"),
    town("Aqua Resort", 44.6, 19.3),
    town("Charon", 54.2, 20.2),
    spot("Brigit Farm", 52, 19.2, "Area", { stub: [[[53.3, 19.9], [52.6, 19.5]]] }),
    spot("Auburn Thicket", 29.4, 20.3, "Forest"),
    spot("Pirate Island", 6.9, 27, "Island"),
    spot("Faraway Island", 5.2, 3.6, "Island"),
    spot("Cave of Ages", 7.4, 3.6, "Cave", { stub: [[[5.8, 3.6], [6.8, 3.6]]] }),
    // On the sea map but not in the encounter data.
    spot("Sea Temple", 42.8, 27.1, "Landmark"),
    route("Sea of Galazeah", [
      [[31.2, 17.2], [31.2, 18.2], [36, 18.2], [41, 18.2], [43.3, 18.9]],
      [[16, 21.4], [16, 18.2], [31.2, 18.2]],
      [[14.2, 15], [14.2, 18.2], [16, 18.2]],
      [[10.6, 16.6], [14.2, 16.6]],
      [[22.8, 22.4], [22.8, 18.2]],
      [[29.4, 19], [29.4, 18.2]],
      [[7, 25.7], [7, 20.4], [14.7, 20.4], [16, 20.4]],
      [[36, 18.2], [36, 7.2], [57.3, 7.2]],
      [[49.6, 13.4], [49.6, 7.2]],
      [[36, 7.2], [24.2, 7.2], [24.2, 4]],
      [[24.2, 7.2], [6.4, 7.2], [6.4, 4.9]],
      [[42.8, 25.8], [42.8, 23], [36, 23], [36, 18.2]],
      [[42.8, 23], [54.2, 23], [54.2, 21.5]],
    ], { water: true }),
  ],
};

const STEP = 4; // between places in a row
const LEFT = 3;
const STRATA = [
  { title: "1 · EMERALD GROVE", zone: null, kind: "Forest", main: ["First Stratum"], side: [] },
  {
    title: "2 · SAND SEA OF GOLGONDA", zone: "sand", kind: "Area",
    main: ["Second Stratum (left side)", "Second Stratum (right side)", "Second Stratum (sandy caves)", "Desert of Golgonda"],
    side: [["Cave of Athari", "Cave"], ["Gorge of Zanado", "Area"]],
  },
  {
    title: "3 · MAGMATIC CAVES", zone: "mtn", kind: "Cave",
    main: ["Third Stratum (1)", "Third Stratum (2)", "Third Stratum (3-4)", "Third Stratum (5-6)", "Third Stratum (deepest part)"], side: [],
  },
  {
    title: "4 · AZURE RAINFOREST", zone: null, kind: "Forest",
    main: ["Fourth Stratum (1-2)", "Fourth Stratum (3)", "Fourth Stratum (4)", "Fourth Stratum (5)"],
    side: [["Azure Cave", "Cave"], ["Lost Woods", "Forest"]],
  },
  {
    title: "5 · ABYSSAL SHRINE", zone: null, kind: "Cave",
    main: ["Fifth Stratum B1F", "Fifth Stratum B2F", "Fifth Stratum B3F", "Fifth Stratum B4F"], side: [],
  },
  {
    title: "6 · FROZEN GROUNDS", zone: "snow", kind: "Area",
    main: ["Sixth Stratum (south)", "Sixth Stratum (center)", "Sixth Stratum (north)", "Sixth Stratum (west)"], side: [],
  },
  {
    title: "7 · PORCELAIN FOREST", zone: null, kind: "Forest",
    main: ["Seventh Stratum B1F", "Seventh Stratum B2F", "Seventh Stratum B3F", "Seventh Stratum B4F"],
    side: [["Porcelain Cave", "Cave"]],
  },
  {
    title: "8 · CYCLOPEAN HAUNT", zone: null, kind: "Cave",
    main: ["Eighth Stratum B1F", "Eighth Stratum B2F", "Eighth Stratum B3F", "Eighth Stratum B4F", "Eighth Stratum B5F"],
    side: [["Abyssal Palace", "Landmark"], ["Claret Hollows", "Cave"]],
  },
];
const ELSEWHERE = [
  ["Abandoned Lab", "Landmark"], ["Thieves Lair", "Cave"], ["Etria", "Town"], ["Etria Graveyard", "Area"],
  ["Underground City", "Town"], ["Deep Shrine", "Landmark"], ["Acuity Lakefront", "Lake"], ["Lake of Rage", "Lake"],
  ["Mount Chimney", "Landmark"], ["Abyssal Fortress", "Landmark"],
];

function labyrinth() {
  const locs = [], labels = [], zones = [];
  const rowY = (i) => 3 + i * 4;
  const place = (name, x, y, kind, o) => locs.push(kind === "Town" ? town(name, x, y, o) : spot(name, x, y, kind, o));
  STRATA.forEach((s, i) => {
    const y = rowY(i);
    labels.push({ x: LEFT - 1, y: y - 1.55, text: s.title, needs: [s.main[0]] });
    s.main.forEach((name, j) => {
      const x = LEFT + j * STEP;
      const stub = j > 0 ? [[[x - STEP + 0.6, y], [x - 0.6, y]]] : i > 0 ? [[[x, rowY(i - 1) + 0.6], [x, y - 0.6]]] : undefined;
      place(name, x, y, s.kind, stub && { stub });
    });
    // Side areas follow the stratum's floors, not joined to a floor: which one they open from isn't documented.
    s.side.forEach(([name, kind], j) => place(name, LEFT + (s.main.length + j) * STEP, y, kind));
    if (s.zone) zones.push({ t: s.zone, x: LEFT - 1, y: y - 1, w: s.main.length * STEP, h: 2 });
  });
  // Towns get a bigger piece of land, so these rows sit further apart.
  const y = rowY(STRATA.length) + 2;
  labels.push({ x: LEFT - 1, y: y - 2.55, text: "OTHER PLACES (POSITION NOT DOCUMENTED)", needs: ["Etria"] });
  ELSEWHERE.forEach(([name, kind], j) => place(name, LEFT + (j % 7) * STEP, y + Math.floor(j / 7) * 4, kind));
  return {
    name: "Yggdrasil Labyrinth (diagram)", source: "Story order", vb: { x: 0, y: 0, w: LEFT * 2 + 6 * STEP, h: y + 6 },
    zones, labels, approx: [], locs,
  };
}

module.exports = {
  id: "odyssey",
  hackFolder: "pokemon_odyssey",
  game: { name: "Odyssey", gen: 9, list: "ODYSSEY", regions: ["galazeah", "yggdrasil"], hack: true },
  layouts: { galazeah: sea, yggdrasil: labyrinth() },
};
