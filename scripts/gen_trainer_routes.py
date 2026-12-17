"""Generate trainer -> met-location tables from a local pret decompilation.

Gen 3 (pokeemerald, pokefirered, pokeruby): every map's scripts.inc names
its trainers (trainerbattle* TRAINER_X), and its map.json names the region
map section. The section's index in src/data/region_map/region_map_sections.json
is the same number a save stores as a met location, so the table joins
straight onto the location crosswalk.

Platinum (pokeplatinum): each map's res/field/maps/<map>/events.json names
its sight trainers, and header.json names the map's location text. A trainer's
ID is its line in generated/trainers.txt; a location's ID is its index in
res/text/location_names.json, which is the Gen 4 met-location number. Only
sight trainers are covered (scripted battles such as rivals are not).

HGSS (pokeheartgold): src/data/map_headers.h pairs each map's events file
(files/fielddata/eventdata/zone_event/<name>.json) with its MAPSEC_*, whose
number (include/constants/map_sections.h) is the met-location ID. Trainer
objects (type 1) name their trainer in scriptId, std_trainer(TRAINER_X).

Crystal and Gold/Silver (pokecrystal, pokegold): Gen 2 has no trainer-flag
base, so the table is keyed by event flag number (pokesave.progress uses base
0) and holds app route slugs ("slugs"), like Gen 1. See _johto. Flag numbers
come from replaying the const_def lists in constants/ (checked against PKHeX's
flags_c_en and flags_gs_en labels).

Red/Blue and Yellow (pokered, pokeyellow): also keyed by event flag, but Gen 1
saves have no location IDs, so the table holds app route slugs directly
("slugs" instead of "trainers"; GEN1_MAP_SLUGS below).

X/Y and Omega Ruby/Alpha Sapphire (fattard/FlagsEditorEXPlugin): no decomp.
Trainer-defeated flags sit at 0x6CC + trainer ID (TRID_*), and the plugin's
flagslist/flags_gen6<xy|oras>_en.txt labels some of them with a location and
a name (about 40%; the rest give only the internal class, TRID_TANPAN_12).
Only labelled trainers are in the table, so it is marked "partial" and the
import screen says how many were beaten, not "x of y". See _gen6.

The decomp is only read as data. Usage (repo root):
    python scripts/gen_trainer_routes.py emerald <path to pokeemerald>
Writes src/backend/data/trainer_routes/<group>.json.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
OUT = REPO / "src" / "backend" / "data" / "trainer_routes"

GEN3 = {"emerald": "pokeemerald", "firered-leafgreen": "pokefirered", "ruby-sapphire": "pokeruby"}
GEN4 = {"platinum": "pokeplatinum", "heartgold-soulsilver": "pokeheartgold"}
GEN2 = {"crystal": "pokecrystal"}

# trainerbattle_single TRAINER_X, ...   or   trainerbattle TRAINER_BATTLE_..., TRAINER_X, ...
_BATTLE = re.compile(r"^\s*trainerbattle\w*\s+(?:TRAINER_BATTLE_\w+\s*,\s*)?(TRAINER_\w+)", re.M)
_DEFINE = re.compile(r"^#define\s+(TRAINER_\w+)\s+(\d+)\s*$", re.M)
# Constants that aren't a trainer (opponents.h sentinels).
_NOT_TRAINERS = {"TRAINER_NONE", "TRAINERS_COUNT"}


def _sha(repo: Path) -> str:
    return subprocess.run(["git", "-C", str(repo), "rev-parse", "HEAD"], capture_output=True,
                          text=True, check=True).stdout.strip()


def _gen3(repo: Path) -> tuple[dict[int, int], dict[str, list]]:
    ids = {name: int(n) for name, n in _DEFINE.findall(
        (repo / "include" / "constants" / "opponents.h").read_text(encoding="utf-8"))}
    # pokeruby names some trainers by version (constants/version.inc:
    # ".set TRAINER_HIDEOUT_1F_GRUNT, TRAINER_GRUNT_1" for Sapphire, GRUNT_28
    # for Ruby). The two versions share one table, so an alias stands for
    # both IDs; each version's save only ever sets its own one.
    aliases: dict[str, set[int]] = {}
    version_inc = repo / "constants" / "version.inc"
    if version_inc.exists():
        for alias, target in re.findall(r"^\s*\.set\s+(TRAINER_\w+)\s*,\s*(TRAINER_\w+)", version_inc.read_text(
                encoding="utf-8"), re.M):
            if target in ids:
                aliases.setdefault(alias, set()).add(ids[target])
    sections = json.loads((repo / "src" / "data" / "region_map" / "region_map_sections.json")
                          .read_text(encoding="utf-8"))["map_sections"]
    mapsec = {s["id"]: i for i, s in enumerate(sections)}

    # Scripts outside the map folders (pokefirered keeps every route trainer in
    # data/scripts/trainers.inc): label -> trainer constants battled under it.
    shared: dict[str, list[str]] = {}
    for inc in (repo / "data" / "scripts").glob("*.inc"):
        for label, body in re.findall(r"^(\w+)::\s*\n(.*?)(?=^\w+::|\Z)", inc.read_text(encoding="utf-8"),
                                      re.M | re.S):
            shared[label] = _BATTLE.findall(body)

    found: dict[int, set[int]] = {}
    unknown: set[str] = set()
    for map_dir in sorted((repo / "data" / "maps").iterdir()):
        script, meta = map_dir / "scripts.inc", map_dir / "map.json"
        if not script.exists() or not meta.exists():
            continue
        info = json.loads(meta.read_text(encoding="utf-8"))
        section = info.get("region_map_section")
        if section not in mapsec:
            continue
        names = _BATTLE.findall(script.read_text(encoding="utf-8"))
        # Trainers whose script lives in data/scripts/, reached from this map's
        # objects and triggers.
        for event in info.get("object_events", []) + info.get("coord_events", []):
            names += shared.get(event.get("script", ""), [])
        for name in names:
            if name in _NOT_TRAINERS:
                continue
            targets = {ids[name]} if name in ids else aliases.get(name, set())
            if not targets:
                unknown.add(name)
            for t in targets:
                found.setdefault(t, set()).add(mapsec[section])
    trainers = {t: next(iter(locs)) for t, locs in found.items() if len(locs) == 1}
    # A trainer battled in two map sections (a rival met twice under one ID)
    # gives no single route; leave it out and list it for review.
    review = {"several_locations": {str(t): sorted(locs) for t, locs in sorted(found.items()) if len(locs) > 1},
              "unknown_constants": sorted(unknown),
              # One trainer with a different ID per version: count it once.
              "same_trainer": sorted(sorted(ids_) for ids_ in aliases.values() if len(ids_) > 1)}
    return trainers, review


def _platinum(repo: Path) -> tuple[dict[int, int], dict[str, list]]:
    ids = {name: i for i, name in enumerate(
        (repo / "generated" / "trainers.txt").read_text(encoding="utf-8").split())}
    names = json.loads((repo / "res" / "text" / "location_names.json").read_text(encoding="utf-8"))["messages"]
    location = {m["id"]: i for i, m in enumerate(names)}
    found: dict[int, set[int]] = {}
    unknown: set[str] = set()
    for map_dir in sorted((repo / "res" / "field" / "maps").iterdir()):
        header, events = map_dir / "header.json", map_dir / "events.json"
        if not header.exists() or not events.exists():
            continue
        loc = location.get(json.loads(header.read_text(encoding="utf-8")).get("locationName"))
        if loc is None:
            continue
        for obj in json.loads(events.read_text(encoding="utf-8")).get("object_events", []):
            name = (obj.get("trainer") or {}).get("id")
            if not name or name in _NOT_TRAINERS:
                continue
            if name not in ids:
                unknown.add(name)
                continue
            found.setdefault(ids[name], set()).add(loc)
    trainers = {t: next(iter(locs)) for t, locs in found.items() if len(locs) == 1}
    review = {"several_locations": {str(t): sorted(locs) for t, locs in sorted(found.items()) if len(locs) > 1},
              "unknown_constants": sorted(unknown)}
    return trainers, review


def _heartgold(repo: Path) -> tuple[dict[int, int], dict[str, list]]:
    ids = {name: int(n) for name, n in _DEFINE.findall(
        (repo / "include" / "constants" / "trainers.h").read_text(encoding="utf-8"))}
    mapsec = {name: int(n) for name, n in re.findall(
        r"^#define\s+(MAPSEC_\w+)\s+(\d+)", (repo / "include" / "constants" / "map_sections.h")
        .read_text(encoding="utf-8"), re.M)}
    headers = (repo / "src" / "data" / "map_headers.h").read_text(encoding="utf-8")
    events_dir = repo / "files" / "fielddata" / "eventdata" / "zone_event"
    found: dict[int, set[int]] = {}
    unknown: set[str] = set()
    for block in re.split(r"\n\s*\[MAP_\w+\]\s*=\s*\{", headers)[1:]:
        bank = re.search(r"\.eventsBank\s*=\s*NARC_zone_event_(\w+)_bin", block)
        sec = re.search(r"\.mapsec\s*=\s*(MAPSEC_\w+)", block)
        if not bank or not sec or sec.group(1) not in mapsec:
            continue
        events = events_dir / f"{bank.group(1)}.json"
        if not events.exists():
            continue
        for obj in json.loads(events.read_text(encoding="utf-8")).get("objects", []):
            if obj.get("type") != 1:
                continue
            for name in re.findall(r"TRAINER_\w+", str(obj.get("scriptId", ""))):
                if name in _NOT_TRAINERS:
                    continue
                if name not in ids:
                    unknown.add(name)
                    continue
                found.setdefault(ids[name], set()).add(mapsec[sec.group(1)])
    trainers = {t: next(iter(locs)) for t, locs in found.items() if len(locs) == 1}
    review = {"several_locations": {str(t): sorted(locs) for t, locs in sorted(found.items()) if len(locs) > 1},
              "unknown_constants": sorted(unknown)}
    return trainers, review


def _replay_consts(text: str) -> dict[str, int]:
    """Replay RGBDS const_def / const / const_skip / const_next (macros/const.asm)."""
    out, value, inc = {}, 0, 1
    for raw in text.splitlines():
        line = raw.split(";")[0].strip()
        if not line:
            continue
        op, _, rest = line.partition(" ")
        args = [a.strip() for a in rest.split(",")] if rest.strip() else []
        def num(a: str) -> int:
            # A number, or a sum/difference of numbers (pokered: "$F0 - 2").
            terms = re.findall(r"([+-]?)\s*(\$[0-9A-Fa-f]+|\d+)", a)
            if not terms or re.sub(r"[\s+\-$0-9A-Fa-f]", "", a):
                raise ValueError(f"can't read constant expression {a!r}")
            return sum((-1 if sign == "-" else 1) * int(v.replace("$", "0x"), 0) for sign, v in terms)
        if op == "const_def":
            value, inc = (num(args[0]) if args else 0), (num(args[1]) if len(args) > 1 else 1)
        elif op == "const":
            out[args[0]] = value
            value += inc
        elif op == "const_skip":
            value += inc * (num(args[0]) if args else 1)
        elif op == "const_next":
            value = num(args[0])
    return out


# Gold/Silver/Crystal maps whose landmark doesn't resolve to one app route
# through Crystal's crosswalk: floors fold onto their place (as
# GEN1_MAP_SLUGS), and a gym is its own app route, not its city. The
# Lighthouse has no app route (no wild Pokémon), so its trainers count for
# Olivine City.
JOHTO_MAP_SLUGS: dict[str, str] = {
    "BurnedTower1F": "burned-tower",
    "GoldenrodUnderground": "goldenrod-underground",
    "GoldenrodUndergroundSwitchRoomEntrances": "goldenrod-underground",
    "GoldenrodUndergroundWarehouse": "goldenrod-underground",
    **{f"OlivineLighthouse{n}F": "olivine-city" for n in range(1, 7)},
    **{f"RadioTower{n}F": "goldenrod-radio-tower" for n in range(1, 6)},
    "RuinsOfAlphOutside": "ruins-of-alph",
    "SlowpokeWellB1F": "slowpoke-well", "SlowpokeWellB2F": "slowpoke-well",
    **{f"SproutTower{n}F": "sprout-tower" for n in range(1, 4)},
    **{f"TeamRocketBaseB{n}F": "rocket-hideout" for n in range(1, 4)},
    "UnionCave1F": "union-cave", "UnionCaveB1F": "union-cave", "UnionCaveB2F": "union-cave",
    "FastShipB1F": "ss-aqua", "FastShipCabins_NNW_NNE_NE": "ss-aqua",
    "FastShipCabins_SE_SSE_CaptainsCabin": "ss-aqua", "FastShipCabins_SW_SSW_NW": "ss-aqua",
    **{f"{city}Gym": f"{slug}-gym" for city, slug in (
        ("Violet", "violet"), ("Azalea", "azalea"), ("Goldenrod", "goldenrod"), ("Ecruteak", "ecruteak"),
        ("Cianwood", "cianwood"), ("Olivine", "olivine"), ("Mahogany", "mahogany"), ("Blackthorn", "blackthorn"),
        ("Pewter", "pewter"), ("Cerulean", "cerulean"), ("Vermilion", "vermilion"), ("Celadon", "celadon"),
        ("Saffron", "saffron"), ("Fuchsia", "fuchsia"), ("Seafoam", "cinnabar"), ("Viridian", "viridian"))},
    "BlackthornGym1F": "blackthorn-gym", "BlackthornGym2F": "blackthorn-gym",
    "LancesRoom": "indigo-plateau",
    "MountMortarB1F": "mt-mortar", "MountMortar1FInside": "mt-mortar", "MountMortar2FInside": "mt-mortar",
    "Route2": "kanto-route-2",  # Crystal's crosswalk has the south half (a sub-area)
}


def _johto(repo: Path, crystal: Path) -> tuple[dict[int, str], dict[str, list]]:
    """Gold/Silver or Crystal trainers, keyed by event flag, valued by app
    route slug.

    Each maps/<Map>.asm "trainer CLASS, ID, EVENT_BEAT_X, ..." line ties a
    flag to a map; flag numbers come from replaying constants/event_flags.asm
    (Gen 2 has no trainer-flag base, so pokesave.progress uses 0). The map's
    landmark (data/maps/maps.asm) is looked up by name in pokecrystal's
    landmark list (Crystal adds LANDMARK_BATTLE_TOWER mid-list, so Gold/Silver
    numbers differ) and resolved through Crystal's crosswalk, unless
    JOHTO_MAP_SLUGS names the route. The app's Gold, Silver and Crystal route
    lists are the same. Only landmarks that resolve to one route count, as in
    api.route_progress_inference. For Crystal, ``repo`` and ``crystal`` are
    the same clone.
    """
    events = _replay_consts((repo / "constants" / "event_flags.asm").read_text(encoding="utf-8"))
    own_landmarks = _replay_consts((repo / "constants" / "landmark_constants.asm").read_text(encoding="utf-8"))
    c_landmarks = _replay_consts((crystal / "constants" / "landmark_constants.asm").read_text(encoding="utf-8"))
    crosswalk = json.loads((REPO / "src" / "backend" / "data" / "location_crosswalk" / "crystal.json")
                           .read_text(encoding="utf-8"))["locations"]

    def slug_for(landmark: str) -> str | None:
        entry = crosswalk.get(str(c_landmarks.get(landmark, -1)))
        if entry and entry["kind"] in ("exact", "many_to_one") and len(entry["slugs"]) == 1:
            return entry["slugs"][0]
        return None

    map_landmark = dict(re.findall(r"^\s*map\s+(\w+),[^\n]*?,\s*(LANDMARK_\w+)",
                                   (repo / "data" / "maps" / "maps.asm").read_text(encoding="utf-8"), re.M))
    found: dict[int, set[str]] = {}
    unknown, unmapped = set(), set()
    for asm in sorted((repo / "maps").glob("*.asm")):
        text = asm.read_text(encoding="utf-8")
        flags = re.findall(r"^\s*trainer\s+\w+,\s*\w+,\s*(EVENT_\w+)", text, re.M)
        # Trainers a script battles directly (Fuchsia Gym's Janine look-alikes):
        # "loadtrainer LASS, ALICE" with its own EVENT_BEAT_LASS_ALICE. Leaders'
        # flags are EVENT_BEAT_<NAME>, so they don't match. Phone rematches
        # (JOEY2, JOEY3) have their own flags too; they're skipped so a route's
        # total is its trainers, not its battles.
        # Kiyo is class BLACKBELT_T but his flag is EVENT_BEAT_BLACKBELT_KIYO.
        flags += [f for c, n in re.findall(r"^\s*loadtrainer\s+(\w+),\s*(\w+)", text, re.M)
                  if not n[-1].isdigit()
                  and (f := f"EVENT_BEAT_{c.removesuffix('_T')}_{n}") in events and f not in flags]
        if not flags:
            continue
        landmark = map_landmark.get(asm.stem)
        slug = JOHTO_MAP_SLUGS.get(asm.stem) or (slug_for(landmark) if landmark in own_landmarks else None)
        if slug is None:
            unmapped.add(f"{asm.stem} ({landmark})")
            continue
        for flag in flags:
            if flag not in events:
                unknown.add(flag)
                continue
            found.setdefault(events[flag], set()).add(slug)
    trainers = {t: next(iter(s)) for t, s in found.items() if len(s) == 1}
    review = {"several_locations": {str(t): sorted(s) for t, s in sorted(found.items()) if len(s) > 1},
              "unknown_constants": sorted(unknown), "unmapped_maps": sorted(unmapped),
              **({"crystal_sha": _sha(crystal)} if crystal != repo else {}),
              "keyed_by": "event flag; values are app route slugs (via Crystal's crosswalk)"}
    return trainers, review


GEN6 = {"x-y": ("xy", "kalos"), "omega-ruby-alpha-sapphire": ("oras", "hoenn")}
GEN6_TRAINER_FLAG_BASE = 0x6CC
# Labels that aren't "<Place>" or "<City> | Gym": the plugin's own spellings.
GEN6_PLACE_SLUGS: dict[str, str] = {
    "Lysandre Lab": "lysandre-labs", "PokeBall Factory": "poké-ball-factory",
    "Power Plant": "kalos-power-plant",
    "Desert": "hoenn-route-111",  # Route 111's desert, which has no app route of its own
    "Team Aqua Hideout 2": "team-aqua-hideout", "Team Aqua hideout": "team-aqua-hideout",
    "Team Magma Hideout 2": "team-magma-hideout", "Team Magma hideout": "team-magma-hideout",
}
# No app route: Terminus Cave is post-game and not in the X/Y route list;
# "Fisherman Ivan" is a name in the location column.
GEN6_SKIP = {"Terminus Cave", "Fisherman Ivan"}


def _gen6(repo: Path, group: str) -> tuple[dict[int, str], dict[str, list]]:
    """{trainer ID: app route slug} from FlagsEditorEX's labelled trainer flags.

    A row is flag, kind, location, sub-area, description, ..., TRID_name. The
    flag minus 0x6CC is the trainer ID (TRID_NULL sits at 0x6CC itself).
    Sub-areas (floors, "Underwater", "Seaside Cycling Road") fold onto their
    place, except a gym, which is its own app route.
    """
    name, region = GEN6[group]
    rows = [line.split("	") for line in
            (repo / "flagslist" / f"flags_gen6{name}_en.txt").read_text(encoding="utf-8").splitlines()
            if line.startswith("0x")]
    trid = [r for r in rows if r[-1].startswith("TRID_")]
    if int(trid[0][0], 16) != GEN6_TRAINER_FLAG_BASE or trid[0][-1] != "TRID_NULL":
        sys.exit(f"{name}: trainer flags no longer start at TRID_NULL = {GEN6_TRAINER_FLAG_BASE:#x}")

    def slug_for(place: str, area: str) -> str | None:
        if place in GEN6_SKIP:
            return None
        if area.startswith("Gym"):
            return re.sub(r" (City|Town)$", "", place).lower() + "-gym"
        if place in GEN6_PLACE_SLUGS:
            return GEN6_PLACE_SLUGS[place]
        if m := re.fullmatch(r"Route (\d+)", place):
            return f"{region}-route-{m[1]}"
        if place == "Victory Road":
            return f"{region}-victory-road"
        return re.sub(r"[^a-z0-9]+", "-", place.lower().replace(".", "")).strip("-")

    trainers: dict[int, str] = {}
    skipped: set[str] = set()
    unlabelled = 0
    for r in trid[1:]:
        place = r[2].strip() if len(r) > 2 else ""
        if not place:
            unlabelled += 1
            continue
        slug = slug_for(place, r[3].strip() if len(r) > 3 else "")
        if slug is None:
            skipped.add(place)
            continue
        trainers[int(r[0], 16) - GEN6_TRAINER_FLAG_BASE] = slug
    review = {"partial": True, "several_locations": {}, "unknown_constants": [],
              "unmapped_maps": sorted(skipped), "trainer_ids": len(trid) - 1, "unlabelled": unlabelled,
              "keyed_by": f"trainer ID (flag - {GEN6_TRAINER_FLAG_BASE:#x}); values are app route slugs"}
    return trainers, review


# Gen 1 map (scripts/<Map>.asm) -> the app route it belongs to. Gen 1 saves
# have no location IDs, so there is no crosswalk: the table points straight
# at slugs in the Red/Blue/Yellow locations_ordered list. Floors and rooms
# fold onto their place; the Elite Four rooms are the Indigo Plateau.
GEN1_MAP_SLUGS: dict[str, str] = {
    "ViridianForest": "viridian-forest", "PewterGym": "pewter-gym",
    "MtMoon1F": "mt-moon", "MtMoonB2F": "mt-moon", "CeruleanGym": "cerulean-gym",
    "SSAnne1FRooms": "ss-anne", "SSAnne2FRooms": "ss-anne", "SSAnneB1FRooms": "ss-anne",
    "SSAnneBow": "ss-anne", "VermilionGym": "vermilion-gym",
    "RockTunnel1F": "rock-tunnel", "RockTunnelB1F": "rock-tunnel", "CeladonGym": "celadon-gym",
    "RocketHideoutB1F": "rocket-hideout", "RocketHideoutB2F": "rocket-hideout",
    "RocketHideoutB3F": "rocket-hideout", "RocketHideoutB4F": "rocket-hideout",
    **{f"PokemonTower{n}F": "pokémon-tower" for n in range(3, 8)},
    **{f"SilphCo{n}F": "silph-co" for n in range(2, 12)},
    "FightingDojo": "saffron-city", "SaffronGym": "saffron-gym",
    "FuchsiaGym": "fuchsia-gym", "SeafoamIslandsB4F": "seafoam-islands",
    **{f"PokemonMansion{f}": "pokémon-mansion" for f in ("1F", "2F", "3F", "B1F")},
    "PowerPlant": "power-plant", "ViridianGym": "viridian-gym",
    **{f"VictoryRoad{n}F": "kanto-victory-road" for n in range(1, 4)},
    **{m: "indigo-plateau" for m in ("LoreleisRoom", "BrunosRoom", "AgathasRoom", "LancesRoom")},
    "CeruleanCaveB1F": "cerulean-cave",
    **{f"Route{n}": f"kanto-route-{n}" for n in range(1, 26)},
}
GEN1 = {"red-blue": "pokered", "yellow": "pokeyellow"}
# "trainer EVENT_BEAT_X, ..." is also used for static Pokémon (the legendary
# birds, Mewtwo, Power Plant Voltorb). Only real trainers count.
_GEN1_TRAINER_FLAG = re.compile(r"^EVENT_BEAT_\w+_TRAINER_\d+$")


def _gen1(repo: Path) -> tuple[dict[int, str], dict[str, list]]:
    """Gen 1 trainers, keyed by event flag, valued by app route slug.

    Each scripts/<Map>.asm "trainer EVENT_BEAT_..._TRAINER_n, ..." line ties a
    flag to a map; the flag number comes from replaying
    constants/event_constants.asm. Cinnabar Gym's quiz trainers are battled by
    its own script, not the trainer macro, so their flags are added by name.
    """
    events = _replay_consts((repo / "constants" / "event_constants.asm").read_text(encoding="utf-8"))
    found: dict[int, set[str]] = {}
    unknown, unmapped = set(), set()
    for asm in sorted((repo / "scripts").glob("*.asm")):
        flags = [f for f in re.findall(r"^\s*trainer\s+(EVENT_\w+)", asm.read_text(encoding="utf-8"), re.M)
                 if _GEN1_TRAINER_FLAG.match(f)]
        if asm.stem == "CinnabarGym":
            flags += [f for f in events if f.startswith("EVENT_BEAT_CINNABAR_GYM_TRAINER_")]
        if not flags:
            continue
        slug = "cinnabar-gym" if asm.stem == "CinnabarGym" else GEN1_MAP_SLUGS.get(asm.stem)
        if slug is None:
            unmapped.add(asm.stem)
            continue
        for flag in flags:
            if flag not in events:
                unknown.add(flag)
                continue
            found.setdefault(events[flag], set()).add(slug)
    trainers = {t: next(iter(s)) for t, s in found.items() if len(s) == 1}
    review = {"several_locations": {str(t): sorted(s) for t, s in sorted(found.items()) if len(s) > 1},
              "unknown_constants": sorted(unknown), "unmapped_maps": sorted(unmapped),
              "keyed_by": "event flag; values are app route slugs"}
    return trainers, review


def main() -> int:
    decomps = {**GEN3, **GEN4, **GEN2, **GEN1, "gold-silver": "pokegold",
               **{g: "FlagsEditorEXPlugin" for g in GEN6}}
    if len(sys.argv) not in (3, 4) or sys.argv[1] not in decomps:
        sys.exit(f"usage: gen_trainer_routes.py <{'|'.join(decomps)}> <path to its pret clone>"
                 " [gold-silver: path to a pokecrystal clone]")
    group, repo = sys.argv[1], Path(sys.argv[2])
    if repo.name != decomps[group]:
        sys.exit(f"{group} needs a {decomps[group]} clone, got {repo.name}")
    if group == "gold-silver":
        if len(sys.argv) != 4 or Path(sys.argv[3]).name != "pokecrystal":
            sys.exit("gold-silver also needs a pokecrystal clone (for its landmark numbers)")
        trainers, review = _johto(repo, Path(sys.argv[3]))
    elif group == "crystal":
        trainers, review = _johto(repo, repo)
    elif group in GEN6:
        trainers, review = _gen6(repo, group)
    else:
        trainers, review = (_gen1(repo) if group in GEN1 else _gen3(repo) if group in GEN3
                            else _platinum(repo) if group == "platinum" else _heartgold(repo))
    OUT.mkdir(parents=True, exist_ok=True)
    # Gen 1 and Gen 2 point straight at route slugs ("slugs"); the rest at
    # met-location IDs.
    key = "slugs" if group in GEN1 or group in GEN6 or group in ("gold-silver", "crystal") else "trainers"
    source = "fattard/FlagsEditorEXPlugin" if group in GEN6 else f"pret/{repo.name}"
    out = {"source": source, "pret_sha": _sha(repo),
           key: {str(t): loc for t, loc in sorted(trainers.items())}, **review}
    (OUT / f"{group}.json").write_text(json.dumps(out, indent=1) + "\n", encoding="utf-8")
    print(f"{group}: {len(trainers)} trainers, {len(review['several_locations'])} in several places, "
          f"{len(review['unknown_constants'])} unknown constants")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
