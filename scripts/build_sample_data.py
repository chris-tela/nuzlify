"""Rebuild the public sample dataset in sample-data/ from the full private data.

Maintainer-only: it needs a checkout of the private `nuzlify-data` repository.
Contributors never run it; they use the sample-data/ that is committed.

The sample is defined by GAMES below, and only there:

* Generation 1 (Red, Blue and Yellow) is complete: every trainer, gym,
  walkthrough place, encounter, trainer roster, trainer-route table, route
  map, map snapshot, guide snapshot and test data file.
* Every other mainline game of Generations 2 to 5 is cut at its second gym:
  the walkthrough up to and including that gym and the trainers up to its
  leader, with their wild encounters and map pages.
* Every game and rom hack, in any generation, keeps its important trainers
  (gym leaders, Elite Four, rivals, bosses), its gyms and its guide snapshot,
  so any guide page can be written and previewed. Games outside GAMES keep
  their version row with an empty walkthrough order and no encounters.

Everything else (the rest of the walkthroughs, encounters, trainer rosters,
save-import tables, rom hack datasets, game art) stays private.

    python scripts/build_sample_data.py --from ../nuzlify-data

It writes the JSON files under sample-data/ and sample-data/db/trim_to_sample.sql,
the SQL that cuts the full database down to the same games. The database rows
(sample-data/db/sample.sql) are dumped separately, by running that SQL on a
throwaway copy of the full export; see sample-data/README.md.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import shutil
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SAMPLE = ROOT / "sample-data"

# The gym a cut game stops at: walkthrough places up to and including this
# gym's place, trainers up to and including its leader, gyms 1 to SECOND_GYM.
SECOND_GYM = 2


@dataclass(frozen=True)
class Cut:
    """Where a cut game stops. Both come from the gym table (gym_number = SECOND_GYM)."""

    place: str   # that gym's place in the walkthrough order (version.locations_ordered)
    leader: str  # that gym's leader (trainer.trainer_name), the last ordinary trainer kept


@dataclass(frozen=True)
class Game:
    group: str                  # version group: map id and file name stem, e.g. "gold-silver"
    versions: tuple[str, ...]   # version names in the database
    cut: Cut | None = None      # None: the whole game
    rosters: tuple[str, ...] = ()  # src/data/ trainer rosters (whole games only)


# The sample, in one place. Keep it in sync with nothing else: this script
# writes db/trim_to_sample.sql from it.
GAMES: list[Game] = [
    Game("red-blue", ("red", "blue"), rosters=("src/data/Gen1/RedBlue.json",)),
    Game("yellow", ("yellow",), rosters=("src/data/Gen1/Yellow.json",)),
    Game("gold-silver", ("gold", "silver"), Cut("azalea-gym", "Leader Bugsy")),
    Game("crystal", ("crystal",), Cut("azalea-gym", "Leader Bugsy")),
    Game("ruby-sapphire", ("ruby", "sapphire"), Cut("dewford-gym", "Leader Brawly")),
    Game("emerald", ("emerald",), Cut("dewford-gym", "Leader Brawly")),
    Game("firered-leafgreen", ("firered", "leafgreen"), Cut("cerulean-gym", "Leader Misty")),
    Game("diamond-pearl", ("diamond", "pearl"), Cut("eterna-gym", "Leader Gardenia")),
    Game("platinum", ("platinum",), Cut("eterna-gym", "Leader Gardenia")),
    Game("heartgold-soulsilver", ("heartgold", "soulsilver"), Cut("azalea-gym", "Leader Bugsy")),
    Game("black-white", ("black", "white"), Cut("nacrene-gym", "Leader Lenora")),
    Game("black-2-white-2", ("black-2", "white-2"), Cut("virbank-gym", "Leader Roxie")),
]

TRAINER_ROUTES = "src/backend/data/trainer_routes/{}.json"
CROSSWALK = "src/backend/data/location_crosswalk/{}.json"
ROUTE_NAMES = "src/backend/tests/data/route_names_{}.json"
ROUTE_MAP = "src/frontend/public/route-maps/{}.json"
MAP_DATA = "src/frontend/public/map-data/{}.json"
GUIDES = "src/frontend/guide-data"
MAP_INDEX = "src/frontend/public/map-data/index.json"
LOCATION_LISTS = "scripts/route_map/location_lists.json"
MOCK_LISTS = "scripts/route_map/mock/lists.json"
TRIM_SQL = "db/trim_to_sample.sql"

# Every guide snapshot is copied whole: they hold only important trainers,
# which are public for every game.
#
# Data files of a cut game that describe the whole game, so they stay private:
# the trainer-route and crosswalk tables (save import) and the route-name test
# data (the full walkthrough order). Tests that need them skip.
# Route maps are kept whole: they hold the region's drawing, not game data.


def _load(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def _dump(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")


def _slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def _cut_list(names: list[str], place: str, what: str) -> list[str]:
    """names up to and including the first entry that is `place` (as a slug)."""
    for i, name in enumerate(names):
        if _slug(name) == place:
            return names[: i + 1]
    raise SystemExit(f"{what}: {place} not found")


def _cut_map(snapshot: dict, game: Game) -> dict:
    stop = [p["order"] for p in snapshot["places"] if p["slug"] == game.cut.place]
    if not stop:
        raise SystemExit(f"map-data/{game.group}.json: no place {game.cut.place}")
    return {**snapshot, "places": [p for p in snapshot["places"] if p["order"] <= stop[0]]}


def _sql_list(names) -> str:
    return ", ".join(f"'{n}'" for n in names)


def trim_sql() -> str:
    """The SQL that cuts a full game-data database down to GAMES."""
    every = [v for g in GAMES for v in g.versions]
    cut = [g for g in GAMES if g.cut]
    whole = [g.group for g in GAMES if not g.cut]
    lines = [
        "-- Trims a full Nuzlify game-data database down to the public sample:",
        f"-- complete: {', '.join(whole)};",
        f"-- cut at gym {SECOND_GYM}: {', '.join(g.group for g in cut)};",
        "-- every other game and rom hack: important trainers and gyms only.",
        "-- Generated by scripts/build_sample_data.py from its GAMES list; edit that, not this file.",
        "-- Run it on a throwaway copy only. See sample-data/README.md.",
        "\\set ON_ERROR_STOP on",
        "BEGIN;",
        "",
        "-- Games outside GAMES: every version, generation and gym row stays, and the",
        "-- important trainers, but not the walkthrough order, encounters or other trainers.",
        f"UPDATE version SET locations_ordered = '{{}}' WHERE version_name NOT IN ({_sql_list(every)});",
        f"DELETE FROM trainer WHERE NOT is_important AND NOT (game_names && ARRAY[{_sql_list(every)}]::varchar[]);",
        f"DELETE FROM route WHERE version_id NOT IN (SELECT version_id FROM version WHERE version_name IN ({_sql_list(every)}));",
    ]
    for g in cut:
        versions = _sql_list(g.versions)
        first = g.versions[0]
        lines += [
            "",
            f"-- {g.group}: up to {g.cut.place} and {g.cut.leader} (gym {SECOND_GYM}); important trainers stay.",
            "DO $$ BEGIN",
            f"  IF (SELECT count(*) FROM gym g JOIN trainer t ON t.id = g.trainer_id"
            f" WHERE g.game_name = '{first}' AND g.gym_number = {SECOND_GYM}"
            f" AND t.trainer_name = '{g.cut.leader}') <> 1 THEN",
            f"    RAISE EXCEPTION '{g.group}: gym {SECOND_GYM} is not {g.cut.leader}';",
            "  END IF;",
            "END $$;",
            f"UPDATE version SET locations_ordered = locations_ordered[1:array_position(locations_ordered, '{g.cut.place}')]"
            f" WHERE version_name IN ({versions});",
            f"DELETE FROM trainer WHERE game_names && ARRAY[{versions}]::varchar[] AND NOT is_important AND battle_order > ("
            f"SELECT t.battle_order FROM gym g JOIN trainer t ON t.id = g.trainer_id"
            f" WHERE g.game_name = '{first}' AND g.gym_number = {SECOND_GYM});",
            f"DELETE FROM route r USING version v WHERE v.version_id = r.version_id AND v.version_name IN ({versions})"
            " AND NOT (r.name = ANY(v.locations_ordered) OR coalesce(r.derives_from = ANY(v.locations_ordered), false));",
        ]
    lines += [
        "",
        "-- Links to rows that are gone.",
        "UPDATE trainer SET route_id = NULL WHERE route_id IS NOT NULL AND route_id NOT IN (SELECT id FROM route);",
        "UPDATE gym SET trainer_id = NULL WHERE trainer_id IS NOT NULL AND trainer_id NOT IN (SELECT id FROM trainer);",
        "COMMIT;",
    ]
    return "\n".join(lines) + "\n"


def build(source: Path) -> list[str]:
    written: list[str] = []

    def copy(rel: str) -> None:
        dst = SAMPLE / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(source / rel, dst)
        written.append(rel)

    def write(rel: str, data) -> None:
        _dump(SAMPLE / rel, data)
        written.append(rel)

    for game in GAMES:
        copy(ROUTE_MAP.format(game.group))
        if game.cut is None:
            for rel in (TRAINER_ROUTES, CROSSWALK, ROUTE_NAMES, MAP_DATA):
                if (source / rel.format(game.group)).exists():
                    copy(rel.format(game.group))
            for rel in game.rosters:
                copy(rel)
        else:
            write(MAP_DATA.format(game.group), _cut_map(_load(source / MAP_DATA.format(game.group)), game))

    for guide in sorted((source / GUIDES).glob("*.json")):
        copy(f"{GUIDES}/{guide.name}")

    # The map index lists the sample's maps, with their place counts.
    index = _load(source / MAP_INDEX)
    by_id = {g.group: g for g in GAMES}
    maps = []
    for entry in index["maps"]:
        game = by_id.get(entry["mapId"])
        if game is None:
            continue
        if game.cut:
            places = _load(SAMPLE / MAP_DATA.format(game.group))["places"]
            entry = {**entry, "places": len(places), "pages": sum(1 for p in places if p["hasWild"])}
        maps.append(entry)
    missing = set(by_id) - {m["mapId"] for m in maps}
    if missing:
        raise SystemExit(f"{MAP_INDEX}: no entry for {', '.join(sorted(missing))}")
    write(MAP_INDEX, {**index, "maps": maps})

    lists = _load(source / LOCATION_LISTS)
    mock = _load(source / MOCK_LISTS)
    out_lists, out_mock = {}, {}
    for game in GAMES:
        key = game.group.upper().replace("-", "_")
        entry, names = lists[game.group], mock[key]
        if game.cut:
            where = f"{LOCATION_LISTS} {game.group}"
            entry = {**entry, "list": _cut_list(entry["list"], game.cut.place, where)}
            if "slugs" in entry:
                entry["slugs"] = _cut_list(entry["slugs"], game.cut.place, where + " slugs")
            names = _cut_list(names, game.cut.place, f"{MOCK_LISTS} {key}")
        out_lists[game.group], out_mock[key] = entry, names
    write(LOCATION_LISTS, out_lists)
    write(MOCK_LISTS, out_mock)

    (SAMPLE / TRIM_SQL).write_text(trim_sql(), encoding="utf-8", newline="\n")
    written.append(TRIM_SQL)
    return written


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--from",
        dest="source",
        default=os.environ.get("NUZLIFY_DATA_DIR"),
        help="checkout of nuzlify-data (default: $NUZLIFY_DATA_DIR)",
    )
    args = parser.parse_args()
    if not args.source:
        parser.error("pass --from <nuzlify-data checkout> or set NUZLIFY_DATA_DIR")
    for rel in build(Path(args.source).resolve()):
        print("wrote sample-data/" + rel)


if __name__ == "__main__":
    main()
