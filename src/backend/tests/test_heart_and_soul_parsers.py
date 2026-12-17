"""Tests for the Heart & Soul data parsers.

The parsers live under src/data/rom_hacks/pokemon_heart_and_soul/parsers and
are plain scripts, so they are put on sys.path here. These tests cover the
pure functions: encounter-rate maths, trainer-file parsing, and the naming
rules that keep species and locations consistent across the outputs.
"""
import json
import sys
from pathlib import Path

import pytest

_HACK_DIR = Path(__file__).resolve().parents[2] / "data" / "rom_hacks" / "pokemon_heart_and_soul"
# Other rom hacks' parsers reuse these module names (parse_trainers,
# parse_wild_encounters, ...). Put this hack's folders first and drop any copy
# another test file already imported, so the names below load from here.
for _p in (_HACK_DIR / "parsers", _HACK_DIR / "locations"):
    sys.path[:] = [str(_p)] + [p for p in sys.path if p != str(_p)]
    for _f in _p.glob("*.py"):
        sys.modules.pop(_f.stem, None)

import hns_common  # noqa: E402
import parse_trainers  # noqa: E402
import parse_wild_encounters as pwe  # noqa: E402
from LOCATIONS_ORDERED import LOCATIONS_ORDERED, first_index, nth_index  # noqa: E402


# Species naming
class TestSpeciesNames:
    @pytest.mark.parametrize("constant,expected", [
        ("SPECIES_PIDGEY", "pidgey"),
        ("SPECIES_RATTATA_ALOLA", "rattata-alola"),
        ("SPECIES_NIDORAN_F", "nidoran-f"),
        ("SPECIES_MR_MIME", "mr-mime"),
        ("SPECIES_FARFETCHD", "farfetchd"),
        ("SPECIES_UNOWN_B", "unown"),
        ("SPECIES_UNOWN_EXCLAMATION", "unown"),
        ("SPECIES_CASTFORM_SNOWY", "castform-snowy"),
    ])
    def test_constants(self, constant, expected):
        assert hns_common.species_constant_to_slug(constant) == expected

    def test_none_is_empty_slot(self):
        assert hns_common.species_constant_to_slug("SPECIES_NONE") is None

    @pytest.mark.parametrize("name,expected", [
        ("Raichu Alola", "raichu-alola"),
        ("Raichu-Alola", "raichu-alola"),
        ("Alolan Raichu", "raichu-alola"),
        ("Typhlosion Hisui", "typhlosion-hisui"),
        ("Blastoise (M)", "blastoise"),
        ("Mr. Mime", "mr-mime"),
        ("Mr Mime", "mr-mime"),
        ("Sirfetch'd", "sirfetchd"),
        ("Tauros-Paldea-Combat", "tauros-paldea-combat-breed"),
        ("Pikachu-Starter", "pikachu-starter"),
        ("Porygon Z", "porygon-z"),
        ("Nidoran F", "nidoran-f"),
        ("Paldean Wooper", "wooper-paldea"),
    ])
    def test_display_names(self, name, expected):
        assert hns_common.species_name_to_slug(name) == expected


# Location naming
class TestLocationNames:
    def test_single_map_takes_section_name(self):
        assert hns_common.route_name_for_map("MAP_ROUTE29_HNS", "MAPSEC_ROUTE_29", 1) == ("route 29", "")
        assert hns_common.route_name_for_map("MAP_DRAGONS_DEN_CAVERN_HNS", "MAPSEC_DRAGONS_DEN", 1) == ("dragons den", "")

    def test_floors_derive_from_section(self):
        assert hns_common.route_name_for_map("MAP_UNION_CAVE_B1F_HNS", "MAPSEC_UNION_CAVE", 3) == ("union cave b1f", "union cave")
        assert hns_common.route_name_for_map("MAP_DARK_CAVE_SOUTH_SIDE_HNS", "MAPSEC_DARK_CAVE", 2) == ("dark cave south side", "dark cave")

    def test_overrides(self):
        assert hns_common.route_name_for_map("MAP_SAFARI_ZONE_TOP_MID_HNS", "MAPSEC_SAFARI_ZONE_GATE", 7) == ("safari zone top mid", "safari zone")
        assert hns_common.route_name_for_map("MAP_CLIFF_EDGE_CAVE_HNS", "MAPSEC_CLIFF_CAVE", 2) == ("cliff cave", "")

    def test_title_case(self):
        assert hns_common.title_case("route 29") == "Route 29"
        assert hns_common.title_case("union cave b1f") == "Union Cave B1F"
        assert hns_common.title_case("ruins of alph") == "Ruins of Alph"

    def test_every_route_parent_is_in_walkthrough_order(self):
        names = {loc["name"] for loc in LOCATIONS_ORDERED}
        with open(_HACK_DIR / "locations" / "location_encounters.json", encoding="utf-8") as f:
            routes = json.load(f)["routes"]
        missing = sorted({r["derives_from"] or r["name"] for r in routes} - names)
        assert missing == []

    def test_revisits_are_addressable(self):
        assert first_index("route 46") < first_index("route 30")
        assert nth_index("route 46", 2) > first_index("route 45")
        assert nth_index("indigo plateau", 2) > first_index("vermilion city")


# Encounter rates
FIELDS = [
    {"type": "land_mons", "encounter_rates": [20, 20, 10, 10, 10, 10, 5, 5, 4, 4, 1, 1]},
    {"type": "water_mons", "encounter_rates": [60, 30, 5, 4, 1]},
    {"type": "rock_smash_mons", "encounter_rates": [60, 30, 5, 4, 1]},
    {"type": "fishing_mons", "encounter_rates": [70, 30, 60, 20, 20, 40, 40, 15, 4, 1],
     "groups": {"old_rod": [0, 1], "good_rod": [2, 3, 4], "super_rod": [5, 6, 7, 8, 9]}},
]


def _mons(*species_levels):
    return {"encounter_rate": 20, "mons": [{"min_level": lo, "max_level": hi, "species": s} for s, lo, hi in species_levels]}


ROUTE29_DAY_LAND = _mons(
    ("SPECIES_PIDGEY", 2, 3), ("SPECIES_PIDGEY", 2, 3), ("SPECIES_PIDGEY", 2, 3),
    ("SPECIES_SENTRET", 2, 3), ("SPECIES_SENTRET", 2, 3), ("SPECIES_HOPPIP", 2, 3),
    ("SPECIES_HOPPIP", 2, 3), ("SPECIES_SENTRET", 2, 3), ("SPECIES_RATTATA", 2, 2),
    ("SPECIES_HOOTHOOT", 2, 2), ("SPECIES_RATTATA", 2, 2), ("SPECIES_HOPPIP", 2, 2),
)


class TestEncounterRates:
    def test_land_slots_sum_to_documented_percentages(self):
        slots = pwe.slot_rates(FIELDS)
        rates = pwe.table_rates(ROUTE29_DAY_LAND, slots["land_mons"], "land_mons")
        assert rates[("walk", "pidgey")]["rate"] == 50
        assert rates[("walk", "sentret")]["rate"] == 25
        assert rates[("walk", "hoppip")]["rate"] == 16
        assert rates[("walk", "rattata")]["rate"] == 5
        assert rates[("walk", "hoothoot")]["rate"] == 4
        assert rates[("walk", "pidgey")]["min"] == 2 and rates[("walk", "pidgey")]["max"] == 3

    def test_fishing_slots_split_by_rod(self):
        slots = pwe.slot_rates(FIELDS)
        table = _mons(
            ("SPECIES_MAGIKARP", 10, 10), ("SPECIES_POLIWAG", 10, 10),
            ("SPECIES_POLIWAG", 20, 40), ("SPECIES_POLIWAG", 20, 40), ("SPECIES_MAGIKARP", 20, 20),
            ("SPECIES_MAGIKARP", 20, 40), ("SPECIES_POLIWHIRL", 40, 40), ("SPECIES_POLIWAG", 20, 40),
            ("SPECIES_MAGIKARP", 20, 40), ("SPECIES_POLIWAG", 20, 40),
        )
        rates = pwe.table_rates(table, slots["fishing_mons"], "fishing_mons")
        assert rates[("old-rod", "magikarp")]["rate"] == 70
        assert rates[("old-rod", "poliwag")]["rate"] == 30
        assert rates[("good-rod", "poliwag")]["rate"] == 80
        assert rates[("super-rod", "magikarp")]["rate"] == 44
        assert rates[("super-rod", "poliwhirl")]["rate"] == 40
        assert rates[("super-rod", "poliwag")]["rate"] == 16

    def test_rock_smash_table_also_feeds_headbutt(self):
        slots = pwe.slot_rates(FIELDS)
        table = _mons(("SPECIES_PINECO", 10, 10), ("SPECIES_EXEGGCUTE", 10, 10), ("SPECIES_LEDYBA", 10, 10),
                      ("SPECIES_LEDYBA", 10, 10), ("SPECIES_SPINARAK", 10, 10))
        rates = pwe.table_rates(table, slots["rock_smash_mons"], "rock_smash_mons")
        assert rates[("rock-smash", "pineco")]["rate"] == 60
        assert rates[("headbutt", "pineco")]["rate"] == 60
        assert rates[("headbutt", "ledyba")]["rate"] == 9

    def test_slots_beyond_the_table_are_unreachable(self):
        slots = pwe.slot_rates(FIELDS)
        table = _mons(*([("SPECIES_TENTACOOL", 5, 10)] * 5 + [("SPECIES_QUAGSIRE", 5, 10)] * 3))
        rates = pwe.table_rates(table, slots["water_mons"], "water_mons")
        assert ("surf", "quagsire") not in rates
        assert rates[("surf", "tentacool")]["rate"] == 100

    def test_empty_slots_are_skipped(self):
        slots = pwe.slot_rates(FIELDS)
        table = _mons(("SPECIES_GEODUDE", 5, 5), ("SPECIES_NONE", 0, 0))
        rates = pwe.table_rates(table, slots["rock_smash_mons"], "rock_smash_mons")
        assert set(rates) == {("rock-smash", "geodude"), ("headbutt", "geodude")}


class TestTimeOfDay:
    def test_label_classification(self):
        assert pwe.time_of_entry("gRoute29_hns_Day") == "time-day"
        assert pwe.time_of_entry("gRoute29_hns_Night") == "time-night"
        assert pwe.time_of_entry("gSinjohRuins_hns") == "time-day"
        assert pwe.time_of_entry("gMtSilver_SnowNight_hns_Day") == "time-night"
        assert pwe.time_of_entry("gMtSilver_SnowUnused_hns_Day") is None

    def test_night_falls_back_to_day_per_method(self):
        slots = pwe.slot_rates(FIELDS)
        entries = [
            {"map": "MAP_X", "base_label": "gX_hns_Day", "land_mons": ROUTE29_DAY_LAND,
             "rock_smash_mons": _mons(*([("SPECIES_PINECO", 10, 10)] * 5))},
            {"map": "MAP_X", "base_label": "gX_hns_Night",
             "land_mons": _mons(*([("SPECIES_HOOTHOOT", 2, 3)] * 12))},
        ]
        tables = pwe.build_map_tables(entries, slots)
        species = tables["MAP_X"]
        # Land differs by time -> both times kept.
        assert pwe.collapse_rates(species["hoothoot"]["methods"]["walk"]) == {"time-day": 4, "time-night": 100}
        assert pwe.collapse_rates(species["pidgey"]["methods"]["walk"]) == {"time-day": 50}
        # No night rock-smash table -> the day one applies at night -> a flat rate.
        assert pwe.collapse_rates(species["pineco"]["methods"]["rock-smash"]) == {"default": 100}

    def test_route_data_shape(self):
        rows = pwe.to_route_data({"pidgey": {"min": 2, "max": 3, "methods": {"walk": {"time-day": 50, "time-night": 50}}}})
        assert rows == [[
            {"name": "pidgey"}, {"min_level": 2}, {"max_level": 3},
            {"game_name": "heart-and-soul"}, {"region_name": "johto"},
            [{"method": "walk", "rates": {"default": 50}, "special": False, "special_condition": None}],
        ]]


# Trainer file
PARTY = """/* ==================== HnS Trainers ==================== */

=== TRAINER_FALKNER_1_HNS ===
Name: FALKNER
Class: Leader Hns
Pic: Leader Falkner Hns
Gender: Male
Music: Hg Boy 1
Double Battle: No
AI: Basic Trainer
Mugshot: Light Blue
Items: Potion / Potion

Pidgey
Level: 8
IVs: 12 HP / 12 Atk / 12 Def / 12 SpA / 12 SpD / 12 Spe
- Tackle
- Sand Attack

Noctowl @ Sitrus Berry
Ability: Insomnia
Level: 11
EVs: 252 Spe
Timid Nature
- Peck

=== TRAINER_RIVAL_CHIKORITA_2_HNS ===
Name: ???
Class: Rival Hns
Pic: Silver Hns
Gender: Male
Music: Silver
Double Battle: No
AI: Basic Trainer

Chikorita
Level: 5

=== TRAINER_AMY_AND_MAY_HNS ===
Name: AMY&MAY
Class: Twins Hns
Pic: Twins Hns
Gender: Male
Music: Hg Girl 1
Double Battle: Yes
AI: Check Bad Move

Ledyba
Level: 12


Spinarak
Level: 12
"""


class TestTrainerFile:
    def test_parses_teams_and_fields(self):
        trainers = parse_trainers.parse_party_file(PARTY)
        assert [t["id"] for t in trainers] == ["TRAINER_FALKNER_1_HNS", "TRAINER_RIVAL_CHIKORITA_2_HNS", "TRAINER_AMY_AND_MAY_HNS"]
        falkner = trainers[0]
        assert falkner["items"] == ["Potion", "Potion"]
        assert falkner["double"] is False
        pidgey, noctowl = falkner["pokemon"]
        assert pidgey["level"] == 8 and pidgey["moves"] == ["Tackle", "Sand Attack"]
        assert pidgey["ivs"] == {"hp": 12, "at": 12, "df": 12, "sa": 12, "sd": 12, "sp": 12}
        assert noctowl["item"] == "Sitrus Berry" and noctowl["ability"] == "Insomnia"
        assert noctowl["nature"] == "Timid"
        assert noctowl["evs"]["sp"] == 252 and noctowl["evs"]["hp"] == 0

    def test_double_blank_lines_do_not_split_teams(self):
        twins = parse_trainers.parse_party_file(PARTY)[2]
        assert twins["double"] is True
        assert [p["name"] for p in twins["pokemon"]] == ["Ledyba", "Spinarak"]

    def test_names(self):
        trainers = parse_trainers.parse_party_file(PARTY)
        assert parse_trainers.build_trainer_name(trainers[0]) == ("Leader Falkner", None, None)
        assert parse_trainers.build_trainer_name(trainers[1]) == ("Rival 2", "Totodile", None)
        assert parse_trainers.build_trainer_name(trainers[2]) == ("Twins Amy & May", None, None)

    @pytest.mark.parametrize("trainer_id,name,cls,person,expected", [
        ("TRAINER_JOEY_HNS", "JOEY", "Youngster Hns", None, "Youngster Joey"),
        ("TRAINER_JOEY_3_HNS", "JOEY", "Youngster Hns", None, "Youngster Joey 3"),
        ("TRAINER_GRUNT_12_HNS", "GRUNT", "Team Rocket Hns", None, "Rocket Grunt 12"),
        ("TRAINER_ARCHER_HNS", "ARCHER", "Rocket Admin Hns", None, "Rocket Executive Archer"),
        ("TRAINER_GIOVANNI_HNS", "GIOVANNI", "Rocket Admin Hns", None, "Giovanni"),
        ("TRAINER_LTSURGE_HNS", "LTSURGE", "Leader Kanto Hns", None, "Leader Lt. Surge"),
        ("TRAINER_FALKNER_POSTOBC_HNS", "FALKNER", "Leader Hns", None, "Leader Falkner (Post-Game)"),
        ("TRAINER_PRYCE_1_3_HNS", "PRYCE", "Leader Hns", None, "Leader Pryce (Variant 3)"),
        ("TRAINER_RED_2_HNS", "RED", "Pkmn Trainer 1 Hns", None, "Pkmn Trainer Red 2"),
        ("TRAINER_EUSINE_HNS", "EUSINE", "Mystery Man Hns", None, "Eusine"),
        ("TRAINER_ANABEL_BF_BRAIN_HNS", "ANABEL", "Salon Maiden Hns", None, "Salon Maiden Anabel"),
    ])
    def test_name_rules(self, trainer_id, name, cls, person, expected):
        t = {"id": trainer_id, "name": name, "class": cls}
        assert parse_trainers.build_trainer_name(t)[0] == expected

    def test_rival_starter_filter_is_the_players_starter(self):
        # The rival picks the starter that beats the player's.
        for rival, player in (("CHIKORITA", "Totodile"), ("CYNDAQUIL", "Chikorita"), ("TOTODILE", "Cyndaquil")):
            t = {"id": f"TRAINER_RIVAL_{rival}_1_HNS", "name": "???", "class": "Rival Hns"}
            assert parse_trainers.build_trainer_name(t)[1] == player

    def test_location_keys(self):
        assert parse_trainers.location_key_for_map("MAP_VIOLET_CITY_GYM_HNS", "MAPSEC_VIOLET_CITY") == "violet gym"
        assert parse_trainers.location_key_for_map("MAP_GOLDENROD_CITY_RADIO_TOWER_3F_HNS", "MAPSEC_GOLDENROD_CITY") == "goldenrod radio tower"
        assert parse_trainers.location_key_for_map("MAP_POKEMON_LEAGUE_WILLS_ROOM_HNS", "MAPSEC_INDIGO_PLATEAU") == "indigo plateau"
        assert parse_trainers.location_key_for_map("MAP_ROUTE30_HNS", "MAPSEC_ROUTE_30") == "route 30"


class TestGeneratedData:
    """Sanity checks on the committed outputs, so a bad regeneration is caught."""

    def test_trainers_have_unique_battle_order_and_known_locations(self):
        with open(_HACK_DIR / "trainers" / "trainers.json", encoding="utf-8") as f:
            trainers = json.load(f)["trainers"]
        orders = [t["battle_order"] for t in trainers]
        assert orders == list(range(1, len(trainers) + 1))
        names = {loc["name"] for loc in LOCATIONS_ORDERED}
        assert {t["location_key"] for t in trainers} <= names

    def test_gym_leaders_exist_in_trainer_output(self):
        with open(_HACK_DIR / "trainers" / "trainers.json", encoding="utf-8") as f:
            ids = {t["id"] for t in json.load(f)["trainers"]}
        with open(_HACK_DIR / "trainers" / "gyms.json", encoding="utf-8") as f:
            gyms = json.load(f)["gyms"]
        assert [g["gym_number"] for g in gyms] == list(range(1, 17))
        assert all(g["leader_trainer_id"] in ids for g in gyms)

    def test_encounter_rates_are_within_bounds(self):
        with open(_HACK_DIR / "locations" / "location_encounters.json", encoding="utf-8") as f:
            routes = json.load(f)["routes"]
        for r in routes:
            for row in r["data"]:
                for m in row[5]:
                    assert all(0 < v <= 100 for v in m["rates"].values()), (r["name"], row[0], m)
