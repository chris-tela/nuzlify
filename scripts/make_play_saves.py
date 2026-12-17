"""Make play-through saves for trying the save import by hand (Gen 1 and Gen 2).

Each save plays a game's story (the app's locations_ordered) up to its Nth gym:
most trainers beaten on every route up to there, the badges for those gyms, a
catch on most routes passed (that version's own route data, so version
exclusives are right), the starter, and one Pokémon traded in from another
trainer. Gold/Silver catches carry no location, as in the real games; Crystal
catches carry their real landmark.

Reads the local DB (never production). Usage, from src/backend:
    python ../../scripts/make_play_saves.py <output folder>
"""
from __future__ import annotations

import json
import random
import sys
from pathlib import Path

sys.path.insert(0, ".")

from api.candidate_routes import species_id  # noqa: E402
from api.trainer_routes import trainer_slugs  # noqa: E402
from db import models  # noqa: E402
from db.database import SessionLocal, engine  # noqa: E402
from tests import savegen  # noqa: E402
from tests.savegen import MonSpec  # noqa: E402

# name: (PKHeX GameVersion, app version, trainer table, player name, starter line)
GAMES = {
    "red": ("RD", "red", "red-blue", "RED", (4, 5, 6)),
    # PKHeX's "BU" blank is Japanese Blue; Red and Blue share one save format,
    # so Blue starts from the international Red/Blue blank.
    "blue": ("RD", "blue", "red-blue", "BLUE", (7, 8, 9)),
    "yellow": ("YW", "yellow", "yellow", "ASH", (25, 25, 25)),
    "gold": ("GD", "gold", "gold-silver", "GOLD", (155, 156, 157)),
    "silver": ("SI", "silver", "gold-silver", "SILVER", (158, 159, 160)),
    "crystal": ("C", "crystal", "crystal", "KRIS", (152, 153, 154)),
}
# Badge bit per gym (Gen 2 keeps Kanto's in bits 8-15).
KANTO_GYMS = ["pewter", "cerulean", "vermilion", "celadon", "fuchsia", "saffron", "cinnabar", "viridian"]
JOHTO_GYMS = ["violet", "azalea", "goldenrod", "ecruteak", "cianwood", "olivine", "mahogany", "blackthorn"]
STAGES = {1: [2, 5, 8], 2: [2, 5, 8, 16]}
NOT_CATCHES = {"npc-trade", "gift"}


def badge_bit(gen: int, gym_slug: str) -> int:
    town = gym_slug.removesuffix("-gym")
    if gen == 1:
        return KANTO_GYMS.index(town)
    return JOHTO_GYMS.index(town) if town in JOHTO_GYMS else 8 + KANTO_GYMS.index(town)


def load_version(db, name: str) -> tuple[list[str], dict[str, list[str]]]:
    """Story order, and top-level place -> catchable species (sub-areas folded)."""
    v = db.query(models.Version).filter(models.Version.version_name == name).one()
    places: dict[str, list[str]] = {}
    for r in db.query(models.Route).filter(models.Route.version_id == v.version_id).all():
        for e in r.data or []:
            if not e or not isinstance(e[0], dict) or "name" not in e[0]:
                continue
            methods = {m.get("method") for m in (e[5] if len(e) > 5 else []) if isinstance(m, dict)}
            if methods and methods <= NOT_CATCHES:
                continue
            places.setdefault(r.derives_from or r.name, []).append((r.name, e[0]["name"]))
    return list(v.locations_ordered or []), places


def crystal_landmarks() -> dict[str, int]:
    """App route (or sub-area) -> a Crystal landmark that covers it."""
    cw = json.loads(Path("data/location_crosswalk/crystal.json").read_text(encoding="utf-8"))["locations"]
    out: dict[str, int] = {}
    for lm, entry in sorted(cw.items(), key=lambda kv: int(kv[0])):
        for slug in entry.get("slugs", []):
            out.setdefault(slug, int(lm))
    return out


def mark_yellow(path: Path) -> None:
    """A real Yellow save has Pikachu (index 0x54) as its starter at 0x29C3,
    which is how the app tells it from Red/Blue; PKHeX's blank leaves it 0.
    The Gen 1 checksum (0x3523) covers 0x2598-0x3522."""
    data = bytearray(path.read_bytes())
    data[0x29C3] = 0x54
    data[0x3523] = ~sum(data[0x2598:0x3523]) & 0xFF
    path.write_bytes(bytes(data))


def make(game: str, badges: int, out: Path, db) -> str:
    pk_version, app_version, table, player, starter_line = GAMES[game]
    rng = random.Random(f"{game}-{badges}")
    ordered, places = load_version(db, app_version)
    gen = 1 if table in ("red-blue", "yellow") else 2
    gyms = [s for s in dict.fromkeys(ordered) if s.endswith("-gym")]
    cut = len(ordered) - 1 if badges >= len(gyms) else ordered.index(gyms[badges - 1])
    reached = list(dict.fromkeys(ordered[: cut + 1]))
    landmarks = crystal_landmarks() if game == "crystal" else {}

    sav = savegen.blank(pk_version)
    sav._sav.OT = player

    for flag, slug in trainer_slugs(table).items():
        if slug in reached and rng.random() < 0.85:
            sav.set_flag(flag)
    mask = 0
    for g in gyms[:badges]:
        mask |= 1 << badge_bit(gen, g)
    sav.set_badges(mask)

    def spec(species: int, level: int, where: str | None, mine: bool = True) -> MonSpec:
        if game in ("gold", "silver"):
            return MonSpec(species=species, level=level, met_level=0, ot_is_player=mine)
        if game == "crystal":
            return MonSpec(species=species, level=level, met_location=landmarks.get(where or "", 0),
                           ot_is_player=mine)
        return MonSpec(species=species, level=level, ot_is_player=mine)

    mons: list[MonSpec] = []
    earned = 0
    for slug in reached:
        if slug.endswith("-gym"):
            earned += 1
            continue
        options = places.get(slug)
        if not options or rng.random() > 0.65:
            continue
        sub, name = rng.choice(options)
        sid = species_id(name)
        if sid is None:
            continue
        mons.append(spec(sid, max(2, 4 + 5 * earned + rng.randint(-2, 3)), sub))
    top = min(100, 8 + 6 * badges)
    starter = starter_line[0 if top < 16 else 1 if top < 34 else 2]
    first = "new-bark-town" if gen == 2 else "pallet-town"
    mons.insert(0, spec(starter, top, first))
    mons.append(spec(122, max(5, top - 10), None, mine=False))  # Mr. Mime, traded in

    party = sorted(mons, key=lambda m: -m.level)[:6]
    stored = [m for m in mons if m not in party] or [party.pop()]
    def built(m: MonSpec):
        # Random DVs, as in a real game: the app tells Gen 1/2 Pokémon apart
        # by DVs, trainer ID and family, so equal DVs would merge them.
        pk = sav.build_pkm(m)
        pk.DV16 = rng.randint(1, 0xFFFF)
        pk.ResetPartyStats()
        pk.RefreshChecksum()
        return pk

    for i, m in enumerate(party):
        sav._sav.SetPartySlotAtIndex(built(m), i)
    if int(sav._sav.PartyCount) < len(party):
        sav._sav.PartyCount = len(party)
    for i, m in enumerate(stored):
        sav._sav.SetBoxSlotAtIndex(built(m), i // 20, i % 20)

    name = f"gen{gen}_{game}_{badges}-badges.sav"
    sav.export(out / name)
    if game == "yellow":
        mark_yellow(out / name)
    return f"{name}: {len(reached)} places reached, {len(mons)} Pokémon"


def main() -> int:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    if engine.url.host not in ("localhost", "127.0.0.1", None):
        sys.exit(f"refusing to read a non-local DB ({engine.url.host})")
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    db = SessionLocal()
    for game in GAMES:
        gen = 1 if GAMES[game][2] in ("red-blue", "yellow") else 2
        for badges in STAGES[gen]:
            print(make(game, badges, out, db))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
