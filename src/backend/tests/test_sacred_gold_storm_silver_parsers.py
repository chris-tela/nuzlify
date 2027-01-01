"""Tests for the Sacred Gold / Storm Silver parsers, on small hand-written inputs.

The parsers live under src/data/rom_hacks/pokemon_sacred_gold_storm_silver/parsers
and are plain scripts, so they're imported by path. TestFullData checks the
generated files and is skipped without the private data.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

_HACK_DIR = Path(__file__).resolve().parents[2] / "data" / "rom_hacks" / "pokemon_sacred_gold_storm_silver"
sys.path.insert(0, str(_HACK_DIR / "parsers"))
import sgss_common as sc  # noqa: E402

# Other hacks use the same module names, so load these fresh and leave none behind.
_NAMES = ("parse_battle", "parse_locations", "parse_specials", "parse_species", "parse_trainers")
_saved = {name: sys.modules.pop(name) for name in _NAMES if name in sys.modules}
import parse_battle as pb  # noqa: E402
import parse_locations as pl  # noqa: E402
import parse_specials as pe  # noqa: E402
import parse_species as ps  # noqa: E402
import parse_trainers as pt  # noqa: E402

for _name in _NAMES:
    del sys.modules[_name]
sys.modules.update(_saved)
sys.path.remove(str(_HACK_DIR / "parsers"))

RATES = {
    "time_morning": [60, 40], "time_day": [60, 40], "time_night": [60, 40], "surf": [90, 10],
    "old_rod": [100], "good_rod": [100], "super_rod": [100], "rock_smash": [90, 10],
    "hoenn_music": [20, 20], "sinnoh_music": [20, 20],
}


def table(*slots):
    return {"encs": [{"s": name, "mn": level} for name, level in slots]}


def by_name(rows, name):
    return [r for r in rows if r[0]["name"] == name]


def test_overrides_are_read_without_running_them():
    assert sc.parse_overrides('var overrides = {"poks": {"Mew": 1}};\nalert(1)') == {"poks": {"Mew": 1}}


def test_species_slugs():
    names = ("Farfetch’d", "Mr. Mime", "Nidoran♀", "Nidoran-M", "Ho-Oh", "Deoxys", "Rotom-Wash", "Mime Jr.")
    assert [sc.species_slug(n) for n in names] == [
        "farfetchd", "mr-mime", "nidoran-f", "nidoran-m", "ho-oh", "deoxys-normal", "rotom-wash", "mime-jr"]


def test_overlay_row_drops_empty_abilities_and_repeated_types():
    row = ps.overlay_row({"name": "Yanma", "types": ["Bug", "Bug"], "abs": ["Compoundeyes", "-"],
                          "bs": {"hp": 1, "at": 2, "df": 3, "sa": 4, "sd": 5, "sp": 6}})
    assert row["types"] == ["bug"] and row["abilities"] == ["compound-eyes"]
    assert (row["base_special_attack"], row["base_speed"]) == (4, 6)


class TestBattle:
    MOVE = {"t": "Grass", "bp": 60, "cat": "Physical", "acc": 100, "pp": 30, "prio": 0}

    def test_a_changed_move_says_what_changed(self):
        move = pb.changed_move(self.MOVE, "Cut", "Normal", 50)
        assert (move["type"], move["power"]) == ("grass", 60)
        assert move["effect"] == "Power 60, was 50. Grass type, was Normal."

    def test_an_unchanged_move_is_left_out(self):
        assert pb.changed_move(self.MOVE, "Cut", "Grass", 60) is None

    def test_chart_is_gen_4(self):
        chart = pb.type_chart()
        assert "fairy" not in chart and len(chart) == 17
        assert chart["ghost"]["steel"] == chart["dark"]["steel"] == 0.5
        assert chart["poison"]["steel"] == 0


class TestLocations:
    def test_rates_add_up_and_times_split(self):
        section = {"time_morning": table(("Pidgey", 3), ("Pidgey", 5)), "time_day": table(("Pidgey", 3), ("Pidgey", 4)),
                   "time_night": table(("Hoothoot", 3), ("Rattata", 3)), "surf": table(("Magikarp", 9), ("Magikarp", 7))}
        rows = pl.encounters("route 29", section, RATES)
        [pidgey], [magikarp] = by_name(rows, "pidgey"), by_name(rows, "magikarp")
        assert pidgey[5][0]["rates"] == {"time-morning": 100, "time-day": 100}
        assert (pidgey[1]["min_level"], pidgey[2]["max_level"]) == (3, 5)
        assert magikarp[5][0] == {"method": "surf", "rates": {"default": 100}, "special": False,
                                  "special_condition": None}

    def test_storm_silver_levels_differ_in_the_bell_tower(self):
        same = table(("Gastly", 40), ("Gastly", 43))
        rows = pl.encounters("bell tower 2f", {t: same for t in pl.TIMES}, RATES)
        assert [(r[3]["game_name"], r[1]["min_level"], r[2]["max_level"]) for r in rows] == [
            ("sacred-gold", 40, 43), ("storm-silver", 45, 48)]

    def test_sounds_that_differ_by_version(self):
        day = table(*[("Rattata", 50)] * 6)
        section = {"time_day": day, "hoenn_music": table(("Arcanine", 0), ("Alakazam", 0))}
        games = {r[0]["name"]: r[3]["game_name"] for r in pl.sound_rows("route 8", section, RATES)}
        assert games == {"arcanine": "sacred-gold", "alakazam": "sacred-gold",
                         "gengar": "storm-silver", "ninetales": "storm-silver"}

    def test_swarms_by_version(self):
        rows = pl.swarm_rows("route 35", {"time_day": table(("Yanma", 17), ("Yanma", 18))})
        assert [(r[0]["name"], r[3]["game_name"]) for r in rows] == [
            ("illumise", "sacred-gold"), ("volbeat", "storm-silver")]

    def test_every_place_has_a_walkthrough_parent(self):
        assert len(set(pl.WALKTHROUGH)) == len(pl.WALKTHROUGH)
        for location in pl.SECTIONS.values():
            if location not in pl.WALKTHROUGH:
                assert pl.parent_of(location) in pl.WALKTHROUGH
        assert pl.parent_of("mt mortar 1f lower cave") == "mt mortar"
        assert pl.parent_of("route 2 north") == "route 2"


def test_special_encounters_are_at_known_places():
    for _, _, location, *_ in pe.EVENTS:
        if location and location not in pl.WALKTHROUGH and location not in pl.SECTIONS.values():
            assert pl.parent_of(location) in pl.WALKTHROUGH


class TestTrainers:
    @staticmethod
    def rows():
        def block(name, level, *moves):
            return [["Pokemon:", name], ["Level:", level], ["Ability:", "Static"], ["Item:", "None"],
                    ["Moves:", moves[0]], *[["", m] for m in moves[1:]], ["Pokepaste:", "x"]]

        def beside(left, right):
            return [[*a, *[""] * (8 - len(a)), *b] for a, b in zip(left, right)]

        moves = ("Faint Attack", "Mud Slap", "Surf", "None")
        return [
            ["Will", *[""] * 7, "Will (Rematch)"], *beside(block("Jynx", "55.0", *moves), block("Jynx", "81.0", *moves)),
            ["Silver (Azalea Town)"], [""], ["Silver [Chikorita]", *[""] * 7, "Silver [Totodile]"],
            *beside([["Pokemon:", "Bayleef"], ["Level:", "21.0"]], [["Pokemon:", "Croconaw"], ["Level:", "21.0"]]),
        ]

    def test_rematches_and_starter_variants(self):
        found = pt.parse_tab(self.rows())
        assert set(found) == {"Will", "Will (Rematch)", "Silver (Azalea Town)"}
        assert found["Will (Rematch)"][0][1][0]["level"] == 81
        assert [team[0]["name"] for _, team in found["Silver (Azalea Town)"]] == ["Bayleef", "Croconaw"]

    def test_team_member_fields(self):
        [(_, [jynx])] = pt.parse_tab(self.rows())["Will"]
        assert jynx["moves"] == ["Feint Attack", "Mud-Slap", "Surf"]
        assert (jynx["ability"], jynx["item"]) == ("Static", None)

    def test_silver_is_filtered_by_the_players_starter(self):
        entry = pt.rival("Silver (Azalea Town)", "Azalea Town", "azalea town")
        out = pt.fights({pt.RIVALS: pt.parse_tab(self.rows())}, entry, False)
        # Silver's Chikorita beats your Totodile; their Totodile beats your Cyndaquil.
        assert [t["starter_filter"] for t in out] == ["Totodile", "Cyndaquil"]
        assert len({t["id"] for t in out}) == 2
        assert out[0]["pokemon"][0]["moves"] == []


class TestFullData:
    @staticmethod
    def load(rel):
        return json.loads((_HACK_DIR / rel).read_text(encoding="utf-8"))

    def test_fights_and_gyms(self):
        trainers = self.load("trainers/trainers.json")["trainers"]
        assert [t["battle_order"] for t in trainers] == list(range(1, 61))
        gyms = self.load("trainers/gyms.json")["gyms"]
        aces = {t["id"]: max(p["level"] for p in t["pokemon"]) for t in trainers}
        assert [aces[g["leader_trainer_id"]] for g in gyms] == [
            15, 21, 24, 29, 35, 40, 43, 50, 61, 62, 63, 64, 65, 66, 68, 70]

    def test_trainers_have_abilities_their_species_has(self):
        species = {p["slug"]: p["abilities"] for p in self.load("species/complete_overlay.json")["pokemon"]}
        for t in self.load("trainers/trainers.json")["trainers"]:
            for p in t["pokemon"]:
                if p["ability"]:
                    assert sc.slugify(p["ability"]) in species[p["lookup_name"]], (t["id"], p["name"])

    def test_every_table_adds_up_to_100_percent(self):
        for route in self.load("locations/location_encounters.json")["routes"]:
            for game in (sc.SG, sc.SS):
                totals: dict[tuple, int] = {}
                for *_, name, _region, methods in route["data"]:
                    for m in methods:
                        if m["special_condition"] or game not in name["game_name"]:
                            continue
                        for when in pl.TIMES.values():
                            rate = m["rates"].get("default", m["rates"].get(when, 0))
                            totals[m["method"], when] = totals.get((m["method"], when), 0) + rate
                assert set(totals.values()) <= {100}, (route["name"], game, totals)
