"""Map a save file's met-location IDs to the app's route slugs.

One JSON file per version group in ``src/backend/data/location_crosswalk/``,
named after the group (``emerald.json``, ``heartgold-soulsilver.json``)::

    {
      "generation": 3,
      "versions": ["emerald"],                 # app version names it applies to
      "locations": {
        "16":  {"kind": "exact",       "slugs": ["hoenn-route-101"]},
        "24":  {"kind": "one_to_many", "slugs": ["granite-cave-1f", "granite-cave-b1f"]},
        "254": {"kind": "non_route"}
      },
      "gifts": [
        {"species": 252, "met_location": 16, "met_level": 5, "label": "Starter",
         "slug": "hoenn-route-101"}
      ],
      "version_only": {"embedded-tower-kyogre-room": ["heartgold"]},
      "no_app_route": {"49": "Route 134"}
    }

``version_only`` marks slugs that exist in only some of the listed versions
(version-exclusive rooms); resolving for a version drops the others. A gift
can carry ``"versions": [...]`` for the same reason. ``no_app_route``
records met locations with wild Pokémon that the app has no route for, so
the gap is explicit; they resolve as ``unmapped``.

Kinds:

* ``exact``: one location, one route.
* ``many_to_one``: several IDs fold onto the same single route (dungeon
  floors, duplicate IDs). Resolves exactly like ``exact``; the separate kind
  just makes deliberate folds visible to reviewers.
* ``one_to_many``: one location covers several app routes (sub-areas,
  story splits, revisits). The user picks; slugs are listed in the app's
  ``locations_ordered`` order.
* ``non_route``: eggs, trades, events, transfers, Day-Care and similar.
  Never uses up a route's encounter.
* An ID missing from the file resolves as ``unmapped``.

Route slugs must already exist for every listed version: the mapping
follows the app's own route names and order, never a new naming scheme.
Location IDs are the raw numbers from the save (see
``pokesave.data.locations`` for their names).
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path

CROSSWALK_DIR = Path(__file__).resolve().parents[1] / "data" / "location_crosswalk"

KINDS = {"exact", "many_to_one", "one_to_many", "non_route"}
SINGLE = {"exact", "many_to_one"}


@dataclass(frozen=True)
class Resolution:
    kind: str
    slugs: list[str]
    location_id: int


@dataclass(frozen=True)
class Gift:
    species: int
    met_location: int
    met_level: int
    label: str
    slug: str
    versions: tuple[str, ...] = ()


@dataclass
class Crosswalk:
    generation: int
    versions: list[str]
    locations: dict[int, dict] = field(default_factory=dict)
    gifts: list[Gift] = field(default_factory=list)
    version_only: dict[str, list[str]] = field(default_factory=dict)
    no_app_route: dict[int, str] = field(default_factory=dict)

    @classmethod
    def from_dict(cls, raw: dict) -> "Crosswalk":
        locations = {}
        for key, entry in raw.get("locations", {}).items():
            try:
                loc = int(key)
            except ValueError as e:
                raise ValueError(f"location key {key!r} isn't a number") from e
            locations[loc] = {"kind": entry.get("kind"), "slugs": list(entry.get("slugs", []))}
        gifts = [Gift(g["species"], g["met_location"], g["met_level"], g["label"], g["slug"],
                      tuple(g.get("versions", ())))
                 for g in raw.get("gifts", [])]
        return cls(
            int(raw["generation"]), list(raw["versions"]), locations, gifts,
            {k: list(v) for k, v in raw.get("version_only", {}).items()},
            {int(k): v for k, v in raw.get("no_app_route", {}).items()},
        )

    def _in_version(self, slug: str, version: str | None) -> bool:
        return version is None or slug not in self.version_only or version in self.version_only[slug]

    def resolve(self, location_id: int, version: str | None = None) -> Resolution:
        """Where a met location points. With ``version``, slugs that don't
        exist in that version are dropped."""
        entry = self.locations.get(location_id)
        if entry is None:
            return Resolution("unmapped", [], location_id)
        kind = entry["kind"]
        slugs = [s for s in entry["slugs"] if self._in_version(s, version)]
        if kind == "one_to_many" and len(slugs) == 1:
            kind = "exact"
        return Resolution(kind, slugs, location_id)

    def gift(self, species: int, met_location: int, met_level: int, version: str | None = None) -> Gift | None:
        for g in self.gifts:
            if (g.species, g.met_location, g.met_level) != (species, met_location, met_level):
                continue
            if version is not None and g.versions and version not in g.versions:
                continue
            return g
        return None


def load_crosswalk(version_group: str, directory: Path = CROSSWALK_DIR) -> Crosswalk | None:
    """The crosswalk for a version group, or None if there's no file yet."""
    path = Path(directory) / f"{version_group}.json"
    if not path.exists():
        return None
    return Crosswalk.from_dict(json.loads(path.read_text(encoding="utf-8")))


def validate_crosswalk(
    cw: Crosswalk,
    ordered: dict[str, list[str]],
    route_names: dict[str, list[str]],
) -> list[str]:
    """Problems with a crosswalk, checked against the app's data.

    ``ordered`` and ``route_names`` map each version name to its
    ``locations_ordered`` list and its ``route.name`` values.
    """
    errors: list[str] = []

    def check_slug(where: str, slug: str, only: tuple[str, ...] = ()) -> None:
        for version in only or cw.version_only.get(slug) or cw.versions:
            if slug not in route_names.get(version, []):
                errors.append(f"{where}: slug {slug!r} isn't a route of {version}")

    for loc, entry in sorted(cw.locations.items()):
        kind, slugs = entry["kind"], entry["slugs"]
        where = f"location {loc}"
        if kind not in KINDS:
            errors.append(f"{where}: unknown kind {kind!r}")
            continue
        if kind in SINGLE and len(slugs) != 1:
            errors.append(f"{where}: {kind} needs exactly one slug, has {len(slugs)}")
        if kind == "one_to_many" and len(slugs) < 2:
            errors.append(f"{where}: one_to_many needs at least two slugs, has {len(slugs)}")
        if kind == "non_route" and slugs:
            errors.append(f"{where}: non_route entries take no slugs")
        for slug in slugs:
            check_slug(where, slug)
        if kind == "one_to_many":
            for version in cw.versions:
                order = ordered.get(version, [])
                positions = [order.index(s) for s in slugs if s in order and cw._in_version(s, version)]
                if positions != sorted(positions):
                    errors.append(f"{where}: slugs aren't in {version}'s locations_ordered order")

    for g in cw.gifts:
        check_slug(f"gift {g.label!r} (species {g.species})", g.slug, g.versions)
    for slug, versions in cw.version_only.items():
        unknown = [v for v in versions if v not in cw.versions]
        if unknown:
            errors.append(f"version_only {slug!r}: {unknown} aren't listed versions")
    return errors
