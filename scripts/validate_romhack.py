"""Check a rom hack folder against the published data formats.

Each rom hack lives in src/data/rom_hacks/<folder>/. This script checks its
meta.json and, when they are present, the data files its parsers produce:

    battle.json (optional)             battle.schema.json
    trainers/trainers.json             trainers.schema.json
    trainers/gyms.json                 gyms.schema.json
    locations/locations_ordered.json   locations_ordered.schema.json
    locations/location_encounters.json location_encounters.schema.json
    locations/special_encounters.json  special_encounters.schema.json

The schemas are in src/data/rom_hacks/schema/. On top of the schemas it checks
that ids line up across files: trainer ids are unique, every gym leader points
at a real trainer, and every location with encounters is in the walkthrough
order. It also checks every Pokémon slug (trainer lookup_name, wild and special
encounters, starters) against the real species and form names, and suggests
the closest ones for a typo. The names come from the all_pokemon rows in
sample-data/db/sample.sql (PokeAPI data, public), so this works offline.

    python scripts/validate_romhack.py src/data/rom_hacks/pokemon_my_hack
    python scripts/validate_romhack.py --all
    python scripts/validate_romhack.py --all --strict   # warnings fail too

Exit code 0 means no errors. It needs the `jsonschema` package
(it's in requirements-dev.txt).
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parents[1]
HACKS = ROOT / "src" / "data" / "rom_hacks"
SCHEMAS = HACKS / "schema"
# Every species and form name, from the public reference data (all_pokemon).
SPECIES_SQL = ROOT / "sample-data" / "db" / "sample.sql"

FILES = {
    "meta.json": "meta.schema.json",
    "battle.json": "battle.schema.json",
    "trainers/trainers.json": "trainers.schema.json",
    "trainers/gyms.json": "gyms.schema.json",
    "locations/locations_ordered.json": "locations_ordered.schema.json",
    "locations/location_encounters.json": "location_encounters.schema.json",
    "locations/special_encounters.json": "special_encounters.schema.json",
}

# Folders under rom_hacks/ that are not hacks.
NOT_HACKS = {"schema", "_template", "__pycache__"}

# Hacks kept in an older format that the schemas don't describe. They are
# checked for meta.json only. Remove a name once its data is converted.
LEGACY_FORMAT = {"pokemon_unbound"}


@dataclass
class Report:
    hack: str
    errors: list[str] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)
    checked: list[str] = field(default_factory=list)

    def error(self, msg: str) -> None:
        self.errors.append(msg)

    def warn(self, msg: str) -> None:
        self.warnings.append(msg)


def _load_schema(name: str) -> Draft202012Validator:
    schema = json.loads((SCHEMAS / name).read_text(encoding="utf-8"))
    return Draft202012Validator(schema)


def _where(path) -> str:
    return "/".join(str(p) for p in path) or "(top level)"


def check_schema(report: Report, rel: str, data, schema_name: str, limit: int = 20) -> None:
    errors = sorted(_load_schema(schema_name).iter_errors(data), key=lambda e: list(e.path))
    for err in errors[:limit]:
        message = err.message if len(err.message) <= 200 else err.message[:200] + "..."
        report.error(f"{rel}: {_where(err.path)}: {message}")
    if len(errors) > limit:
        report.error(f"{rel}: ... and {len(errors) - limit} more schema errors")


def check_cross_file(report: Report, docs: dict[str, object]) -> None:
    trainers = docs.get("trainers/trainers.json")
    gyms = docs.get("trainers/gyms.json")
    order = docs.get("locations/locations_ordered.json")
    encounters = docs.get("locations/location_encounters.json")

    ids: set[str] = set()
    if isinstance(trainers, dict):
        seen: set[str] = set()
        for t in trainers.get("trainers", []):
            tid = t.get("id")
            if tid in seen:
                # A warning for now: some existing data has duplicates. Gyms
                # that point at a duplicated id may pick the wrong battle.
                report.warn(f"trainers/trainers.json: duplicate trainer id {tid!r}")
            seen.add(tid)
        ids = seen

    if isinstance(gyms, dict) and ids:
        numbers: dict[tuple, str] = {}
        for g in gyms.get("gyms", []):
            leader = g.get("leader_trainer_id")
            if leader not in ids:
                report.error(f"trainers/gyms.json: gym {g.get('gym_number')} leader {leader!r} is not a trainer id")
            key = (g.get("gym_number"), g.get("difficulty"))
            if key in numbers:
                report.warn(f"trainers/gyms.json: gym number {key[0]} appears twice")
            numbers[key] = leader

    if isinstance(order, dict):
        names = [loc.get("name", "") for loc in order.get("locations", [])]
        if any(n != n.lower() for n in names):
            report.warn("locations/locations_ordered.json: location names should be lower case")
        orders = [loc.get("order") for loc in order.get("locations", [])]
        if orders != sorted(orders):
            report.warn("locations/locations_ordered.json: entries are not sorted by order")
        total = order.get("total_locations")
        if total is not None and total != len(names):
            report.warn(f"locations/locations_ordered.json: total_locations is {total} but there are {len(names)} entries")

        if isinstance(encounters, dict):
            known = set(names)
            missing = sorted({
                r.get("name") for r in encounters.get("routes", [])
                if r.get("name") not in known and (r.get("derives_from") or "") not in known
            })
            if missing:
                shown = ", ".join(repr(m) for m in missing[:8])
                more = f" and {len(missing) - 8} more" if len(missing) > 8 else ""
                report.warn(
                    f"locations/location_encounters.json: {len(missing)} location(s) are not in "
                    f"locations_ordered.json (or derive from one): {shown}{more}"
                )


_ALL_POKEMON_ROW = re.compile(r"^\t\(\d+, \d+, '((?:[^']|'')*)', '((?:[^']|'')*)'")


@lru_cache(maxsize=2)
def known_species(sql_path: Path = SPECIES_SQL) -> frozenset[str]:
    """Every all_pokemon name and form name in a pg_dump with INSERTs (lower case).

    These are the names the loaders can look up (populate_trainers._build_pokemon_map
    indexes the same two columns). Empty when the file is missing.
    """
    if not sql_path.is_file():
        return frozenset()
    names: set[str] = set()
    in_table = False
    with open(sql_path, encoding="utf-8") as fh:
        for line in fh:
            if line.startswith("INSERT INTO public.all_pokemon "):
                in_table = True
                continue
            if not in_table:
                continue
            m = _ALL_POKEMON_ROW.match(line)
            if m:
                names.add(m.group(1).replace("''", "'").lower())
                try:
                    forms = json.loads(m.group(2).replace("''", "'"))
                except json.JSONDecodeError:
                    forms = []
                names.update(str(f).lower() for f in forms)
            if line.rstrip().endswith(";"):
                in_table = False
    return frozenset(names)


def suggest_species(name: str, known: frozenset[str], limit: int = 3) -> list[str]:
    """Close real names for an unknown slug: spelling first, then its base species."""
    out = difflib.get_close_matches(name, known, n=limit, cutoff=0.75)
    base = name
    while "-" in base and len(out) < limit:
        base = base.rsplit("-", 1)[0]
        if base in known and base not in out:
            out.append(base)
            break
    return out


def species_used(docs: dict[str, object]) -> dict[str, str]:
    """Slug -> where it is first used, for every Pokémon slug in a hack's files."""
    used: dict[str, str] = {}

    def add(slug, where: str) -> None:
        if isinstance(slug, str) and slug:
            used.setdefault(slug.lower(), where)

    meta = docs.get("meta.json")
    if isinstance(meta, dict):
        for i, slug in enumerate(meta.get("starters") or []):
            add(slug, f"meta.json: starters/{i}")
    trainers = docs.get("trainers/trainers.json")
    if isinstance(trainers, dict):
        for t in trainers.get("trainers", []):
            for p in t.get("pokemon", []) if isinstance(t, dict) else []:
                if isinstance(p, dict):
                    add(p.get("lookup_name"), f"trainers/trainers.json: trainer {t.get('id')!r}")
    encounters = docs.get("locations/location_encounters.json")
    if isinstance(encounters, dict):
        for r in encounters.get("routes", []):
            for row in r.get("data", []) if isinstance(r, dict) else []:
                if isinstance(row, list) and row and isinstance(row[0], dict):
                    add(row[0].get("name"), f"locations/location_encounters.json: {r.get('name')!r}")
    specials = docs.get("locations/special_encounters.json")
    if isinstance(specials, dict):
        for e in specials.get("encounters", []):
            if isinstance(e, dict):
                add(e.get("slug"), f"locations/special_encounters.json: {e.get('location')!r}")
    return used


def check_species(report: Report, docs: dict[str, object], known: frozenset[str] | None = None,
                  limit: int = 20) -> None:
    known = known_species() if known is None else known
    if not known:
        report.warn(f"species names not checked: {SPECIES_SQL.relative_to(ROOT)} is missing")
        return
    meta = docs.get("meta.json")
    allowed = {s.lower() for s in (meta.get("extra_species") or [])} if isinstance(meta, dict) else set()
    unknown = [(slug, where) for slug, where in species_used(docs).items()
               if slug not in known and slug not in allowed]
    for slug, where in unknown[:limit]:
        hint = suggest_species(slug, known)
        did_you_mean = f"; did you mean {' or '.join(repr(h) for h in hint)}?" if hint else ""
        report.error(f"{where}: unknown species {slug!r}{did_you_mean} "
                     "(use the PokeAPI slug, or list it in meta.json extra_species if it isn't a real species)")
    if len(unknown) > limit:
        report.error(f"... and {len(unknown) - limit} more unknown species")


def validate(hack_dir: Path) -> Report:
    report = Report(hack=hack_dir.name)
    if not (hack_dir / "meta.json").is_file():
        report.error("meta.json is missing")
        return report

    legacy = hack_dir.name in LEGACY_FORMAT
    docs: dict[str, object] = {}
    for rel, schema_name in FILES.items():
        path = hack_dir / rel
        if not path.is_file():
            continue
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as exc:
            report.error(f"{rel}: not valid JSON ({exc})")
            continue
        if legacy and rel != "meta.json":
            continue
        docs[rel] = data
        report.checked.append(rel)
        check_schema(report, rel, data, schema_name)

    if legacy:
        report.warn("older data format; only meta.json was checked")
    elif len(report.checked) == 1:
        report.warn("no data files found; only meta.json was checked "
                    "(run the parsers, or `python scripts/sync_data.py pull`)")
    check_cross_file(report, docs)
    check_species(report, docs)
    return report


def hack_dirs() -> list[Path]:
    return sorted(p for p in HACKS.iterdir() if p.is_dir() and p.name not in NOT_HACKS)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("paths", nargs="*", type=Path, help="rom hack folders to check")
    parser.add_argument("--all", action="store_true", help="check every folder under src/data/rom_hacks")
    parser.add_argument("--strict", action="store_true", help="treat warnings as errors")
    args = parser.parse_args(argv)

    targets = hack_dirs() if args.all else [p.resolve() for p in args.paths]
    if not targets:
        parser.error("give one or more rom hack folders, or --all")

    failed = False
    for hack in targets:
        if not hack.is_dir():
            print(f"{hack}: not a folder", file=sys.stderr)
            failed = True
            continue
        report = validate(hack)
        status = "ok" if not report.errors else "FAILED"
        print(f"{report.hack}: {status} ({len(report.checked)} file(s) checked)")
        for msg in report.errors:
            print(f"  error: {msg}")
        for msg in report.warnings:
            print(f"  warning: {msg}")
        if report.errors or (args.strict and report.warnings):
            failed = True
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
