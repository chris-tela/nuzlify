"""Draft a save-location -> route crosswalk for one version group.

Reads the app's routes from the LOCAL database (read-only) and PKHeX's
encounter tables (test-only DLL), then proposes route slugs for each
met-location ID by matching PKHeX's location name to the app's slugs.

Writes:
  src/backend/tests/data/route_names_<group>.json   route snapshot for tests
  src/backend/data/location_crosswalk/<group>.draft.json   to review by hand

The draft is never used by the app. A reviewed copy, saved as
<group>.json, is. Every slug comes from the app's own route table;
nothing is invented.

Usage (repo root):
    python scripts/draft_crosswalk.py emerald
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
BACKEND = REPO / "src" / "backend"
sys.path.insert(0, str(BACKEND))

from pokesave.data.locations import location_name  # noqa: E402
from tests import savegen  # noqa: E402

GROUPS = {
    # Crystal stores a landmark ID for Crystal-caught Pokémon only (plan L2).
    "crystal": (2, ["crystal"], "Encounters2", ["SlotsC"], ["StaticC", "StaticGSC"]),
    # group: (generation, app versions, PKHeX encounter class, slot fields, static fields)
    "emerald": (3, ["emerald"], "Encounters3RSE", ["SlotsE", "SlotsSwarmRSE"], ["StaticE", "StaticRSE"]),
    "ruby-sapphire": (3, ["ruby", "sapphire"], "Encounters3RSE", ["SlotsR", "SlotsS", "SlotsSwarmRSE"], ["StaticR", "StaticS", "StaticRSE"]),
    "firered-leafgreen": (3, ["firered", "leafgreen"], "Encounters3FRLG", ["SlotsFR", "SlotsLG"], ["StaticFR", "StaticLG", "StaticFRLG"]),
    "platinum": (4, ["platinum"], "Encounters4DPPt", ["SlotsPt"], ["StaticPt", "StaticDPPt"]),
    "diamond-pearl": (4, ["diamond", "pearl"], "Encounters4DPPt", ["SlotsD", "SlotsP"], ["StaticD", "StaticP", "StaticDP", "StaticDPPt"]),
    "heartgold-soulsilver": (4, ["heartgold", "soulsilver"], "Encounters4HGSS", ["SlotsHG", "SlotsSS"], ["Encounter_HGSS", "StaticHG", "StaticSS"]),
    "black-white": (5, ["black", "white"], "Encounters5BW", ["SlotsB", "SlotsW"], ["Encounter_BW", "StaticB", "StaticW"]),
    "black-2-white-2": (5, ["black-2", "white-2"], "Encounters5B2W2", ["SlotsB2", "SlotsW2"],
                        ["Encounter_B2W2_Regular", "StaticB2", "StaticW2", "Encounter_B2W2_N"]),
    "x-y": (6, ["x", "y"], "Encounters6XY", ["SlotsX", "SlotsY"], ["Encounter_XY", "StaticX", "StaticY"]),
    "omega-ruby-alpha-sapphire": (6, ["omega-ruby", "alpha-sapphire"], "Encounters6AO", ["SlotsO", "SlotsA"],
                                  ["Encounter_AO", "StaticO", "StaticA"]),
}

# Region prefix of the app's numbered route slugs, per group.
REGION = {"crystal": "johto", "emerald": "hoenn", "ruby-sapphire": "hoenn", "firered-leafgreen": "kanto", "platinum": "sinnoh",
          "diamond-pearl": "sinnoh", "heartgold-soulsilver": "johto", "black-white": "unova",
          "black-2-white-2": "unova", "x-y": "kalos", "omega-ruby-alpha-sapphire": "hoenn"}

# Encounter methods in the app's route data that aren't wild catches.
NON_WILD_METHODS = {"gift", "gift-egg", "static", "npc-trade", "only-one", "devon-scope"}
GIFT_METHODS = {"gift", "gift-egg", "static", "only-one", "devon-scope"}
# Location IDs that are never a route (PKHeX Locations): Gen 3 gift egg,
# in-game trade, fateful encounter.
SPECIAL = {2: {126, 127}, 3: {253, 254, 255}, 4: {55}}  # Gen 2: "(Can't Tell)", "(Event)"  # Gen 4 55 = Pal Park; 2000+ handled separately


# Review decisions (2026-11-11), applied on top of the automatic draft. Slugs
# are always existing app routes; "no_app_route" records locations with wild
# Pokémon that the app has no route for, so the gap is explicit.
OVERRIDES = {
    "crystal": {
        "set": {46: ["mt-silver-2f", "mt-silver-outside", "mt-silver-1f", "mt-silver-top"]},
        # Goldenrod (16) and Mahogany (36) only have headbutt slots in PKHeX and no
        # app route row; their gift rooms and the Rocket Hideout statics map through
        # gifts. Tohjo Falls was added to the app for HGSS only (user's request).
        "no_app_route": {16: "Goldenrod City (headbutt only)", 36: "Mahogany Town (headbutt only)",
                         93: "Tohjo Falls"},
        "add_gifts": [{"species": 74, "met_location": 36, "met_level": 21, "label": "Static: geodude",
                       "slug": "rocket-hideout"}],
    },
    "emerald": {
        "non_route": {58: "Battle Frontier", 73: "Southern Island (event)", 200: "Birth Island (event)",
                      201: "Faraway Island (event)", 211: "Navel Rock (event)"},
        # Route 134 was missing from the app until 2026-11-12 (a "Route 13" typo).
        "no_app_route": {202: "Artisan Cave"},
    },
    "platinum": {
        # Lost Tower's encounters are stored under Route 209 (PKHeX SlotsPt location 24);
        # its floors are sub-areas of lost-tower, which comes after Route 209.
        "set": {15: ["pokémon-league"], 66: ["maniac-tunnel-26-plus-different-unown-caught"],
                24: ["sinnoh-route-209", "lost-tower-1f", "lost-tower-2f", "lost-tower-3f",
                     "lost-tower-4f", "lost-tower-5f"]},
        "non_route": {63: "Flower Paradise (event)", 79: "Newmoon Island (event)"},
        "no_app_route": {123: "Iron Ruins", 124: "Iceberg Ruins", 125: "Rock Peak Ruins"},
    },
    "diamond-pearl": {
        # As in Platinum: Lost Tower's encounters are stored under Route 209.
        # Hearthome City (10) has no wild Pokémon; its only met-here mon is the
        # Eevee gift (the west gate is an egg, which carries the hatch place).
        "set": {10: ["hearthome-city"], 15: ["sinnoh-pokémon-league"],
                24: ["sinnoh-route-209", "lost-tower-1f", "lost-tower-2f", "lost-tower-3f",
                     "lost-tower-4f", "lost-tower-5f"]},
        # Postgame areas the app's Diamond/Pearl list doesn't have.
        "no_app_route": {40: "Route 225", 61: "Sendoff Spring", 62: "Turnback Cave", 64: "Snowpoint Temple",
                         66: "Ruin Maniac Cave", 67: "Maniac Tunnel", 68: "Trophy Garden"},
    },
    "heartgold-soulsilver": {
        "same_as": {219: 137},  # Mt. Silver Cave: same app routes as Mt. Silver
        # The app keeps Cliff Cave and Cliff Edge Gate as Route 47 sub-areas;
        # their species lists match PKHeX's exactly (17/17 and 4/4).
        "set": {228: ["johto-route-47-inside-cave"], 234: ["johto-route-47-cave-gate"]},
        "non_route": {231: "Sinjoh Ruins (event)"},
        # Tohjo Falls and Viridian Forest were added to the app 2026-11-12.
    },
    "ruby-sapphire": {
        # PKHeX stores Mirage Island's Wynaut under Route 130 (SlotsR/SlotsS
        # location 45); the app's mirage-island follows hoenn-route-130.
        "set": {45: ["hoenn-route-130", "mirage-island"]},
        "non_route": {73: "Southern Island (event)"},
        # Walkthrough Part 14: the Electrode statics are in the Magma (R) / Aqua (S)
        # Hideout. The app lists "team-magma-hideout/team-aqua-hideout" in its
        # order but has no route row for it, so the draft's New Mauville pick is wrong.
        "no_app_route": {66: "Team Magma/Aqua Hideout"},
        "drop_gifts": [(101, 66, 30)],
    },
    "black-white": {
        # PKHeX's Trial Chamber (73) and Guidance Chamber (74) slots match the app's
        # victory-road 4F middle room and mistralton-cave species exactly.
        "set": {32: ["the-dreamyard", "dreamyard-b1f"], 36: ["cold-storage"], 7: ["nacrene-museum"],
                73: ["unova-victory-road-4f-middle-room"], 74: ["mistralton-cave"]},
        "non_route": {62: "Liberty Garden (event)", 75: "Entree Forest (Entralink)"},
        # White only; the app lists white-forest in its order but has no route row.
        "no_app_route": {51: "White Forest"},
        # Walkthrough Part 2: a girl in the Dreamyard gives an elemental monkey.
        "add_gifts": [
            {"species": sp, "met_location": 32, "met_level": 10, "label": f"Gift: {name}", "slug": "the-dreamyard"}
            for sp, name in ((511, "pansage"), (513, "pansear"), (515, "panpour"))
        ],
    },
    "black-2-white-2": {
        # PKHeX B2W2 Hidden Grotto encounters are one area at location 143; each
        # route's own grass slots match the app route without its grotto.
        "only_at": {"hidden-grotto": [143]},
        "non_route": {75: "Entree Forest (Entralink)"},
        "gifts_at_met_location": True,
        # Guidance Chamber's slots equal Mistralton Cave's (54) exactly.
        "set": {74: ["mistralton-cave"]},
        # Heatran's room is a static-only sub-area of Reversal Mountain (132).
        "add_gifts": [{"species": 485, "met_location": 132, "met_level": 68, "label": "Static: heatran",
                       "slug": "reversal-mountain-b1f"}],
        # The app's B2W2 list ends at Victory Road; these postgame areas aren't in it.
        # 7: fossils are revived at the Nacrene Museum, postgame (walkthrough Parts 17, 20).
        "no_app_route": {6: "Striaton City", 7: "Nacrene City", 12: "Icirrus City", 14: "Route 1", 15: "Route 2", 16: "Route 3",
                         21: "Route 8", 27: "Route 14", 28: "Route 15", 30: "Route 17", 31: "Route 18",
                         32: "Dreamyard", 33: "Pinwheel Forest", 38: "Twist Mountain", 39: "Dragonspiral Tower",
                         53: "Wellspring Cave", 57: "Moor of Icirrus", 63: "P2 Laboratory",
                         68: "Marvelous Bridge", 70: "Abundant Shrine", 137: "Clay Tunnel",
                         147: "Nature Preserve", 149: "Underground Ruins", 150: "Rock Peak Chamber",
                         151: "Iceberg Chamber", 152: "Iron Chamber"},
    },
    "x-y": {
        # Walkthrough Part 5: Tyrunt/Amaura fossils come from Glittering Cave and are
        # restored in Ambrette Town (met 44); the app lists them under Glittering
        # Cave, so the draft's gift pick stands. The app's Pokémon Village slug
        # keeps its accent, which the name match strips. The rest are postgame
        # areas the app lacks.
        "set": {98: ["pokémon-village"]},
        "no_app_route": {140: "Terminus Cave", 146: "Sea Spirit's Den",
                         148: "Friend Safari", 168: "Unknown Dungeon"},
    },
    "omega-ruby-alpha-sapphire": {
        # The app's ORAS route rows only exist for areas with horde encounters; the
        # water routes, most towns, Sky Pillar and the Mirage spots are in its order
        # with no route row. Slateport, Lilycove and Mossdeep (city water) would
        # otherwise land on their contest halls / Steven's house, which are gift
        # rooms; the gifts themselves still map through the gifts list.
        "no_app_route": {174: "Dewford Town", 182: "Pacifidlog Town", 184: "Petalburg City",
                         186: "Slateport City", 190: "Rustboro City", 194: "Lilycove City",
                         196: "Mossdeep City", 198: "Sootopolis City", 200: "Ever Grande City",
                         212: "Route 105", 214: "Route 106", 216: "Route 107", 218: "Route 108",
                         220: "Route 109", 246: "Route 122", 250: "Route 124", 252: "Route 125",
                         254: "Route 126", 256: "Route 127", 258: "Route 128", 260: "Route 129",
                         262: "Route 130", 264: "Route 131", 266: "Route 132", 268: "Route 133",
                         270: "Route 134", 310: "Sealed Chamber", 316: "Sky Pillar", 318: "Battle Resort",
                         326: "Mirage Forest", 328: "Mirage Cave", 330: "Mirage Island",
                         332: "Mirage Mountain", 334: "Trackless Forest", 336: "Pathless Plain",
                         338: "Nameless Cavern", 340: "Fabled Cave", 342: "Gnarled Den",
                         344: "Crescent Isle", 348: "Soaring in the sky"},
    },
    "firered-leafgreen": {
        # Saffron City (98) has no wild Pokémon; its only met-here mons are the
        # Fighting Dojo gifts (PKHeX StaticFRLG), so it never meant Silph Co.
        "set": {98: ["fighting-dojo"]},
        "non_route": {174: "Navel Rock (event)", 187: "Birth Island (event)"},
        # The app has no routes for the Sevii Islands' outer areas (only One,
        # Four and Five Island's town water), so these stay unmapped.
        "no_app_route": {150: "Kindle Road", 151: "Treasure Beach", 152: "Cape Brink", 153: "Bond Bridge",
                         154: "Three Isle Port", 159: "Resort Gorgeous", 160: "Water Labyrinth",
                         161: "Five Isle Meadow", 162: "Memorial Pillar", 163: "Outcast Island",
                         164: "Green Path", 165: "Water Path", 166: "Ruin Valley",
                         167: "Trainer Tower (exterior)", 168: "Canyon Entrance", 169: "Sevault Canyon",
                         170: "Tanoby Ruins", 175: "Mt. Ember", 176: "Berry Forest", 177: "Icefall Cave",
                         181: "Lost Cave", 182: "Pattern Bush", 183: "Altering Cave", 188: "Monean Chamber",
                         189: "Liptoo Chamber", 190: "Weepth Chamber", 191: "Dilford Chamber",
                         192: "Scufib Chamber", 193: "Rixy Chamber", 194: "Viapois Chamber"},
        # Walkthrough Part 4: the Magikarp salesman is in the Pokémon Center by
        # Mt. Moon (Route 4). Part 13: fossils are revived at Cinnabar Lab.
        # Part 10: Snorlax blocks Routes 12 and 16.
        "add_gifts": [
            {"species": 129, "met_location": 104, "met_level": 5, "label": "Gift: magikarp",
             "slug": "kanto-route-4-pokemon-center"},
            {"species": 138, "met_location": 96, "met_level": 5, "label": "Gift: omanyte", "slug": "pokémon-lab"},
            {"species": 140, "met_location": 96, "met_level": 5, "label": "Gift: kabuto", "slug": "pokémon-lab"},
            {"species": 142, "met_location": 96, "met_level": 5, "label": "Gift: aerodactyl", "slug": "pokémon-lab"},
            {"species": 143, "met_location": 112, "met_level": 30, "label": "Static: snorlax", "slug": "kanto-route-12"},
            {"species": 143, "met_location": 116, "met_level": 30, "label": "Static: snorlax", "slug": "kanto-route-16"},
        ],
    },
}


# Region of a numbered route, by number.
def _route_region(gen: int, number: int, group: str = "") -> str | None:
    if gen == 2:
        return "johto" if 29 <= number <= 46 else "kanto" if 1 <= number <= 28 else None
    if gen in (5, 6):
        if group == "omega-ruby-alpha-sapphire":
            return "hoenn" if 101 <= number <= 134 else None
        return REGION.get(group) if 1 <= number <= 23 else None
    if gen == 3:
        return "hoenn" if 101 <= number <= 134 else "kanto" if 1 <= number <= 25 else None
    if gen == 4:
        if 201 <= number <= 230:
            return "sinnoh"
        if 29 <= number <= 48:
            return "johto"
        if 1 <= number <= 28:
            return "kanto"
    return None


def _slugify(name: str) -> str:
    name = name.lower().replace("é", "e").replace("’", "").replace("'", "").replace(".", "")
    name = re.sub(r"\(.*?\)", "", name)  # drop PKHeX version tags like "(HG/SS)"
    return re.sub(r"[^a-z0-9]+", "-", name).strip("-")


def _db_routes(versions: list[str]) -> dict:
    env = {}
    for line in (REPO / ".env").read_text(encoding="utf-8").splitlines():
        m = re.match(r"\s*([A-Z_]+)\s*=\s*(.*)\s*$", line)
        if m:
            env[m.group(1)] = m.group(2).strip().strip('"').strip("'")
    import psycopg2

    if env.get("DATABASE_HOSTNAME") not in ("localhost", "127.0.0.1"):
        sys.exit("refusing: DATABASE_HOSTNAME isn't local")
    conn = psycopg2.connect(host=env["DATABASE_HOSTNAME"], port=env["DATABASE_PORT"], dbname=env["DATABASE_NAME"],
                            user=env["DATABASE_USERNAME"], password=env["DATABASE_PASSWORD"])
    conn.set_session(readonly=True)
    cur = conn.cursor()
    out = {}
    for version in versions:
        cur.execute("select locations_ordered from version where version_name = %s", (version,))
        (ordered,) = cur.fetchone()
        cur.execute(
            "select r.name, r.derives_from, r.data from route r join version v on v.version_id = r.version_id "
            "where v.version_name = %s order by r.id", (version,))
        routes = {}
        for name, derives, data in cur.fetchall():
            methods, species = set(), set()
            for entry in data or []:
                species.add(entry[0]["name"])
                for m in entry[5]:
                    methods.add(m["method"])
            routes[name] = {"derives_from": derives or "", "methods": sorted(methods), "species": sorted(species)}
        out[version] = {"ordered": list(ordered), "routes": routes}
    return out


def _pkhex_locations(cls_name: str, slot_fields: list[str], static_fields: list[str]):
    """Wild-encounter location IDs and static/gift encounters, from PKHeX's
    internal encounter tables (read through reflection)."""
    core = savegen.load_pkhex()
    import clr
    import System

    asm = clr.GetClrType(core.SaveUtil).Assembly
    t = asm.GetType(f"PKHeX.Core.{cls_name}")
    flags = System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Public

    def field(name):
        f = t.GetField(name, flags)
        return [] if f is None else list(f.GetValue(None))

    wild = {int(area.Location) for f in slot_fields for area in field(f)}
    statics = []
    for f in static_fields:
        for enc in field(f):
            statics.append({
                "species": int(enc.Species), "met_location": int(enc.Location), "met_level": int(enc.Level),
                "gift": "Gift" in str(enc.GetType().Name) or bool(getattr(enc, "Gift", False)),
                "source": f,
            })
    return wild, statics


def main() -> int:
    if len(sys.argv) != 2 or sys.argv[1] not in GROUPS:
        sys.exit(f"usage: draft_crosswalk.py <{'|'.join(GROUPS)}>")
    group = sys.argv[1]
    gen, versions, cls_name, slot_fields, static_fields = GROUPS[group]

    db = _db_routes(versions)
    snap_path = BACKEND / "tests" / "data" / f"route_names_{group}.json"
    snap_path.parent.mkdir(exist_ok=True)
    snap_path.write_text(json.dumps(db, indent=1, ensure_ascii=False), encoding="utf-8")

    wild, statics = _pkhex_locations(cls_name, slot_fields, static_fields)
    from pokesave.data import locations
    from pokesave.data.species import SPECIES_NAMES

    def build(version: str):
        ordered, routes = db[version]["ordered"], db[version]["routes"]
        order_of = {s: i for i, s in reversed(list(enumerate(ordered)))}
        region = REGION[group]

        table = getattr(locations, f"GEN{gen}_LOCATIONS")
        game_locations = wild | {st["met_location"] for st in statics}
        wild_methods = lambda slug: set(routes[slug]["methods"]) - NON_WILD_METHODS  # noqa: E731

        def candidates(loc: int) -> tuple[list[str], bool]:
            name = location_name(gen, loc)
            base = _slugify(name)
            m = re.fullmatch(r"route-(\d+)", base)
            if m and _route_region(gen, int(m.group(1)), group):
                base = f"{_route_region(gen, int(m.group(1)), group)}-{base}"
            u = re.fullmatch(r"underwater-route-(\d+)", _slugify(name.replace("(", "").replace(")", "")))
            if u and _route_region(gen, int(u.group(1)), group):
                base = f"{_route_region(gen, int(u.group(1)), group)}-route-{u.group(1)}-underwater"
            guess = False
            hits = []
            for b in (base, f"{region}-{base}"):
                hits = [s for s in routes if s == b or routes[s]["derives_from"] == b or s.startswith(b + "-")]
                if hits:
                    break
            if not hits and base:
                hits = [s for s in routes if f"-{base}-" in f"-{s}-"]
                guess = bool(hits)
            if loc in wild:
                wild_hits = [s for s in hits if wild_methods(s)]
                hits = wild_hits or hits
            return sorted(hits, key=lambda s: order_of.get(s, 10**6)), guess

        entries, unmatched = {}, []
        for loc in sorted(table):
            if loc in SPECIAL.get(gen, ()) or (gen == 4 and loc >= 2000) or (gen >= 5 and loc >= 30000):
                entries[str(loc)] = {"kind": "non_route", "_name": location_name(gen, loc)}
                continue
            if loc not in game_locations or (gen != 3 and loc == 0):
                continue  # can't be met in this game (Gen 4+ 0 = none)
            hits, guess = candidates(loc)
            if not hits:
                unmatched.append({"id": loc, "name": location_name(gen, loc), "wild": loc in wild})
                continue
            entries[str(loc)] = {"kind": "exact" if len(hits) == 1 else "one_to_many", "slugs": hits,
                                 "_name": location_name(gen, loc), "_wild": loc in wild, "_guess": guess}

        # A slug another ID names exactly belongs to that ID, not to a broader one.
        exact_owned = {e["slugs"][0] for e in entries.values() if e.get("kind") == "exact"}
        for e in entries.values():
            if e.get("kind") == "one_to_many":
                e["slugs"] = [s for s in e["slugs"] if s not in exact_owned] or e["slugs"]
                if len(e["slugs"]) == 1:
                    e["kind"] = "exact"

        # Gifts and static encounters: point at the app route listing that species
        # with a gift/static-style method.
        gifts, unresolved_gifts = [], []
        for st in statics:
            if st["met_location"] not in game_locations:
                continue
            if gen != 3 and st["met_location"] == 0 or gen >= 5 and st["met_location"] >= 30000:
                continue  # gift eggs: once hatched they carry the hatch location
            species = _slugify(SPECIES_NAMES.get(st["species"], str(st["species"])))
            homes = [s for s, r in routes.items()
                     if any(sp == species or sp.startswith(species + "-") for sp in r["species"])
                     and set(r["methods"]) & GIFT_METHODS]
            homes.sort(key=lambda s: order_of.get(s, 10**6))
            near = [h for h in homes if h in entries.get(str(st["met_location"]), {}).get("slugs", [])]
            pick = near or homes
            label = "Gift" if st["gift"] else "Static"
            if len(pick) == 1:
                gifts.append({"species": st["species"], "met_location": st["met_location"], "met_level": st["met_level"],
                              "label": f"{label}: {species}", "slug": pick[0]})
            else:
                unresolved_gifts.append({**st, "name": species, "candidates": pick})
        seen = set()
        gifts = [g for g in gifts if not ((k := (g["species"], g["met_location"], g["met_level"])) in seen or seen.add(k))]

        return entries, unmatched, gifts, unresolved_gifts

    built = {v: build(v) for v in versions}
    first = versions[0]
    # Sort key: place in locations_ordered; a sub-area (not listed itself) sits
    # just after its derives_from parent; ties by route id.
    order_of = {}
    for v in versions:
        first_index = {}
        for i, slug in enumerate(db[v]["ordered"]):
            first_index.setdefault(slug, i)
        for rank, (slug, r) in enumerate(db[v]["routes"].items()):
            if slug in first_index:
                key = (first_index[slug], 0, rank)
            elif r["derives_from"] in first_index:
                key = (first_index[r["derives_from"]], 1, rank)
            else:
                key = (10**6, 0, rank)
            order_of.setdefault(slug, key)
    entries = {}
    for v in versions:
        for loc, e in built[v][0].items():
            cur = entries.setdefault(loc, {**e, "slugs": list(e.get("slugs", []))})
            if e["kind"] == "non_route":
                cur["kind"] = "non_route"
                continue
            for slug in e.get("slugs", []):
                if slug not in cur["slugs"]:
                    cur["slugs"].append(slug)
    version_only = {}
    for e in entries.values():
        if e["kind"] == "non_route":
            e.pop("slugs", None)
            continue
        e["slugs"].sort(key=lambda s: order_of.get(s, (10**6, 0, 0)))
        e["kind"] = "exact" if len(e["slugs"]) == 1 else "one_to_many"
        for slug in e["slugs"]:
            present = [v for v in versions if slug in db[v]["routes"]]
            if len(present) < len(versions):
                version_only[slug] = present
    unmatched = [u for u in built[first][1] if all(u["id"] in {x["id"] for x in built[v][1]} for v in versions)]
    gifts, seen = [], {}
    for v in versions:
        for g in built[v][2]:
            key = (g["species"], g["met_location"], g["met_level"], g["slug"])
            seen.setdefault(key, {**g, "versions": []})["versions"].append(v)
    for g in seen.values():
        if len(g["versions"]) == len(versions):
            g.pop("versions")
        gifts.append(g)
    resolved = {(g["species"], g["met_location"], g["met_level"]) for g in gifts}
    unresolved_gifts = [u for u in built[first][3] if (u["species"], u["met_location"], u["met_level"]) not in resolved]
    for slug in {g["slug"] for g in gifts}:
        present = [v for v in versions if slug in db[v]["routes"]]
        if len(present) < len(versions):
            version_only[slug] = present

    ov = OVERRIDES.get(group, {})
    # Slugs that only one location ID may carry (B2W2 Hidden Grottos are met as 143).
    for pattern, owners in ov.get("only_at", {}).items():
        for loc, e in entries.items():
            if int(loc) not in owners and e.get("slugs"):
                kept = [x for x in e["slugs"] if pattern not in x]
                if kept:
                    e["slugs"] = kept
                    e["kind"] = "exact" if len(kept) == 1 else "one_to_many"
    if ov.get("gifts_at_met_location"):
        # A gift must point at an app route of its own met location; anything
        # else is an unrelated route that happens to list the species.
        moved = [g for g in gifts if g["slug"] not in entries.get(str(g["met_location"]), {}).get("slugs", [])]
        gifts = [g for g in gifts if g not in moved]
        unresolved_gifts += [{**g, "name": g["label"], "candidates": [g["slug"]]} for g in moved]
    for loc, slugs in ov.get("set", {}).items():
        entries[str(loc)] = {"kind": "exact" if len(slugs) == 1 else "one_to_many", "slugs": slugs,
                             "_name": location_name(gen, loc), "_override": True}
    for loc, note in ov.get("non_route", {}).items():
        entries[str(loc)] = {"kind": "non_route", "_name": note, "_override": True}
    for loc, src in ov.get("same_as", {}).items():
        entries[str(loc)] = {**entries[str(src)], "_name": location_name(gen, loc), "_override": True}
    for loc in ov.get("no_app_route", {}):
        entries.pop(str(loc), None)  # a draft guess for a place the app has no route for
    unmatched = [u for u in unmatched if str(u["id"]) not in entries and u["id"] not in ov.get("no_app_route", {})]
    drop = {tuple(k) for k in ov.get("drop_gifts", [])}
    gifts = [g for g in gifts if (g["species"], g["met_location"], g["met_level"]) not in drop]
    have = {(g["species"], g["met_location"], g["met_level"]) for g in gifts}
    for g in ov.get("add_gifts", []):
        if (g["species"], g["met_location"], g["met_level"]) not in have:
            gifts.append(dict(g))
    have = {(g["species"], g["met_location"], g["met_level"]) for g in gifts}
    unresolved_gifts = [u for u in unresolved_gifts if (u["species"], u["met_location"], u["met_level"]) not in have]

    final = {
        "generation": gen,
        "versions": versions,
        "locations": {k: {"kind": e["kind"], **({"slugs": e["slugs"]} if e.get("slugs") else {})}
                      for k, e in sorted(entries.items(), key=lambda kv: int(kv[0]))},
        "no_app_route": {str(k): v for k, v in sorted(ov.get("no_app_route", {}).items())},
        "version_only": dict(sorted(version_only.items())),
        "gifts": gifts,
    }
    (BACKEND / "data" / "location_crosswalk" / f"{group}.json").write_text(
        json.dumps(final, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")

    draft = {
        "generation": gen,
        "versions": versions,
        "locations": entries,
        "gifts": gifts,
        "unmatched": unmatched,
        "unresolved_gifts": unresolved_gifts,
    }
    out = BACKEND / "data" / "location_crosswalk" / f"{group}.draft.json"
    out.write_text(json.dumps(draft, indent=1, ensure_ascii=False), encoding="utf-8")
    kinds = [e["kind"] for e in entries.values()]
    print(f"{group}: {kinds.count('exact')} exact, {kinds.count('one_to_many')} one_to_many, "
          f"{kinds.count('non_route')} non_route, {len(unmatched)} unmatched, {len(gifts)} gifts "
          f"({len(unresolved_gifts)} unresolved) -> {out.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
