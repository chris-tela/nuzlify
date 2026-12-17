"""Make a pair of saves per generation (1-6) for trying "Update from save".

For each game, save 1 is a run a few badges in, and save 2 is the same run
played further: same trainer (so the app matches it to the run), more badges
and beaten trainers, and these changes to the Pokémon from save 1:

- every one is a few levels higher, and the starter has evolved;
- one party Pokémon has died and sits alone in the last box (Gen 2+; tick that
  box as a death box in the preview). PKHeX can only rename boxes through a
  ReadOnlySpan, which pythonnet can't pass, so the box keeps its default name.
  In Gen 1 the dead Pokémon is simply released;
- one boxed Pokémon has joined the party and one party Pokémon went to a box;
- new catches on the routes passed since save 1.

Pokémon keep their identity across both saves (PID / encryption constant from
Gen 3 on, DVs in Gen 1-2), as in a real game. Catches use that version's route
data and, from Gen 2 on, a met location the importer maps to that route.

Gen 3, 4 and 6 start from a real save in pokemon-saves/ (PKHeX can't export blank
ones), emptied first; the rest start blank. Reads the local DB (never
production). Usage, from src/backend:
    python ../../scripts/make_update_saves.py <pokemon-saves folder> <output folder>
"""
from __future__ import annotations

import json
import random
import sys
from dataclasses import dataclass, field, replace
from pathlib import Path

sys.path.insert(0, ".")
sys.path.insert(0, str(Path(__file__).resolve().parent))

from api.candidate_routes import species_id  # noqa: E402
from api.trainer_routes import trainer_routes, trainer_slugs  # noqa: E402
from db import models  # noqa: E402
from db.database import SessionLocal, engine  # noqa: E402
from make_play_saves import NOT_CATCHES, badge_bit, crystal_landmarks, mark_yellow  # noqa: E402,F401
from pokesave.progress import TRAINER_FLAG_BASE  # noqa: E402
from tests import savegen  # noqa: E402
from tests.savegen import MonSpec  # noqa: E402


@dataclass
class Game:
    gen: int
    version: str          # app version name
    pkhex: str | None     # blank save version, or None to use template
    template: str | None  # path under pokemon-saves/
    crosswalk: str | None
    trainers: str | None  # trainer table group
    flag_game: str | None # pokesave game name for the trainer flag base
    player: str
    starter: tuple[int, int, int]
    badges: tuple[int, int] = (3, 6)


GAMES = {
    "red": Game(1, "red", "RD", None, None, "red-blue", "Red/Blue", "RED", (1, 2, 3)),
    "crystal": Game(2, "crystal", "C", None, "crystal", "crystal", "Crystal", "KRIS", (155, 156, 157)),
    "emerald": Game(3, "emerald", None, "gen3/gen3_emerald_save.sav", "emerald", "emerald", "Emerald", "MAY", (258, 259, 260)),
    "platinum": Game(4, "platinum", None, "gen4/gen4_platinum_first-save.sav", "platinum", "platinum", "Platinum", "LUCAS", (387, 388, 389)),
    "black-2": Game(5, "black-2", "B2", None, "black-2-white-2", None, None, "NATE", (495, 496, 497)),
    "x": Game(6, "x", None, "gen6/gen6_x_post-looker.sav", "x-y", "x-y", "Pokemon X", "CALEM", (650, 651, 652)),
}

@dataclass
class Mon:
    spec: MonSpec
    dv: int
    where: str | None


@dataclass
class Plan:
    reached: list[str]
    gyms: list[str]
    mons: list[Mon] = field(default_factory=list)


def route_context(db, version: str):
    v = db.query(models.Version).filter(models.Version.version_name == version).one()
    parent: dict[str, str] = {}
    places: dict[str, list[tuple[str, str]]] = {}
    for r in db.query(models.Route).filter(models.Route.version_id == v.version_id).all():
        top = r.derives_from or r.name
        parent[r.name] = top
        for e in r.data or []:
            if not e or not isinstance(e[0], dict) or "name" not in e[0]:
                continue
            methods = {m.get("method") for m in (e[5] if len(e) > 5 else []) if isinstance(m, dict)}
            if methods and methods <= NOT_CATCHES:
                continue
            places.setdefault(top, []).append((r.name, e[0]["name"]))
    return list(v.locations_ordered or []), places, parent


def met_ids(group: str) -> dict[str, int]:
    """App route -> a met-location ID that the importer maps onto it (exact first)."""
    cw = json.loads(Path(f"data/location_crosswalk/{group}.json").read_text(encoding="utf-8"))["locations"]
    out: dict[str, int] = {}
    for kind in ("exact", "one_to_many"):
        for loc, entry in sorted(cw.items(), key=lambda kv: int(kv[0])):
            if entry.get("kind") == kind:
                for slug in entry.get("slugs", []):
                    out.setdefault(slug, int(loc))
    return out


def plan_run(game: Game, badges: int, db, rng: random.Random) -> Plan:
    ordered, places, _ = route_context(db, game.version)
    gyms = [s for s in dict.fromkeys(ordered) if s.endswith("-gym")]
    cut = ordered.index(gyms[badges - 1])
    reached = list(dict.fromkeys(ordered[: cut + 1]))
    where_ids = crystal_landmarks() if game.gen == 2 else met_ids(game.crosswalk) if game.crosswalk else {}
    plan = Plan(reached, gyms[:badges])
    # Where the starter is received: the first story place with a met
    # location (X's Vaniville Town has none; the starter comes in Aquacorde).
    first = next((slug for slug in ordered if slug in where_ids), ordered[0])
    # The starter is drawn first so both stages of a run share it.
    plan.mons.append(Mon(MonSpec(species=game.starter[0], level=14, met_location=where_ids.get(first, 0),
                                 pid=rng.getrandbits(32)), rng.randint(1, 0xFFFF), first))
    earned = 0
    for slug in reached:
        if slug.endswith("-gym"):
            earned += 1
            continue
        options = [o for o in places.get(slug, []) if o[0] in where_ids or game.gen == 1]
        if not options or rng.random() > 0.9:
            continue
        sub, name = rng.choice(options)
        sid = species_id(name)
        if sid is None:
            continue
        level = max(2, 4 + 5 * earned + rng.randint(-2, 3))
        plan.mons.append(Mon(MonSpec(species=sid, level=level, met_location=where_ids.get(sub, 0),
                                     pid=rng.getrandbits(32)), rng.randint(1, 0xFFFF), sub))
    return plan


def new_save(game: Game, saves_dir: Path) -> savegen.Save:
    if game.pkhex:
        sav = savegen.blank(game.pkhex)
    else:
        sav = savegen.from_template(saves_dir / game.template)
        sav.clear_party()
        for f in range(sav.flag_count):
            sav.set_flag(f, False)
        blank_pk = sav.raw.BlankPKM
        for b in range(int(sav.raw.BoxCount)):
            for s in range(int(sav.raw.BoxSlotCount)):
                sav.raw.SetBoxSlotAtIndex(blank_pk, b, s)
    sav.raw.OT = game.player
    if hasattr(sav.raw, "PlayedHours"):
        sav.raw.PlayedHours = 12
    return sav


def set_badges(sav: savegen.Save, game: Game, gyms: list[str]) -> None:
    if game.gen <= 2:
        mask = 0
        for g in gyms:
            mask |= 1 << badge_bit(game.gen, g)
    else:
        mask = (1 << len(gyms)) - 1
    if game.gen == 5:
        sav.raw.Misc.Badges = mask
    else:
        sav.set_badges(mask)


def set_trainers(sav: savegen.Save, game: Game, plan: Plan, parent: dict[str, str], rng: random.Random) -> int:
    if not game.trainers:
        return 0
    reached = set(plan.reached)
    base = TRAINER_FLAG_BASE.get(game.flag_game, 0)
    slugs = trainer_slugs(game.trainers)
    if slugs is not None:
        targets = {t: s for t, s in slugs.items()}
    else:
        rev: dict[int, list[str]] = {}
        cw = json.loads(Path(f"data/location_crosswalk/{game.crosswalk}.json").read_text(encoding="utf-8"))["locations"]
        for loc, entry in cw.items():
            rev[int(loc)] = entry.get("slugs", [])
        targets = {t: next(iter(rev.get(loc, [])), "") for t, loc in (trainer_routes(game.trainers) or {}).items()}
    n = 0
    for t, slug in sorted(targets.items()):
        if parent.get(slug, slug) in reached and rng.random() < 0.85:
            sav.set_flag(base + t)
            n += 1
    return n


def build_pk(sav: savegen.Save, game: Game, m: Mon):
    pk = sav.build_pkm(m.spec)
    if game.gen <= 2:
        pk.DV16 = m.dv
        pk.ResetPartyStats()
        pk.RefreshChecksum()
    return pk


def write(game: Game, sav: savegen.Save, party: list[Mon], boxes: list[Mon], dead: list[Mon], path: Path) -> None:
    for i, m in enumerate(party):
        sav.raw.SetPartySlotAtIndex(build_pk(sav, game, m), i)
    if int(sav.raw.PartyCount) < len(party):
        sav.raw.PartyCount = len(party)
    per_box = int(sav.raw.BoxSlotCount)
    for i, m in enumerate(boxes):
        sav.raw.SetBoxSlotAtIndex(build_pk(sav, game, m), i // per_box, i % per_box)
    if game.gen >= 2:
        grave = int(sav.raw.BoxCount) - 1
        for i, m in enumerate(dead):
            sav.raw.SetBoxSlotAtIndex(build_pk(sav, game, m), grave, i)
    sav.export(path)
    if game.version == "yellow":
        mark_yellow(path)


def leveled(m: Mon, by: int) -> Mon:
    return replace(m, spec=replace(m.spec, level=min(100, m.spec.level + by)))


def make(name: str, saves_dir: Path, out: Path, db) -> list[str]:
    game = GAMES[name]
    _, _, parent = route_context(db, game.version)
    early = plan_run(game, game.badges[0], db, random.Random(f"{name}-run"))
    later = plan_run(game, game.badges[1], db, random.Random(f"{name}-run"))
    # Same seed: the later run starts with exactly save 1's catches.
    assert [m.spec.pid for m in later.mons[: len(early.mons)]] == [m.spec.pid for m in early.mons]

    # Save 1: starter + strongest five in the party, the rest boxed.
    mons1 = early.mons
    party1 = [mons1[0]] + sorted(mons1[1:], key=lambda m: -m.spec.level)[:5]
    box1 = [m for m in mons1 if m not in party1]
    sav1 = new_save(game, saves_dir)
    set_badges(sav1, game, early.gyms)
    t1 = set_trainers(sav1, game, early, parent, random.Random(f"{name}-trainers"))
    f1 = out / f"gen{game.gen}_{name}_save1_{game.badges[0]}-badges.sav"
    write(game, sav1, party1, box1, [], f1)

    # Save 2: everyone from save 1 is 12 levels up, the starter has evolved,
    # party slot 2 died, a boxed one swapped places with party slot 3, and
    # the new catches since save 1 are boxed.
    up = {id(m): leveled(m, 12) for m in mons1}
    starter = up[id(mons1[0])]
    starter = replace(starter, spec=replace(starter.spec, species=game.starter[1]))
    party2 = [starter] + [up[id(m)] for m in party1[1:]]
    dead = [party2.pop(2)] if len(party2) > 3 else []
    box2 = [up[id(m)] for m in box1]
    if box2 and len(party2) > 3:
        party2[3], box2[0] = box2[0], party2[3]
    new = later.mons[len(early.mons):]
    box2 += new
    sav2 = new_save(game, saves_dir)
    set_badges(sav2, game, later.gyms)
    t2 = set_trainers(sav2, game, later, parent, random.Random(f"{name}-trainers"))
    f2 = out / f"gen{game.gen}_{name}_save2_{game.badges[1]}-badges.sav"
    write(game, sav2, party2, box2, dead if game.gen >= 2 else [], f2)
    return [
        f"{f1.name}: {len(early.reached)} places, {len(mons1)} Pokémon, {t1} trainers",
        f"{f2.name}: {len(later.reached)} places, {len(mons1) + len(new) - (0 if game.gen >= 2 else len(dead))} Pokémon "
        f"({len(new)} new, {len(dead)} dead), {t2} trainers",
    ]


def main() -> int:
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    if engine.url.host not in ("localhost", "127.0.0.1", None):
        sys.exit(f"refusing to read a non-local DB ({engine.url.host})")
    saves_dir, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    db = SessionLocal()
    for name in GAMES:
        for line in make(name, saves_dir, out, db):
            print(line)
    return 0


if __name__ == "__main__":
    sys.exit(main())
