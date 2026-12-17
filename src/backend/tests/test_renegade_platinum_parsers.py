"""Tests for the Renegade Platinum data parsers.

The parsers live under src/data/rom_hacks/pokemon_renegade_platinum/parsers
and are plain scripts, so they are put on sys.path here.
"""
from datetime import datetime, date
import sys
from pathlib import Path

import pytest

_HACK_DIR = Path(__file__).resolve().parents[2] / "data" / "rom_hacks" / "pokemon_renegade_platinum"
_PARSERS = _HACK_DIR / "parsers"
# Other rom hacks' parsers reuse these module names (parse_trainers,
# parse_wild_encounters, ...). Put this hack's folder first and drop any copy
# another test file already imported, so the names below load from here.
sys.path[:] = [str(_PARSERS)] + [p for p in sys.path if p != str(_PARSERS)]
for _f in _PARSERS.glob("*.py"):
    sys.modules.pop(_f.stem, None)

import rp_common  # noqa: E402
import parse_wild_encounters as pwe  # noqa: E402
import parse_overlay as pov  # noqa: E402
import parse_special_encounters as pse  # noqa: E402
import parse_trainers as ptr  # noqa: E402


class TestSpeciesNames:
    @pytest.mark.parametrize("raw,expected", [
        ("#387 Turtwig", "turtwig"),
        ("Turtwig", "turtwig"),
        ("#032 Nidoran ♂", "nidoran-m"),
        ("Nidoran♂", "nidoran-m"),
        ("#029 Nidoran ♀", "nidoran-f"),
        ("Nidoran♀", "nidoran-f"),
        ("Farfetch'd", "farfetchd"),
        ("#083 Farfetch'd", "farfetchd"),
        ("Mr. Mime", "mr-mime"),
        ("Mime Jr.", "mime-jr"),
        ("Porygon-Z", "porygon-z"),
        ("Ho-oh", "ho-oh"),
        ("Ho-Oh", "ho-oh"),
        ("Flabébé", "flabebe"),
    ])
    def test_species_to_slug(self, raw, expected):
        assert rp_common.species_to_slug(raw) == expected


class TestLocationNames:
    @pytest.mark.parametrize("raw,expected", [
        ("Twinleaf Town", "twinleaf town"),
        ("Route 204 ~ South", "route 204 south"),
        ("Mt. Coronet ~ Route 211 Entrance", "mt coronet route 211 entrance"),
        ("Oreburgh Gate ~ 1F", "oreburgh gate 1f"),
        ("Pokémon League", "pokemon league"),
        ("Great Marsh ~ Area 1/2", "great marsh area 1/2"),
        ("ROUTE 201", "route 201"),
        ("Iron Island ~ Inside ~ B2F, B3F", "iron island inside b2f b3f"),
    ])
    def test_normalize_location(self, raw, expected):
        assert rp_common.normalize_location(raw) == expected

    @pytest.mark.parametrize("name,parent", [
        ("oreburgh mine 1f", "oreburgh mine"),
        ("oreburgh mine b1f", "oreburgh mine"),
        ("oreburgh gate 1f", "oreburgh gate"),
        ("oreburgh gate b1f", "oreburgh gate"),
        ("iron island outside", "iron island"),
        ("iron island inside 1f b1f", "iron island"),
        ("iron island inside b2f b3f", "iron island"),
        ("victory road 1f", "victory road"),
        ("victory road 1f back 1", "victory road"),
        ("great marsh area 1/2", "great marsh"),
        ("mt coronet route 211 entrance", "mt coronet"),
        ("mt coronet snow area", "mt coronet"),
        ("mt coronet 2f", "mt coronet"),
        ("stark mountain interior", "stark mountain"),
        ("route 204 south", "route 204"),
        ("route 205 north", "route 205"),
        ("route 211 west", "route 211"),
        ("eterna forest outside", "eterna forest"),
    ])
    def test_floors_derive_from_platinum_parents(self, name, parent):
        assert rp_common.derives_from(name) == parent

    @pytest.mark.parametrize("name", [
        "oreburgh mine",
        "oreburgh gate",
        "iron island",
        "route 201",
        "oreburgh city",
        "oreburgh gym",
        "wayward cave",
        "old chateau",
        "ravaged path",
    ])
    def test_parents_and_standalone_areas_do_not_derive(self, name):
        assert rp_common.derives_from(name) == ""

    def test_single_table_aliases_live_on_the_parent(self):
        assert rp_common.canonical_location("wayward cave both") == "wayward cave"
        assert rp_common.canonical_location("old chateau all rooms") == "old chateau"
        assert rp_common.derives_from("wayward cave both") == ""
        assert rp_common.derives_from("old chateau all rooms") == ""


class TestWalkthroughCondensation:
    def _names(self, areas):
        return [loc["name"] for loc in pwe.build_locations_ordered([{"name": n} for n in areas])]

    def test_consecutive_mine_floors_become_one_card(self):
        names = self._names([
            "route 203",
            "oreburgh gate 1f",
            "oreburgh gate b1f",
            "route 207",
            "oreburgh mine 1f",
            "oreburgh mine b1f",
            "route 204 north",
        ])
        assert "oreburgh gate 1f" not in names
        assert "oreburgh mine b1f" not in names
        core = [n for n in names if n in {
            "route 203", "oreburgh gate", "route 207", "oreburgh mine", "route 204",
        }]
        assert core == [
            "route 203", "oreburgh gate", "route 207", "oreburgh mine", "route 204",
        ]
        assert names.count("oreburgh mine") == 1
        assert names.count("oreburgh gate") == 1

    def test_mt_coronet_and_split_routes_revisit_like_platinum(self):
        names = self._names([
            "route 211 west",
            "mt coronet route 211 entrance",
            "route 211 east",
            "mt coronet b1f",
            "mt coronet route 216 entrance",
            "route 216",
            "mt coronet 2f",
            "mt coronet 3f",
        ])
        core = [n for n in names if n in {"route 211", "mt coronet", "route 216"}]
        assert core == [
            "route 211", "mt coronet", "route 211", "mt coronet", "route 216", "mt coronet",
        ]

    def test_iron_island_and_victory_road_collapse(self):
        names = self._names([
            "iron island outside",
            "iron island inside 1f b1f",
            "iron island inside b2f b3f",
            "route 223",
            "victory road 1f",
            "victory road 2f",
            "victory road 1f back 1",
        ])
        assert "iron island outside" not in names
        assert "victory road 1f" not in names
        core = [n for n in names if n in {"iron island", "route 223", "victory road"}]
        assert core == ["iron island", "route 223", "victory road"]

    def test_pastebin_walkthrough_matches_platinum_parents(self):
        areas = pwe.parse_wild_text(pwe.load_wild_text())
        names = [loc["name"] for loc in pwe.build_locations_ordered(areas)]
        for floor in (
            "oreburgh mine 1f", "oreburgh mine b1f",
            "oreburgh gate 1f", "oreburgh gate b1f",
            "iron island outside", "iron island inside b2f b3f",
            "victory road 1f", "great marsh area 1/2",
            "wayward cave both", "old chateau all rooms",
        ):
            assert floor not in names
        assert "oreburgh mine" in names
        assert "oreburgh gate" in names
        assert "iron island" in names
        assert "victory road" in names
        assert "great marsh" in names
        assert "wayward cave" in names
        assert "old chateau" in names
        assert names.count("oreburgh mine") == 1
        assert names.count("oreburgh gate") == 1
        # Consecutive floors collapse; later visits of the same mountain stay.
        assert names.count("mt coronet") >= 2
        parents = {rp_common.derives_from(a["name"]) or a["name"] for a in areas}
        missing = sorted(parents - set(names))
        assert missing == []


class TestExcelDates:
    def test_datetime_is_day_month_range(self):
        assert rp_common.level_range_from_cell(datetime(2025, 5, 4)) == (4, 5)

    def test_date_is_day_month_range(self):
        assert rp_common.level_range_from_cell(date(2025, 4, 4)) == (4, 4)

    def test_text_range(self):
        assert rp_common.level_range_from_cell("14-16") == (14, 16)
        assert rp_common.level_range_from_cell("20-40") == (20, 40)
        assert rp_common.level_range_from_cell("21-21") == (21, 21)

    def test_single_level(self):
        assert rp_common.level_range_from_cell(5) == (5, 5)
        assert rp_common.level_range_from_cell(5.0) == (5, 5)
        assert rp_common.level_range_from_cell("59") == (59, 59)

    def test_dash_placeholder(self):
        assert rp_common.level_range_from_cell("-") is None
        assert rp_common.level_range_from_cell(None) is None


class TestTimeRates:
    def test_identical_collapses_to_default(self):
        assert rp_common.collapse_time_rates(30, 30, 30) == {"default": 30}

    def test_night_only_differs(self):
        assert rp_common.collapse_time_rates(10, 20, 0) == {"time-morning": 10, "time-day": 20}

    def test_morning_equals_day_night_differs(self):
        assert rp_common.collapse_time_rates(30, 30, 10) == {"time-day": 30, "time-night": 10}

    def test_all_three_differ(self):
        assert rp_common.collapse_time_rates(10, 20, 30) == {
            "time-morning": 10, "time-day": 20, "time-night": 30,
        }

    def test_zero_omitted(self):
        assert rp_common.collapse_time_rates(0, 0, 10) == {"time-night": 10}


class TestAbilityAndMoveCleanup:
    def test_strips_changed_marker(self):
        assert rp_common.clean_label("Chlorophyll (!)") == "Chlorophyll"
        assert rp_common.clean_label("Iron Fist (!)") == "Iron Fist"

    def test_strips_invisible_spaces(self):
        assert rp_common.clean_label("Overgrow\u200e") == "Overgrow"

    def test_no_item(self):
        assert rp_common.clean_item("No Item") is None
        assert rp_common.clean_item("-") is None
        assert rp_common.clean_item("Oran Berry") == "Oran Berry"


class TestStarterFilter:
    def test_letters(self):
        assert rp_common.starter_from_letter("T") == "Turtwig"
        assert rp_common.starter_from_letter("C") == "Chimchar"
        assert rp_common.starter_from_letter("P") == "Piplup"

    def test_if_you_chose(self):
        assert rp_common.starter_from_note("(IF YOU CHOSE PIPLUP)") == "Piplup"
        assert rp_common.starter_from_note("(IF YOU CHOSE TURTWIG)") == "Turtwig"
        assert rp_common.starter_from_note("(IF YOU CHOSE CHIMCHAR)") == "Chimchar"


class TestTrainerNameParse:
    def test_id_and_name(self):
        name, tid = rp_common.parse_trainer_header("RIVAL BARRY [850]")
        assert name == "Rival Barry"
        assert tid == "850"

    def test_gym_leader(self):
        name, tid = rp_common.parse_trainer_header("GYM LEADER ROARK [246]")
        assert name == "Gym Leader Roark"
        assert tid == "246"


class TestWildPastebin:
    SAMPLE = """
Twinleaf Town
Levels: 20 - 40 (Surfing)
==================================================================================================================================
Surf        Psyduck (90%), Golduck (10%)
Old Rod     Magikarp (65%), Poliwag (35%)
Good Rod    Magikarp (65%), Poliwag (35%)
Super Rod   Gyarados (65%), Poliwhirl (35%)

Route 201
Levels: 4 - 5 (Walking)
==================================================================================================================================
Morning     Starly (30%), Bidoof (30%), Pidgey (10%), Kricketot (10%), Nidoran♂ (10%), Nidoran♀ (10%)
Day         Starly (30%), Bidoof (30%), Pidgey (20%), Nidoran♂ (10%), Nidoran♀ (10%)
Night       Starly (30%), Bidoof (30%), Hoothoot (10%), Kricketot (10%), Nidoran♂ (10%), Nidoran♀ (10%)
Poké Radar  Doduo (22%)
"""

    def test_parses_areas_in_order(self):
        areas = pwe.parse_wild_text(self.SAMPLE)
        assert [a["name"] for a in areas] == ["twinleaf town", "route 201"]

    def test_surf_default_rate(self):
        areas = pwe.parse_wild_text(self.SAMPLE)
        psyduck = next(s for s in areas[0]["species"] if s["slug"] == "psyduck")
        assert psyduck["methods"]["surf"] == {"default": 90}
        assert psyduck["min"] == 20
        assert psyduck["max"] == 40

    def test_time_split_on_route_201(self):
        areas = pwe.parse_wild_text(self.SAMPLE)
        pidgey = next(s for s in areas[1]["species"] if s["slug"] == "pidgey")
        assert pidgey["methods"]["walk"] == {"time-morning": 10, "time-day": 20}
        hoothoot = next(s for s in areas[1]["species"] if s["slug"] == "hoothoot")
        assert hoothoot["methods"]["walk"] == {"time-night": 10}

    def test_radar_is_special(self):
        areas = pwe.parse_wild_text(self.SAMPLE)
        doduo = next(s for s in areas[1]["species"] if s["slug"] == "doduo")
        assert doduo["methods"]["radar"] == {"default": 22}

    def test_nidoran_gender_slugs(self):
        areas = pwe.parse_wild_text(self.SAMPLE)
        slugs = {s["slug"] for s in areas[1]["species"]}
        assert "nidoran-m" in slugs
        assert "nidoran-f" in slugs


class TestOverlayDeltas:
    def test_com_differs_from_cla(self):
        cla = {"types": ["fire", "flying"], "abilities": ["blaze", "solar-power"],
               "base_hp": 78, "base_attack": 84, "base_defense": 78,
               "base_special_attack": 109, "base_special_defense": 85, "base_speed": 100}
        com = {**cla, "types": ["fire", "dragon"], "abilities": ["blaze", "levitate"]}
        delta = pov.overlay_delta(6, "charizard", cla, com)
        assert delta["types"] == ["fire", "dragon"]
        assert delta["abilities"] == ["blaze", "levitate"]
        assert "base_hp" not in delta

    def test_identical_is_none(self):
        stats = {"types": ["grass", "poison"], "abilities": ["chlorophyll", "overgrow"],
                 "base_hp": 80, "base_attack": 82, "base_defense": 83,
                 "base_special_attack": 100, "base_special_defense": 100, "base_speed": 80}
        assert pov.overlay_delta(3, "venusaur", stats, stats) is None

    def test_strips_invisible_digits(self):
        row = [None, "COM", "60", "45", None, "45\u180e", "110\u200e", "100", None, "90"]
        stats = pov._stats(row)
        assert stats["base_defense"] == 45
        assert stats["base_special_attack"] == 110
        assert stats["base_speed"] == 90


class TestSpecialEvents:
    SAMPLE = """
=========================================================
Gift Pokémon
=========================================================

#133 Eevee
---
Location: Twinleaf Town
Level: 5

- Speak to your mother.

#387 Turtwig, #390 Chimchar, #393 Piplup
---
Location: Sandgem Town
Level: 5

- Briefcase leftovers.

#1 Bulbasaur, #4 Charmander, #7 Squirtle
---
Location: Jubilife City Pokémon Center
Level: 5

- Interviewer.

=========================================================
Legendary Encounters
=========================================================

#151 Mew
---
Location: Route 201
Level: 40

- Talk to Mew.

#150 Mewtwo
---
Location: Oreburgh Gate
Level: 70

- After the credits, a portal will appear in the bottom floor of Oreburgh Gate.
"""

    def test_parses_gifts_and_statics(self):
        rows = pse.parse_special_text(self.SAMPLE)
        by_slug = {r["slug"]: r for r in rows}
        assert by_slug["eevee"]["method"] == "gift"
        assert by_slug["eevee"]["location"] == "twinleaf town"
        assert by_slug["eevee"]["level"] == 5
        assert by_slug["turtwig"]["method"] == "gift"
        assert by_slug["bulbasaur"]["location"] == "jubilife city"
        assert by_slug["mew"]["method"] == "static"
        assert by_slug["mew"]["location"] == "route 201"

    def test_oreburgh_gate_legendary_sits_on_the_basement(self):
        rows = pse.parse_special_text(self.SAMPLE)
        mewtwo = next(r for r in rows if r["slug"] == "mewtwo")
        assert mewtwo["location"] == "oreburgh gate b1f"


class TestTrainerCard:
    def test_pokemon_block_columns(self):
        assert list(ptr.pokemon_block_starts(27)) == [5, 13, 21]

    def test_identity_strips_class_prefix(self):
        assert ptr.trainer_identity("Gym Leader Volkner") == "volkner"
        assert ptr.trainer_identity("Sinnoh Pokemon League Elite Four Flint") == "flint"
        assert ptr.trainer_identity("Elite Four Flint") == "flint"
        assert ptr.trainer_identity("Rival Barry") == "barry"

    def test_label_rematches_fight_area_and_league(self):
        trainers = [
            {"trainer_name": "Gym Leader Volkner", "location": "Sunyshore City Gym Third Room", "is_post_game": False},
            {"trainer_name": "Elite Four Aaron", "location": "Hearthome City Gate West", "is_post_game": False},
            {"trainer_name": "Sinnoh Pokemon League Elite Four Aaron", "location": "Pokemon League First Room", "is_post_game": False},
            {"trainer_name": "Sinnoh Pokemon League Elite Four Flint", "location": "Pokemon League Third Room", "is_post_game": False},
            {"trainer_name": "Sinnoh Pokemon League Elite Four Flint", "location": "Pokemon League Third Room", "is_post_game": False},
            {"trainer_name": "Sinnoh Pokemon League Champion Cynthia", "location": "Pokemon League Champion Room", "is_post_game": False},
            {"trainer_name": "Rival Barry", "location": "Route 201", "is_post_game": False},
            {"trainer_name": "Commander Mars", "location": "Lake Verity", "is_post_game": False},
            {"trainer_name": "Gym Leader Volkner", "location": "Fight Area", "is_post_game": True},
            {"trainer_name": "Elite Four Flint", "location": "Fight Area", "is_post_game": True},
            {"trainer_name": "Rival Barry", "location": "Fight Area", "is_post_game": True},
            {"trainer_name": "Sinnoh Pokemon League Elite Four Aaron", "location": "Pokemon League First Room", "is_post_game": True},
            {"trainer_name": "Sinnoh Pokemon League Champion Cynthia", "location": "Pokemon League Champion Room", "is_post_game": True},
            {"trainer_name": "Sinnoh Pokemon League Elite Four Flint", "location": "Pokemon League Third Room", "is_post_game": True},
            {"trainer_name": "Commander Mars", "location": "Inside Stark Mountain First Room", "is_post_game": True},
            {"trainer_name": "Hoenn Pokemon League Champion Steven", "location": "Oreburgh City", "is_post_game": True},
        ]
        ptr.label_rematches(trainers)
        flagged = [t["trainer_name"] for t in trainers if t["is_rematch"]]
        assert flagged == [
            "Gym Leader Volkner (Rematch)",
            "Elite Four Flint (Rematch)",
            "Rival Barry (Rematch)",
            "Sinnoh Pokemon League Elite Four Aaron (Rematch)",
            "Sinnoh Pokemon League Champion Cynthia (Rematch)",
            "Sinnoh Pokemon League Elite Four Flint (Rematch)",
        ]
        assert not trainers[1]["is_rematch"]  # Hearthome cameo is not a rematch
        assert not trainers[3]["is_rematch"]  # random E4 team is not a rematch
        assert not trainers[14]["is_rematch"]  # Stark Mars is a new story fight
        assert not trainers[15]["is_rematch"]  # Steven is a first-time fight

    def test_iv_parse(self):
        assert ptr.parse_iv("30 IV") == 30
        assert ptr.parse_iv("12 IV") == 12

    def test_nature_parse(self):
        assert ptr.parse_nature("Serious (Neutral)") == "Serious"
        assert ptr.parse_nature("Timid (+Spe, -Atk)") == "Timid"
        assert ptr.parse_nature("?") is None
