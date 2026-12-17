"""Tests for the Pokémon Run & Bun dataset parser and its committed output.

The parser lives under src/data/rom_hacks/pokemon_run_and_bun/parsers. These
tests lock the doc quirks (one-letter form suffixes, Excel dates for level
ranges, rival teams listed by the rival's starter) and the facts the guide and
tracker rely on (badge order, official level caps, walkthrough location order).
"""
from __future__ import annotations

import datetime
import json
import sys
from pathlib import Path

import pytest

_HACK_DIR = Path(__file__).resolve().parents[2] / "data" / "rom_hacks" / "pokemon_run_and_bun"
_PARSER_DIR = _HACK_DIR / "parsers"
if str(_PARSER_DIR) not in sys.path:
    sys.path.insert(0, str(_PARSER_DIR))

import parse_sources as rnb  # noqa: E402
import rnb_common  # noqa: E402


def _load(rel: str) -> dict:
    return json.loads((_HACK_DIR / rel).read_text(encoding="utf-8"))


class TestSpeciesSlug:
    @pytest.mark.parametrize("raw,slug", [
        ("Zigzagoon-G", "zigzagoon-galar"),
        ("Geodude-A", "geodude-alola"),
        ("Zorua-H", "zorua-hisui"),
        ("Farfetch’d-Galar", "farfetchd-galar"),
        ("Farfetch'd-G", "farfetchd-galar"),
        ("Raticate-Alola", "raticate-alola"),
        ("Gyarados-Mega", "gyarados-mega"),
        ("Basculin-BS", "basculin-blue-striped"),
        ("Zygarde-10%", "zygarde-10"),
        ("Hakomo-o", "hakamo-o"),
        ("Cyndaquill", "cyndaquil"),
        ("Mr. Mime", "mr-mime"),
    ])
    def test_forms_and_typos(self, raw, slug):
        assert rnb_common.species_slug(raw) == slug

    def test_seasonal_suffix_is_not_alola(self):
        # Deerling-A is the Autumn form, not an Alolan one.
        assert rnb_common.species_slug("Deerling-A") == "deerling"
        assert rnb_common.species_slug("Sawsbuck-W") == "sawsbuck"
        assert rnb_common.species_slug("Shellos-East") == "shellos"

    def test_cosmetic_forms_fold_into_the_species(self):
        assert rnb_common.species_slug("Vivillon-High Plains") == "vivillon"
        assert rnb_common.species_slug("Flabébé-Blue") == "flabebe"
        assert rnb_common.species_slug("Florges-White") == "florges"
        assert rnb_common.species_slug("Floette-Eternal") == "floette-eternal"


class TestDisplayName:
    def test_short_form_suffixes_get_the_full_form_name(self):
        # Sprites and the damage calc resolve by display name; only meowstic-female has a sprite.
        assert rnb.display_name("Meowstic-F", "meowstic-female") == "Meowstic-Female"
        assert rnb.display_name("Enamorus-T", "enamorus-therian") == "Enamorus-Therian"
        assert rnb.display_name("Farfetch’d", "farfetchd") == "Farfetch'd"


class TestLevels:
    def test_excel_date_is_a_level_range(self):
        # "2-3" typed into a d-m formatted cell became 2 March.
        assert rnb.parse_levels(datetime.datetime(2021, 3, 2)) == (2, 3)

    def test_plain_and_ranged(self):
        assert rnb.parse_levels("20") == (20, 20)
        assert rnb.parse_levels(50.0) == (50, 50)
        assert rnb.parse_levels("5-20") == (5, 20)
        assert rnb.parse_levels(None) is None

    def test_rates(self):
        assert rnb.parse_rate("20%") == 20
        assert rnb.parse_rate(0.05) == 5


class TestDefaultMoveset:
    def test_last_four_learned_at_or_below_level(self):
        learnsets = {"bulbasaur": [(1, "Tackle"), (1, "Growl"), (5, "Vine Whip"), (10, "Poison Powder"),
                                   (14, "Stun Spore"), (14, "Sleep Powder")]}
        assert rnb.default_moveset(learnsets, "bulbasaur", 12) == ["Tackle", "Growl", "Vine Whip", "Poison Powder"]
        assert rnb.default_moveset(learnsets, "bulbasaur", 14) == [
            "Vine Whip", "Poison Powder", "Stun Spore", "Sleep Powder"]

    def test_joined_form_headers_are_split(self):
        # The learnset file writes forms as GolemAlolan; trainers look up golem-alola.
        assert rnb.learnset_header_slug("GolemAlolan") == "golem-alola"
        assert rnb.learnset_header_slug("ZigzagoonGalarian") == "zigzagoon-galar"
        assert rnb.learnset_header_slug("UrshifuRapidStrikeStyle") == "urshifu-rapid-strike"
        assert rnb.learnset_header_slug("Kommo-o") == "kommo-o"

    def test_regional_forms_use_their_own_learnset(self):
        exeggutor = next(p for t in _load("trainers/trainers.json")["trainers"]
                         if t["trainer_name"] == "Ruin Maniac Foster"
                         for p in t["pokemon"] if p["lookup_name"] == "exeggutor-alola")
        assert "Dragon Hammer" in exeggutor["moves"]

    def test_form_falls_back_to_base_species(self):
        assert rnb.default_moveset({"zigzagoon": [(1, "Tackle")]}, "zigzagoon-galar", 5) == ["Tackle"]


class TestCommittedData:
    def test_badge_order_and_official_caps(self):
        gyms = _load("trainers/gyms.json")["gyms"]
        assert [(g["trainer_name"], g["level_cap"]) for g in gyms] == [
            ("Brawly", 21), ("Roxanne", 25), ("Wattson", 35), ("Norman", 42),
            ("Flannery", 57), ("Winona", 69), ("Tate & Liza", 85), ("Juan", 91),
        ]

    def test_gym_leaders_exist_and_fight_at_their_gym(self):
        trainers = {t["id"]: t for t in _load("trainers/trainers.json")["trainers"]}
        for g in _load("trainers/gyms.json")["gyms"]:
            leader = trainers[g["leader_trainer_id"]]
            assert leader["location_key"].endswith("gym"), g
            assert leader["is_boss"]

    def test_tate_and_liza_are_one_double_battle(self):
        t = next(t for t in _load("trainers/trainers.json")["trainers"] if t["trainer_name"] == "Leader Tate & Liza")
        assert t["is_double_battle"] and len(t["pokemon"]) >= 4

    def test_rivals_cover_every_starter(self):
        trainers = _load("trainers/trainers.json")["trainers"]
        for label in ("Route 103", "Cycling Road", "Bridge", "Lilycove"):
            fights = [t for t in trainers if t["trainer_name"] == "Rival May/Brendan" and t["fight_label"] == label]
            assert sorted(t["starter_filter"] for t in fights) == ["mudkip", "torchic", "treecko"], label

    def test_rival_holds_the_starter_strong_against_the_player(self):
        fights = [t for t in _load("trainers/trainers.json")["trainers"] if t["fight_label"] == "Route 103"]
        aces = {t["starter_filter"]: t["pokemon"][0]["lookup_name"] for t in fights}
        assert aces == {"treecko": "torchic", "torchic": "mudkip", "mudkip": "treecko"}

    def test_every_level_cap_fight_is_a_boss(self):
        trainers = _load("trainers/trainers.json")["trainers"]
        bosses = {t["trainer_name"] for t in trainers if t["is_boss"]}
        # The gyms, the rival's three level-cap fights and the Champion (the
        # last cap on the docs' list, though not tagged "[Boss]").
        assert {"Leader Brawly", "Leader Juan", "Rival May/Brendan", "Champion Wallace"} <= bosses
        assert sum(t["is_boss"] for t in trainers) == 31

    def test_elite_four_doubles_teams_are_named_apart(self):
        names = [t["trainer_name"] for t in _load("trainers/trainers.json")["trainers"] if t["trainer_name"].startswith("Elite Four")]
        for member in ("Sidney", "Phoebe", "Glacia", "Drake"):
            assert names.count(f"Elite Four {member}") == 1
            assert names.count(f"Elite Four {member} (Doubles)") == 1

    def test_tag_partners_are_not_opponents(self):
        names = {t["trainer_name"] for t in _load("trainers/trainers.json")["trainers"]}
        assert "Pokémon Trainer Steven" not in names

    def test_battle_order_is_sequential_and_ends_with_the_champion(self):
        trainers = _load("trainers/trainers.json")["trainers"]
        assert [t["battle_order"] for t in trainers] == list(range(1, len(trainers) + 1))
        assert trainers[-1]["trainer_name"] == "Champion Wallace"

    def test_trainer_ivs_default_to_31_with_calc_overrides(self):
        trainers = _load("trainers/trainers.json")["trainers"]
        calvin = next(t for t in trainers if t["trainer_name"] == "Youngster Calvin")
        assert all(v == 31 for p in calvin["pokemon"] for v in p["ivs"].values())
        assert any(v != 31 for t in trainers for p in t["pokemon"] for v in p["ivs"].values())

    def test_every_trainer_and_route_maps_to_a_listed_location(self):
        listed = {l["name"] for l in _load("locations/locations_ordered.json")["locations"]}
        for t in _load("trainers/trainers.json")["trainers"]:
            assert t["location_key"] in listed, t["id"]
        for r in _load("locations/location_encounters.json")["routes"]:
            assert (r["derives_from"] or r["name"]) in listed, r["name"]

    def test_only_super_rod_fishing(self):
        methods = {m["method"] for r in _load("locations/location_encounters.json")["routes"]
                   for e in r["data"] for m in e[5]}
        assert "old-rod" not in methods and "good-rod" not in methods
        assert {"walk", "surf", "super-rod", "rock-smash", "dive"} <= methods

    def test_walkthrough_order_starts_in_littleroot_and_ends_at_the_league(self):
        names = [l["name"] for l in _load("locations/locations_ordered.json")["locations"]]
        assert names[0] == "littleroot town" and names[-1] == "pokemon league"
        # Brawly is fought before Roxanne in Run & Bun.
        assert names.index("dewford gym") < names.index("rustboro gym")
        assert len(names) == len(set(names))

    def test_meta_ids_do_not_collide_with_other_hacks(self):
        meta = _load("meta.json")
        rom_hacks = _HACK_DIR.parent
        for other in rom_hacks.glob("pokemon_*/meta.json"):
            if other.parent == _HACK_DIR:
                continue
            m = json.loads(other.read_text(encoding="utf-8"))
            assert m.get("version_id") != meta["version_id"], other
            assert m.get("generation_id") != meta["generation_id"], other
