"""Suggest an app route for each Pokémon in a parsed save.

Suggestions are only offered for wild catches (gifts and statics count,
since they carry a route location). They're shown in the import preview
for the user to confirm; nothing here writes route progress.
"""
from __future__ import annotations

from dataclasses import dataclass, field

from .route_crosswalk import Crosswalk, Gift, load_crosswalk
from pokesave.data.families import base_species
from pokesave.models import Pokemon
from pokesave.origin import OriginKind

# The crosswalk file (version group) for each save game name. A group with
# no file yet just gets no suggestions.
CROSSWALK_GROUP: dict[str, str] = {
    "Crystal": "crystal",
    "Ruby/Sapphire": "ruby-sapphire",
    "Emerald": "emerald",
    "FireRed/LeafGreen": "firered-leafgreen",
    "Diamond/Pearl": "diamond-pearl",
    "Platinum": "platinum",
    "HeartGold/SoulSilver": "heartgold-soulsilver",
    "Black/White": "black-white",
    "Black 2/White 2": "black-2-white-2",
    "Pokemon X": "x-y",
    "Pokemon Y": "x-y",
    "Pokemon X/Y": "x-y",
    "Pokemon Omega Ruby": "omega-ruby-alpha-sapphire",
    "Pokemon Alpha Sapphire": "omega-ruby-alpha-sapphire",
    "Pokemon Omega Ruby/Alpha Sapphire": "omega-ruby-alpha-sapphire",
}

# PKHeX GameVersion number -> app version name (PKHeX Game/Enums/GameVersion.cs).
VERSION_NAME: dict[int, str] = {
    1: "sapphire", 2: "ruby", 3: "emerald", 4: "firered", 5: "leafgreen",
    7: "heartgold", 8: "soulsilver", 10: "diamond", 11: "pearl", 12: "platinum",
    20: "white", 21: "black", 22: "white-2", 23: "black-2",
    24: "x", 25: "y", 26: "alpha-sapphire", 27: "omega-ruby",
}

SINGLE_KINDS = {"exact", "many_to_one"}


def crosswalk_for(game: str) -> Crosswalk | None:
    group = CROSSWALK_GROUP.get(game)
    return load_crosswalk(group) if group else None


def _find_gift(cw: Crosswalk, p: Pokemon, version: str | None) -> Gift | None:
    if p.met_location_id is None or p.met_level is None:
        return None
    gift = cw.gift(p.species_id, p.met_location_id, p.met_level, version)
    if gift is not None:
        return gift
    # The gift may have evolved since (Treecko -> Grovyle): match its family.
    family = base_species(p.species_id)
    for g in cw.gifts:
        if (base_species(g.species), g.met_location, g.met_level) == (family, p.met_location_id, p.met_level):
            if version is None or not g.versions or version in g.versions:
                return g
    return None


def suggest_route(
    cw: Crosswalk | None,
    origin: OriginKind,
    p: Pokemon,
    route_progress: list[str] | None = None,
) -> dict | None:
    """``{kind, slugs, chosen, gift_label}`` for a wild catch, else None."""
    if cw is None or origin != OriginKind.WILD or p.met_location_id is None:
        return None
    version = VERSION_NAME.get(p.origin_game_id) if p.origin_game_id is not None else None
    gift = _find_gift(cw, p, version)
    if gift is not None:
        return {"kind": "exact", "slugs": [gift.slug], "chosen": gift.slug, "gift_label": gift.label}
    res = cw.resolve(p.met_location_id, version)
    chosen = None
    if res.kind in SINGLE_KINDS:
        chosen = res.slugs[0]
    elif res.kind == "one_to_many":
        done = set(route_progress or [])
        chosen = next((s for s in res.slugs if s not in done), res.slugs[0])
    return {"kind": res.kind, "slugs": list(res.slugs), "chosen": chosen, "gift_label": None}


@dataclass
class RouteSummary:
    mapped: int = 0
    ambiguous: int = 0
    unmapped_ids: set[int] = field(default_factory=set)
    untracked_ids: set[int] = field(default_factory=set)  # deliberately no app route (postgame etc.)
    non_route: int = 0
    unknown: int = 0

    def add(self, origin: OriginKind, suggestion: dict | None, met_location_id: int | None) -> None:
        if origin == OriginKind.UNHATCHED_EGG:
            return
        if suggestion is None:
            if origin in (OriginKind.WILD, OriginKind.UNKNOWN):
                self.unknown += 1  # no location, or no crosswalk for this game
            else:
                self.non_route += 1
            return
        kind = suggestion["kind"]
        if kind in SINGLE_KINDS:
            self.mapped += 1
        elif kind == "one_to_many":
            self.ambiguous += 1
        elif kind == "non_route":
            self.non_route += 1
        else:
            self.unmapped_ids.add(met_location_id)

    def split_untracked(self, no_app_route: dict[int, str]) -> None:
        """Move IDs the crosswalk marks as having no app route out of unmapped."""
        self.untracked_ids |= {i for i in self.unmapped_ids if i in no_app_route}
        self.unmapped_ids -= self.untracked_ids

    def as_dict(self) -> dict:
        return {"mapped": self.mapped, "ambiguous": self.ambiguous,
                "unmapped_ids": sorted(self.unmapped_ids), "untracked_ids": sorted(self.untracked_ids),
                "non_route": self.non_route,
                "unknown": self.unknown}
