"""Pull the Heart & Soul source data this dataset depends on out of a checkout
of the game's repository.

The tracker never reads the game repository directly: everything the other
parsers need is copied into ``../source`` so the pipeline can be re-run from
the committed files alone. Run this only when refreshing the dataset against a
newer build of the hack.

Extracted:

* ``trainers_hns.party``      - trainer teams, copied verbatim
* ``wild_encounters_hns.json`` - the ``gWildMonHeaders`` entries whose label
                                  carries the ``_hns`` marker (the vanilla
                                  Emerald / FRLG tables in the same file are
                                  dead data for this hack)
* ``map_index.json``          - every ``*_hns`` map: its region-map section,
                                  map type, and the trainer IDs its script
                                  references, in script order
* ``rematch_table.json``      - ``gRematchTable`` from ``src/battle_setup.c``:
                                  phone rematch trainer IDs and the map they
                                  are fought on
* ``learnsets.json``          - level-up learnsets for every species a trainer
                                  uses, from the Gen 7 tables the game selects
                                  with its default "Modern Moves" setting
                                  (``P_LVL_UP_LEARNSETS`` is ``GEN_7``)

Usage:
    python extract_repo_data.py --repo /path/to/pokehns-expansion
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SOURCE_DIR = os.path.join(os.path.dirname(HERE), "source")

TRAINER_ID_RE = re.compile(r"TRAINER_[A-Z0-9_]+_HNS\b")
# Script commands that start a battle. ``register_matchcall`` and
# ``trainerbattle_rematch`` reference the same trainer again for the phone
# system and are skipped so a trainer is recorded once, at its battle site.
BATTLE_COMMANDS = {
    "trainerbattle_single",
    "trainerbattle_double",
    "trainerbattle_no_intro",
    "multi_2_vs_2",
}
REMATCH_ROW_RE = re.compile(
    r"REMATCH\(\s*(TRAINER_[A-Z0-9_]+)\s*,\s*(TRAINER_[A-Z0-9_]+)\s*,\s*(TRAINER_[A-Z0-9_]+)\s*,"
    r"\s*(TRAINER_[A-Z0-9_]+)\s*,\s*(TRAINER_[A-Z0-9_]+)\s*,\s*(MAP_[A-Z0-9_]+)\s*\)"
)


def load_map_section_names(repo: str) -> dict[str, str]:
    path = os.path.join(repo, "src", "data", "region_map", "region_map_sections.json")
    with open(path, encoding="utf-8") as f:
        sections = json.load(f)["map_sections"]
    return {s["id"]: s.get("name") for s in sections}


def scan_map_trainers(script_path: str) -> list[dict]:
    """Trainer IDs referenced by a map script, in order of appearance."""
    if not os.path.exists(script_path):
        return []
    with open(script_path, encoding="utf-8", errors="replace") as f:
        lines = f.readlines()

    order: list[str] = []
    commands: dict[str, list[str]] = {}
    for line in lines:
        stripped = line.strip()
        if not stripped or stripped.startswith(("@", "#", ".")):
            continue
        ids = TRAINER_ID_RE.findall(stripped)
        if not ids:
            continue
        command = stripped.split()[0].lower()
        for trainer_id in ids:
            if trainer_id not in commands:
                order.append(trainer_id)
                commands[trainer_id] = []
            commands[trainer_id].append(command)
    # A script usually checks a trainer's defeated flag before the battle
    # command, so "is it fought here" looks at every reference, not the first.
    return [
        {
            "id": trainer_id,
            "commands": commands[trainer_id],
            "is_battle": any(c in BATTLE_COMMANDS for c in commands[trainer_id]),
        }
        for trainer_id in order
    ]


def build_map_index(repo: str) -> dict[str, dict]:
    section_names = load_map_section_names(repo)
    maps_dir = os.path.join(repo, "data", "maps")
    index: dict[str, dict] = {}
    for folder in sorted(os.listdir(maps_dir)):
        if not folder.lower().endswith("_hns"):
            continue
        map_json = os.path.join(maps_dir, folder, "map.json")
        if not os.path.exists(map_json):
            continue
        with open(map_json, encoding="utf-8") as f:
            meta = json.load(f)
        mapsec = meta.get("region_map_section")
        index[meta["id"]] = {
            "name": meta.get("name"),
            "mapsec": mapsec,
            "mapsec_name": section_names.get(mapsec),
            "map_type": meta.get("map_type"),
            "trainers": scan_map_trainers(os.path.join(maps_dir, folder, "scripts.inc")),
        }
    return index


def build_rematch_table(repo: str) -> dict[str, dict]:
    path = os.path.join(repo, "src", "battle_setup.c")
    with open(path, encoding="utf-8", errors="replace") as f:
        text = f.read()
    table: dict[str, dict] = {}
    for m in REMATCH_ROW_RE.finditer(text):
        ids = m.groups()[:5]
        map_id = m.group(6)
        base = ids[0]
        for tier, trainer_id in enumerate(ids):
            entry = table.setdefault(trainer_id, {"base": base, "map": map_id, "tier": tier})
            # Later tiers repeat the last trainer when a chain is short; keep
            # the lowest tier a trainer appears at.
            entry["tier"] = min(entry["tier"], tier)
    return table


LEARNSET_RE = re.compile(
    r"static const struct LevelUpMove (s\w+LevelUpLearnset)\[\] = \{(.*?)\};", re.S
)
LEVEL_UP_MOVE_RE = re.compile(r"LEVEL_UP_MOVE\(\s*(\d+)\s*,\s*(MOVE_\w+)\s*\)")
SPECIES_BLOCK_RE = re.compile(r"\[(SPECIES_\w+)\]\s*=\s*\{(.*?)\n    \},", re.S)
LEARNSET_FIELD_RE = re.compile(r"\.levelUpLearnset\s*=\s*(s\w+LevelUpLearnset)")
ABILITIES_FIELD_RE = re.compile(r"\.abilities\s*=\s*\{([^}]+)\}")

# Move constants whose display name is hyphenated in the games.
_MOVE_DISPLAY_OVERRIDES = {
    "MOVE_U_TURN": "U-turn", "MOVE_DOUBLE_EDGE": "Double-Edge", "MOVE_X_SCISSOR": "X-Scissor",
    "MOVE_WILL_O_WISP": "Will-O-Wisp", "MOVE_MUD_SLAP": "Mud-Slap", "MOVE_SELF_DESTRUCT": "Self-Destruct",
    "MOVE_LOCK_ON": "Lock-On", "MOVE_SOFT_BOILED": "Soft-Boiled", "MOVE_WAKE_UP_SLAP": "Wake-Up Slap",
    "MOVE_FREEZE_DRY": "Freeze-Dry", "MOVE_POWER_UP_PUNCH": "Power-Up Punch", "MOVE_BABY_DOLL_EYES": "Baby-Doll Eyes",
    "MOVE_TOPSY_TURVY": "Topsy-Turvy", "MOVE_TRICK_OR_TREAT": "Trick-or-Treat", "MOVE_MULTI_ATTACK": "Multi-Attack",
    "MOVE_V_CREATE": "V-create", "MOVE_SOLAR_BEAM": "Solar Beam", "MOVE_VICE_GRIP": "Vise Grip",
}


def move_display_name(constant: str) -> str:
    if constant in _MOVE_DISPLAY_OVERRIDES:
        return _MOVE_DISPLAY_OVERRIDES[constant]
    return " ".join(w.capitalize() for w in constant.removeprefix("MOVE_").lower().split("_"))


def build_learnsets(repo: str, species_wanted: set[str]) -> dict[str, list[list]]:
    """species constant -> [[level, move display name], ...] for the wanted species."""
    with open(os.path.join(repo, "src", "data", "pokemon", "level_up_learnsets", "gen_7.h"), encoding="utf-8") as f:
        text = f.read()
    tables: dict[str, list[list]] = {}
    for m in LEARNSET_RE.finditer(text):
        tables[m.group(1)] = [[int(l), move_display_name(mv)] for l, mv in LEVEL_UP_MOVE_RE.findall(m.group(2))]

    info_dir = os.path.join(repo, "src", "data", "pokemon", "species_info")
    species_to_table: dict[str, str] = {}
    for fn in sorted(os.listdir(info_dir)):
        if not fn.endswith("_families.h"):
            continue
        with open(os.path.join(info_dir, fn), encoding="utf-8") as f:
            body = f.read()
        for m in SPECIES_BLOCK_RE.finditer(body):
            field = LEARNSET_FIELD_RE.search(m.group(2))
            if field:
                species_to_table.setdefault(m.group(1), field.group(1))

    # Unown's entry is generated by a macro the parser does not follow; it
    # only ever knows Hidden Power.
    fallback = {"SPECIES_UNOWN": [[1, "Hidden Power"]]}
    out: dict[str, list[list]] = {}
    for species in sorted(species_wanted):
        table = species_to_table.get(species)
        if table and table in tables:
            out[species] = tables[table]
        elif species in fallback:
            out[species] = fallback[species]
        else:
            print(f"  [learnset] no level-up learnset found for {species}", file=sys.stderr)
    return out

def _ability_display_name(constant: str) -> str:
    """``ABILITY_KEEN_EYE`` -> ``Keen Eye``."""
    return " ".join(w.capitalize() for w in constant.removeprefix("ABILITY_").lower().split("_"))


def build_abilities(repo: str, species_wanted: set[str]) -> dict[str, str]:
    """species constant -> slot 0 ability display name."""
    info_dir = os.path.join(repo, "src", "data", "pokemon", "species_info")
    species_ability: dict[str, str] = {}
    for fn in sorted(os.listdir(info_dir)):
        if not fn.endswith("_families.h"):
            continue
        with open(os.path.join(info_dir, fn), encoding="utf-8") as f:
            body = f.read()
        for m in SPECIES_BLOCK_RE.finditer(body):
            species = m.group(1)
            if species not in species_wanted:
                continue
            ab = ABILITIES_FIELD_RE.search(m.group(2))
            if not ab:
                continue
            slots = [s.strip() for s in ab.group(1).split(",") if s.strip()]
            if slots and slots[0] != "ABILITY_NONE":
                species_ability.setdefault(species, _ability_display_name(slots[0]))
    return species_ability


# Display names that do not map to a species constant one-to-one.
_SPECIES_CONSTANT_ALIASES = {"SPECIES_DUDUNSPARCE": "SPECIES_DUDUNSPARCE_TWO_SEGMENT"}


def trainer_species(party_text: str) -> set[str]:
    """SPECIES_* constants for every Pokemon in the trainer file (mirrors trainerproc's naming)."""
    wanted: set[str] = set()
    for block in re.split(r"\n\s*\n+", party_text):
        first = block.strip().splitlines()[0] if block.strip() else ""
        if not first or ":" in first or first.startswith(("===", "/*", "-")):
            continue
        name = re.sub(r"\s*\((M|F)\)\s*$", "", first.split("@")[0].strip())
        name = name.replace("'", "").replace("\u2019", "").replace(".", "").replace("\ufffd", "")
        const = "SPECIES_" + re.sub(r"[\s-]+", "_", name.strip()).upper()
        wanted.add(_SPECIES_CONSTANT_ALIASES.get(const, const))
    return wanted


def filter_wild_encounters(repo: str) -> dict:
    path = os.path.join(repo, "src", "data", "wild_encounters.json")
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    groups = data["wild_encounter_groups"]
    main = next(g for g in groups if g["label"] == "gWildMonHeaders")
    hns_entries = [e for e in main["encounters"] if "_hns" in e["base_label"].lower()]
    return {
        "wild_encounter_groups": [{
            "label": main["label"],
            "for_maps": main.get("for_maps", True),
            "fields": main["fields"],
            "encounters": hns_entries,
        }]
    }


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", required=True, help="path to a pokehns-expansion checkout")
    args = ap.parse_args()
    repo = os.path.abspath(args.repo)
    if not os.path.isdir(os.path.join(repo, "data", "maps")):
        sys.exit(f"{repo} does not look like a pokehns-expansion checkout (no data/maps)")

    os.makedirs(SOURCE_DIR, exist_ok=True)

    shutil.copyfile(
        os.path.join(repo, "src", "data", "trainers_hns.party"),
        os.path.join(SOURCE_DIR, "trainers_hns.party"),
    )
    print("copied trainers_hns.party", file=sys.stderr)

    wild = filter_wild_encounters(repo)
    with open(os.path.join(SOURCE_DIR, "wild_encounters_hns.json"), "w", encoding="utf-8") as f:
        json.dump(wild, f, indent=1)
    n = len(wild["wild_encounter_groups"][0]["encounters"])
    print(f"wrote wild_encounters_hns.json ({n} map tables)", file=sys.stderr)

    index = build_map_index(repo)
    with open(os.path.join(SOURCE_DIR, "map_index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, indent=1)
    with_trainers = sum(1 for m in index.values() if m["trainers"])
    print(f"wrote map_index.json ({len(index)} maps, {with_trainers} with trainers)", file=sys.stderr)

    rematches = build_rematch_table(repo)
    with open(os.path.join(SOURCE_DIR, "rematch_table.json"), "w", encoding="utf-8") as f:
        json.dump(rematches, f, indent=1)
    print(f"wrote rematch_table.json ({len(rematches)} trainer ids)", file=sys.stderr)

    with open(os.path.join(SOURCE_DIR, "trainers_hns.party"), encoding="utf-8") as f:
        party_text = f.read()
    wanted = trainer_species(party_text)

    learnsets = build_learnsets(repo, wanted)
    with open(os.path.join(SOURCE_DIR, "learnsets.json"), "w", encoding="utf-8") as f:
        json.dump(learnsets, f, indent=None, separators=(",", ":"), sort_keys=True)
    print(f"wrote learnsets.json ({len(learnsets)} species)", file=sys.stderr)

    abilities = build_abilities(repo, wanted)
    with open(os.path.join(SOURCE_DIR, "abilities.json"), "w", encoding="utf-8") as f:
        json.dump(abilities, f, indent=None, separators=(",", ":"), sort_keys=True)
    print(f"wrote abilities.json ({len(abilities)} species)", file=sys.stderr)


if __name__ == "__main__":
    main()
