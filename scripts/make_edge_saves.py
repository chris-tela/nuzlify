"""Make edge-case saves for trying the save import by hand (Gen 1 and Gen 2).

Each save stresses one corner of the import screen: a crowded route, a save
with nothing in it, a fainted party, odd names, full boxes and so on. See
EDGE_CASES below; the README written next to the saves lists what each tests.

Reads the local DB (never production). Usage, from src/backend:
    python ../../scripts/make_edge_saves.py <output folder>
"""
from __future__ import annotations

import random
import sys
from pathlib import Path

sys.path.insert(0, ".")
sys.path.insert(0, str(Path(__file__).parent))

from api.candidate_routes import species_id  # noqa: E402
from api.trainer_routes import trainer_slugs  # noqa: E402
from db.database import SessionLocal, engine  # noqa: E402
from make_play_saves import GAMES, badge_bit, crystal_landmarks, load_version, mark_yellow  # noqa: E402
from tests import savegen  # noqa: E402
from tests.savegen import MonSpec  # noqa: E402


class Edge:
    """A save being built: a game, its story order and its catchable species."""

    def __init__(self, game: str, db, seed: str):
        self.game = game
        pk_version, self.version, self.table, player, self.starters = GAMES[game]
        self.gen = 1 if self.table in ("red-blue", "yellow") else 2
        self.rng = random.Random(seed)
        self.ordered, self.places = load_version(db, self.version)
        self.gyms = [s for s in dict.fromkeys(self.ordered) if s.endswith("-gym")]
        self.landmarks = crystal_landmarks() if game == "crystal" else {}
        self.sav = savegen.blank(pk_version)
        self.sav._sav.OT = player
        self.party: list = []
        self.box: list = []

    # -- progress --------------------------------------------------------
    def reached(self, badges: int) -> list[str]:
        if badges == 0:
            return list(dict.fromkeys(self.ordered[: self.ordered.index(self.gyms[0])]))
        cut = len(self.ordered) - 1 if badges >= len(self.gyms) else self.ordered.index(self.gyms[badges - 1])
        return list(dict.fromkeys(self.ordered[: cut + 1]))

    def badges(self, gyms: list[str]) -> None:
        mask = 0
        for g in gyms:
            mask |= 1 << badge_bit(self.gen, g)
        self.sav.set_badges(mask)

    def trainers(self, places: list[str], share: float = 0.85) -> None:
        for flag, slug in trainer_slugs(self.table).items():
            if slug in places and self.rng.random() < share:
                self.sav.set_flag(flag)

    # -- Pokémon ---------------------------------------------------------
    def pkm(self, species: int, level: int, where: str | None = None, *, mine: bool = True,
            nickname: str | None = None, fainted: bool = False, egg: bool = False):
        if self.game in ("gold", "silver"):
            spec = MonSpec(species=species, level=level, met_level=0, ot_is_player=mine, is_egg=egg)
        elif self.game == "crystal":
            spec = MonSpec(species=species, level=level, met_location=self.landmarks.get(where or "", 0),
                           ot_is_player=mine, is_egg=egg)
        else:
            spec = MonSpec(species=species, level=level, ot_is_player=mine, is_egg=egg)
        pk = self.sav.build_pkm(spec)
        # Random DVs, as in a real game: the app tells Gen 1/2 Pokémon apart
        # by DVs, trainer ID and family, so equal DVs would merge them.
        pk.DV16 = self.rng.randint(1, 0xFFFF)
        pk.ResetPartyStats()
        if nickname:
            pk.Nickname = nickname
            if hasattr(pk, "IsNicknamed"):
                pk.IsNicknamed = True
        if fainted:
            pk.Stat_HPCurrent = 0
        pk.RefreshChecksum()
        return pk

    def catch(self, place: str, n: int, level: tuple[int, int] = (5, 12)) -> list:
        """n Pokémon from a place's encounter table (sub-areas picked at random)."""
        out = []
        for _ in range(n):
            sub, name = self.rng.choice(self.places[place])
            sid = species_id(name)
            if sid:
                out.append(self.pkm(sid, self.rng.randint(*level), sub))
        return out

    def starter(self, level: int, **kw):
        line = self.starters[0 if level < 16 else 1 if level < 34 else 2]
        return self.pkm(line, level, "new-bark-town" if self.gen == 2 else "pallet-town", **kw)

    def write(self, out: Path, name: str) -> str:
        sav = self.sav._sav
        for i, pk in enumerate(self.party[:6]):
            sav.SetPartySlotAtIndex(pk, i)
        if int(sav.PartyCount) < len(self.party[:6]):
            sav.PartyCount = len(self.party[:6])
        per_box = int(sav.BoxSlotCount)
        for i, pk in enumerate(self.box):
            sav.SetBoxSlotAtIndex(pk, i // per_box, i % per_box)
        path = out / f"gen{self.gen}_{self.game}_{name}.sav"
        self.sav.export(path)
        if self.game == "yellow":
            mark_yellow(path)
        return f"{path.name}: {len(self.party[:6])} in party, {len(self.box)} in boxes"


def put(e: Edge, party: list, box: list | None = None) -> None:
    e.party, e.box = party[:6], (party[6:] + (box or []))
    # PKHeX can't reload a Gen 1/2 save with an empty box 0, so park a
    # traded-in Mr. Mime there; another trainer's Pokémon is never a catch.
    if not e.box:
        e.box = [e.pkm(122, 10, mine=False)]


# --- the cases ------------------------------------------------------------

def crowded_route(db):
    e = Edge("crystal", db, "crowded")
    e.badges(e.gyms[:1]); e.trainers(e.reached(1))
    put(e, [e.starter(14)] + e.catch("johto-route-32", 17, (4, 10)))
    return e, "crowded-route", "18 Pokémon all caught on Route 32: the timeline row should wrap into a grid."


def crowded_subareas(db):
    e = Edge("crystal", db, "subareas")
    e.badges(e.gyms[:4]); e.trainers(e.reached(4))
    put(e, [e.starter(30)] + e.catch("union-cave", 10, (8, 16)) + e.catch("mt-mortar", 8, (14, 24)))
    return e, "crowded-subareas", "Union Cave and Mt. Mortar catches: many area dropdowns on two rows."


def crowded_candidates(db):
    e = Edge("gold", db, "candidates")
    e.badges(e.gyms[:2]); e.trainers(e.reached(2))
    mons = [e.starter(18)]
    for place in ("johto-route-29", "johto-route-30", "johto-route-32"):
        mons += e.catch(place, 5, (3, 12))
    put(e, mons)
    return e, "crowded-candidates", "15 Gold catches with no location: a long 'where was this caught' list."


def crowded_forest(db):
    e = Edge("red", db, "forest")
    e.badges(e.gyms[:1]); e.trainers(e.reached(1))
    put(e, [e.starter(14)] + e.catch("viridian-forest", 12, (3, 6)))
    return e, "crowded-forest", "13 Gen 1 Pokémon, 12 from Viridian Forest: Gen 1 has no catch location."


def starter_only(db):
    e = Edge("crystal", db, "starter")
    put(e, [e.starter(5)])
    return e, "starter-only", "Just the starter: no badges, no trainers. The timeline may be empty."


def no_catches(db):
    e = Edge("crystal", db, "nocatch")
    e.badges(e.gyms[:8]); e.trainers(e.reached(8))
    put(e, [e.starter(45)])
    return e, "8-badges-no-catches", "All 8 Johto badges but only the starter: lots of '!' routes to mark Seen."


def no_trainers(db):
    e = Edge("red", db, "notrainer")
    e.badges(e.gyms[:3])
    put(e, [e.starter(28)] + e.catch("kanto-route-1", 2) + e.catch("mt-moon", 2, (8, 12)))
    return e, "3-badges-no-trainers", "Badges but no trainer flags at all: routes come only from badges and catches."


def trainers_no_badges(db):
    e = Edge("red", db, "nobadge")
    e.trainers(e.reached(3), share=1.0)
    put(e, [e.starter(20)] + e.catch("kanto-route-1", 1) + e.catch("viridian-forest", 1))
    return e, "trainers-no-badges", "Every trainer up to Cerulean beaten but no badges."


def all_traded(db):
    e = Edge("crystal", db, "traded")
    e.badges(e.gyms[:2]); e.trainers(e.reached(2))
    traded = [e.pkm(s, 20, mine=False) for s in (122, 83, 95, 108, 115, 128)]  # Mr. Mime, Farfetch'd, ...
    put(e, traded, [e.starter(16)])
    return e, "all-traded", "A party of six traded-in Pokémon (other OT): none should count as your catch."


def fainted_party(db):
    e = Edge("crystal", db, "fainted")
    e.badges(e.gyms[:3]); e.trainers(e.reached(3))
    mons = e.catch("johto-route-29", 2) + e.catch("johto-route-30", 2) + e.catch("johto-route-32", 1)
    for pk in mons:
        pk.Stat_HPCurrent = 0
        pk.RefreshChecksum()
    put(e, [e.starter(22)] + mons)
    return e, "fainted-party", "Five of six party Pokémon at 0 HP: Fainted tags."


def odd_names(db):
    e = Edge("crystal", db, "names")
    e.badges(e.gyms[:2]); e.trainers(e.reached(2))
    mons = [
        e.starter(18, nickname="BOB"),
        e.pkm(83, 15, "johto-route-32"),                    # Farfetch'd
        e.pkm(122, 15, mine=False),                         # Mr. Mime
        e.pkm(29, 12, "johto-route-32", nickname="LADY"),   # Nidoran♀
        e.pkm(32, 12, "johto-route-32"),                    # Nidoran♂
        e.pkm(250, 40, nickname="HO-OH"),                   # Ho-Oh, a nickname equal to the species
        e.pkm(201, 9, "ruins-of-alph"),                     # Unown
    ]
    put(e, mons)
    return e, "odd-names", "Farfetch'd, Mr. Mime, Nidoran F/M, Unown, Ho-Oh and nicknames: sprites and names."


def egg_in_party(db):
    e = Edge("crystal", db, "egg")
    e.badges(e.gyms[:1]); e.trainers(e.reached(1))
    put(e, [e.starter(14), e.pkm(175, 5, egg=True)] + e.catch("johto-route-30", 2))
    return e, "egg-in-party", "A Togepi egg in the party: it shouldn't be offered as a catch."


def full_boxes(db):
    e = Edge("crystal", db, "boxes")
    e.badges(e.gyms[:8]); e.trainers(e.reached(8))
    mons = [e.starter(50)]
    places = [p for p in e.reached(8) if p in e.places]
    while len(mons) < 200:
        mons += e.catch(e.rng.choice(places), 1, (5, 40))
    put(e, mons)
    return e, "200-pokemon", "200 Pokémon across the boxes from every route reached: scrolling and speed."


def kanto_badges_only(db):
    e = Edge("gold", db, "kanto")
    e.badges([g for g in e.gyms if g.removesuffix("-gym") in
              ("pewter", "cerulean", "vermilion")])
    put(e, [e.starter(40)] + e.catch("johto-route-29", 2))
    return e, "kanto-badges-only", "Three Kanto badges and no Johto ones, an impossible order."


def champion(db):
    e = Edge("crystal", db, "champion")
    e.badges(e.gyms); e.trainers(e.reached(16))
    mons = [e.starter(100)]
    for place in ("johto-route-32", "union-cave", "mt-mortar"):
        mons += e.catch(place, 2, (90, 100))
    put(e, mons)
    return e, "16-badges-lv100", "All 16 badges, a level 100 team: the whole timeline."


EDGE_CASES = [crowded_route, crowded_subareas, crowded_candidates, crowded_forest, starter_only,
              no_catches, no_trainers, trainers_no_badges, all_traded, fainted_party, odd_names,
              egg_in_party, full_boxes, kanto_badges_only, champion]


def main() -> int:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    if engine.url.host not in ("localhost", "127.0.0.1", None):
        sys.exit(f"refusing to read a non-local DB ({engine.url.host})")
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    db = SessionLocal()
    lines = ["Edge-case saves for the save import. Made by scripts/make_edge_saves.py.", ""]
    for case in EDGE_CASES:
        try:
            e, name, what = case(db)
            print(e.write(out, name))
            lines.append(f"gen{e.gen}_{e.game}_{name}.sav  {what}")
        except Exception as exc:  # keep going; report which case broke
            print(f"{case.__name__}: FAILED {exc!r}")
    (out / "README.txt").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
