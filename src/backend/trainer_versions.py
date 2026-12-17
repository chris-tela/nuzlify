"""
Version-exclusive trainer fights in paired games.

Trainers are stored once per game pair (``["black", "white"]``), so a fight that
only happens in one version needs saying so separately. ``version_filter`` on the
Trainer row names that version, the way ``starter_filter`` names a starter.

Source: the cached Bulbapedia walkthrough trainer tables, which tag these
battles with a single version (``game`` = Bl / W / B2 / W2 / Ru / Sa / OR / AS /
Su / M / US / UM). Untagged fights (grunts, shared battles) are left alone.
Black/White's N is one merged row holding both dragons, and Colress has the
same team in both Black 2 and White 2, so neither is listed.
"""

from typing import Iterable, Optional

# (trainer_name, location, species that must be on the team or None, version)
_Entry = tuple[str, str, Optional[str], str]

VERSION_EXCLUSIVE: dict[tuple[str, ...], list[_Entry]] = {
    ("black", "white"): [
        ("Leader Drayden", "Opelucid Gym", None, "black"),
        ("Leader Iris", "Opelucid Gym", None, "white"),
    ],
    ("black-2", "white-2"): [
        ("Pokémon Trainer N", "N's Castle", "zekrom", "black-2"),
        ("Pokémon Trainer N", "N's Castle", "reshiram", "white-2"),
    ],
    ("ruby", "sapphire"): [
        ("Magma Admin Tabitha", "Mt. Chimney", None, "ruby"),
        ("Magma Leader Maxie", "Mt. Chimney", None, "ruby"),
        ("Aqua Admin Matt", "Mt. Chimney", None, "sapphire"),
        ("Aqua Leader Archie", "Mt. Chimney", None, "sapphire"),
        ("Magma Admin Courtney", "Weather Institute", None, "ruby"),
        ("Aqua Admin Shelly", "Weather Institute", None, "sapphire"),
        ("Magma Admin Tabitha", "Magma Hideout", None, "ruby"),
        ("Aqua Admin Matt", "Aqua Hideout", None, "sapphire"),
        ("Magma Admin Courtney", "Seafloor Cavern", None, "ruby"),
        ("Magma Leader Maxie", "Seafloor Cavern", None, "ruby"),
        ("Aqua Admin Shelly", "Seafloor Cavern", None, "sapphire"),
        ("Aqua Leader Archie", "Seafloor Cavern", None, "sapphire"),
    ],
    ("omega-ruby", "alpha-sapphire"): [
        ("Magma Admin Tabitha", "Meteor Falls", None, "omega-ruby"),
        ("Aqua Admin Shelly", "Meteor Falls", None, "alpha-sapphire"),
        ("Magma Admin Tabitha", "Mt. Chimney", None, "omega-ruby"),
        ("Magma Leader Maxie", "Mt. Chimney", None, "omega-ruby"),
        ("Aqua Admin Shelly", "Mt. Chimney", None, "alpha-sapphire"),
        ("Aqua Leader Archie", "Mt. Chimney", None, "alpha-sapphire"),
        ("Magma Admin Courtney", "Southern Island", None, "omega-ruby"),
        ("Aqua Admin Matt", "Southern Island", None, "alpha-sapphire"),
        ("Magma Admin Tabitha", "Weather Institute", None, "omega-ruby"),
        ("Aqua Admin Shelly", "Weather Institute", None, "alpha-sapphire"),
        ("Magma Admin Courtney", "Mt. Pyre", None, "omega-ruby"),
        ("Aqua Admin Matt", "Mt. Pyre", None, "alpha-sapphire"),
        ("Magma Admin Courtney", "Team Magma Hideout", None, "omega-ruby"),
        ("Aqua Admin Matt", "Team Aqua Hideout", None, "alpha-sapphire"),
        ("Magma Leader Maxie", "Seafloor Cavern", None, "omega-ruby"),
        ("Aqua Leader Archie", "Seafloor Cavern", None, "alpha-sapphire"),
        ("Magma Admin Courtney", "Petalburg City", None, "omega-ruby"),
        ("Aqua Admin Matt", "Petalburg City", None, "alpha-sapphire"),
        ("Magma Admin Courtney", "Mossdeep Space Center", None, "omega-ruby"),
        ("Aqua Admin Matt", "Mossdeep Space Center", None, "alpha-sapphire"),
    ],
    ("sun", "moon"): [
        ("Dexio 1", "Heahea City", None, "sun"),
        ("Sina 1", "Heahea City", None, "moon"),
    ],
    ("ultra-sun", "ultra-moon"): [
        ("Dexio 1", "Heahea City", "espeon", "ultra-sun"),
        ("Sina 1", "Heahea City", "glaceon", "ultra-moon"),
        ("Dulse 1", "Seaward Cave", None, "ultra-sun"),
        ("Soliera 1", "Seaward Cave", None, "ultra-moon"),
        ("Dulse 2", "Paniola Ranch", None, "ultra-sun"),
        ("Soliera 2", "Paniola Ranch", None, "ultra-moon"),
        ("Dulse 3", "Aether Paradise", None, "ultra-sun"),
        ("Soliera 3", "Aether Paradise", None, "ultra-moon"),
    ],
}


def _norm(s: str) -> str:
    return (s or "").strip().lower().replace("é", "e")


def version_filter_for(
    game_names: Iterable[str],
    trainer_name: str,
    location: str,
    species: Iterable[str],
) -> Optional[str]:
    """The one version this fight happens in, or None if it's in both."""
    entries = VERSION_EXCLUSIVE.get(tuple(game_names))
    if not entries:
        return None
    team = {_norm(s) for s in species}
    for name, loc, needs, version in entries:
        if _norm(name) != _norm(trainer_name) or _norm(loc) != _norm(location):
            continue
        if needs is None or needs in team:
            return version
    return None
