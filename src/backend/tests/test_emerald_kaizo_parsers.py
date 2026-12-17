"""Tests for the Pokemon Emerald Kaizo mastersheet parser.

The parser lives under src/data/rom_hacks/pokemon_emerald_kaizo/parsers.
These tests lock the settled [] encoding (trainer AI vs pokemon IV/nature),
the dump's messy line variants, and the JSON shape Heart & Soul uses.
"""
from __future__ import annotations

import sys
from pathlib import Path

import pytest

_HACK_DIR = Path(__file__).resolve().parents[2] / "data" / "rom_hacks" / "pokemon_emerald_kaizo"
_PARSER_DIR = _HACK_DIR / "parsers"
if str(_PARSER_DIR) not in sys.path:
    sys.path.insert(0, str(_PARSER_DIR))

import parse_mastersheet as ek  # noqa: E402


# [IV|Nature] on a Pokemon line
class TestParseIvNature:
    def test_iv_and_nature(self):
        assert ek.parse_iv_nature("0|Quiet") == (0, "Quiet")
        assert ek.parse_iv_nature("24|Hasty") == (24, "Hasty")
        assert ek.parse_iv_nature("12|Lax") == (12, "Lax")

    def test_reversed_typo(self):
        assert ek.parse_iv_nature("Jolly|0") == (0, "Jolly")

    def test_nature_only_is_not_zero_ivs(self):
        assert ek.parse_iv_nature("Hasty") == (None, "Hasty")
        assert ek.parse_iv_nature("Naughty") == (None, "Naughty")

    def test_iv_only_is_not_a_nature_id(self):
        assert ek.parse_iv_nature("15") == (15, None)
        assert ek.parse_iv_nature("18") == (18, None)
        assert ek.parse_iv_nature("24") == (24, None)

    def test_blank_is_unknown_not_hardy(self):
        assert ek.parse_iv_nature("") == (None, None)
        assert ek.parse_iv_nature(None) == (None, None)


# Pokemon lines
class TestParsePokemonLine:
    def test_handoff_examples(self):
        p = ek.parse_pokemon_line("Torchic(m) Lv.5: Tackle [0|Quiet]")
        assert p["lookup_name"] == "torchic"
        assert p["gender"] == "m"
        assert p["level"] == 5
        assert p["item"] is None
        assert p["moves"] == ["Tackle"]
        assert p["ivs"]["hp"] == 0
        assert p["nature"] == "Quiet"

        p = ek.parse_pokemon_line("Caterpie(m) Lv.5 @Choice Band: Tackle [Hasty]")
        assert p["item"] == "Choice Band"
        assert p["nature"] == "Hasty"
        assert p["ivs"] is None

        p = ek.parse_pokemon_line("Wurmple(m) Lv.5 @Poison Barb: Tackle, Poison Sting, String Shot [15]")
        assert p["ivs"]["at"] == 15
        assert p["nature"] is None
        assert p["moves"] == ["Tackle", "Poison Sting", "String Shot"]

        p = ek.parse_pokemon_line("Togepi(m) Lv.5 @Berry Juice: METRONOME, Softboiled [24|Hasty]")
        assert p["moves"] == ["Metronome", "Soft-Boiled"]
        assert p["ivs"]["hp"] == 24
        assert p["nature"] == "Hasty"

        p = ek.parse_pokemon_line("Weedle(m) Lv.7 @Choice Band: Poison Sting")
        assert p["nature"] is None
        assert p["ivs"] is None

        p = ek.parse_pokemon_line("Geodude(m) Lv.15 @Choice Band: SELFDESTRUCT [0|Modest] +276")
        assert p["moves"] == ["Self-Destruct"]
        assert p["level"] == 15
        assert "exp" not in p or p.get("exp") is None

    def test_drops_exp_suffix(self):
        p = ek.parse_pokemon_line("Geodude(m) Lv.15 @Choice Band: SELFDESTRUCT [0|Modest] +276")
        assert p["level"] == 15
        assert p["nature"] == "Modest"

    def test_genderless_omits_gender(self):
        p = ek.parse_pokemon_line("Magnemite Lv.8 @King's Rock: Thunder Wave, Thundershock")
        assert p["lookup_name"] == "magnemite"
        assert p["gender"] is None

    def test_all_caps_species_is_still_the_name(self):
        p = ek.parse_pokemon_line("DIGLETT(m) Lv.9: Rock Tomb, Aerial Ace")
        assert p["lookup_name"] == "diglett"
        assert p["name"] == "Diglett"

    def test_deoxys_f_is_plain_deoxys(self):
        p = ek.parse_pokemon_line("Deoxys-F Lv.100 @Lum Berry: Psycho Boost, Superpower, Shadow Ball, Fire Punch [Sassy]")
        assert p["lookup_name"] == "deoxys"

    def test_item_after_first_colon(self):
        p = ek.parse_pokemon_line("Metapod(m) Lv.7: @Sitrus Berry: Iron Defense, Tackle [Naughty]")
        assert p["item"] == "Sitrus Berry"
        assert p["moves"] == ["Iron Defense", "Tackle"]
        assert p["nature"] == "Naughty"

    def test_space_before_gender(self):
        p = ek.parse_pokemon_line(
            "Pidgeotto (m) Lv.24: Steel Wing, Quick Attack, Secret Power, Aerial Ace [Sassy]"
        )
        assert p["lookup_name"] == "pidgeotto"
        assert p["gender"] == "m"
        assert p["nature"] == "Sassy"

    def test_semicolon_instead_of_colon(self):
        p = ek.parse_pokemon_line(
            "Croconaw(m) Lv.24; Ice Punch, Aerial Ace, Waterfall, Body Slam [Jolly]"
        )
        assert p["lookup_name"] == "croconaw"
        assert p["moves"][0] == "Ice Punch"
        assert p["nature"] == "Jolly"

    def test_space_after_lv(self):
        p = ek.parse_pokemon_line("Hypno(f) Lv. 35: Meditate, Brick Break, Shadow Ball")
        assert p["level"] == 35
        assert p["gender"] == "f"
        assert p["ivs"] is None
        assert p["nature"] is None

    def test_mr_mime(self):
        p = ek.parse_pokemon_line(
            "Mr. Mime(f) Lv.35 @FOCUS BAND: Psychic, Seismic Toss, Hypnosis, Fire Punch [Modest]"
        )
        assert p["lookup_name"] == "mr-mime"
        assert p["item"] == "Focus Band"

    def test_space_in_held_item(self):
        p = ek.parse_pokemon_line(
            "Starmie Lv. 45 @ Lum Berry: Psychic, Recover, Hydro Pump, Confuse Ray [Brave]"
        )
        assert p["lookup_name"] == "starmie"
        assert p["item"] == "Lum Berry"
        assert p["level"] == 45

    def test_gender_after_level(self):
        p = ek.parse_pokemon_line(
            "Forretress Lv.88(f) @Lum Berry: Spikes, Signal Beam, Earthquake, Rock Slide [Adamant]"
        )
        assert p["lookup_name"] == "forretress"
        assert p["gender"] == "f"
        assert p["level"] == 88

    def test_colon_before_lv(self):
        p = ek.parse_pokemon_line("Togetic(m): Lv.100 @Shoal Shell: Follow Me, Softboiled")
        assert p["lookup_name"] == "togetic"
        assert p["level"] == 100
        assert p["item"] == "Shoal Shell"

    def test_double_colon_empty_first_move(self):
        p = ek.parse_pokemon_line(
            "Houndoom(m) Lv.67 @Lum Berry: : Sunny Day, Overheat, Crunch, HP Grass"
        )
        assert p["moves"][0] == "Sunny Day"
        assert p["moves"][-1] == "Hidden Power"

    def test_hidden_power_shorthand(self):
        p = ek.parse_pokemon_line(
            "Kingdra(f) Lv.76 @Lum Berry: Octazooka, Ice Beam, Draco Meteor, HP Ground [Calm]"
        )
        assert p["moves"][-1] == "Hidden Power"

    def test_compound_and_renamed_moves(self):
        p = ek.parse_pokemon_line(
            "Scizor(f) Lv.73 @Lum Berry: SELFDESTRUCT, Thunderpunch, X-Scissors, Hi Jump Kick"
        )
        assert p["moves"] == ["Self-Destruct", "Thunder Punch", "X-Scissor", "High Jump Kick"]
        p = ek.parse_pokemon_line("Sableye(m) Lv.10: Faint Attack, Ancientpower")
        assert p["moves"] == ["Feint Attack", "Ancient Power"]

    def test_space_after_hyphen_is_collapsed(self):
        p = ek.parse_pokemon_line(
            "Furret(f) Lv.51 @Silk Scarf: Super Fang, Quick Attack, Double- Edge, Surf [Relaxed]"
        )
        assert p["moves"] == ["Super Fang", "Quick Attack", "Double-Edge", "Surf"]

    def test_empty_move_slot(self):
        p = ek.parse_pokemon_line("Weedle(m) Lv.7 @Choice Band: Poison Sting, -----")
        assert p["moves"] == ["Poison Sting"]

    def test_not_a_pokemon_line(self):
        assert ek.parse_pokemon_line("Youngster Calvin") is None
        assert ek.parse_pokemon_line("Grass (4-7): 20% Meowth") is None


# Trainer name line: AI flags vs Double Battle vs starter clause
class TestParseTrainerHeader:
    def test_default_ai_is_seven(self):
        h = ek.parse_trainer_header("Youngster Calvin")
        assert h["trainer_name"] == "Youngster Calvin"
        assert h["ai_flags"] == 7
        assert h["is_double_battle"] is False
        assert h["starter_filter"] is None

    def test_ai_number_is_not_ivs_or_nature(self):
        h = ek.parse_trainer_header("Pkmn Trainer Brendan (if the player picked Treecko) [11]")
        assert h["ai_flags"] == 11
        assert h["starter_filter"] == "treecko"
        assert h["trainer_name"] == "Pkmn Trainer Brendan"

    def test_starter_clause_all_three(self):
        for picked, slug in (("Treecko", "treecko"), ("Torchic", "torchic"), ("Mudkip", "mudkip")):
            h = ek.parse_trainer_header(f"Pkmn Trainer May (if the player picked {picked})")
            assert h["starter_filter"] == slug
            assert h["trainer_name"] == "Pkmn Trainer May"

    def test_double_battle_and_ai(self):
        h = ek.parse_trainer_header("Twins Gina & Mia [Double Battle] [23]")
        assert h["is_double_battle"] is True
        assert h["ai_flags"] == 23
        assert h["trainer_name"] == "Twins Gina & Mia"

    def test_winona(self):
        h = ek.parse_trainer_header("Leader Winona [Double Battle] [23]")
        assert h["trainer_name"] == "Leader Winona"
        assert h["is_double_battle"] is True
        assert h["ai_flags"] == 23

    def test_elite_four_sidney(self):
        h = ek.parse_trainer_header("Elite Four Sidney [15]")
        assert h["trainer_name"] == "Elite Four Sidney"
        assert h["ai_flags"] == 15

    def test_optional_stays_in_the_name(self):
        h = ek.parse_trainer_header("Bug Catcher Kent [1] (Optional)")
        assert h["ai_flags"] == 1
        assert "(Optional)" in h["trainer_name"]

    def test_optional_stripped_from_location_names(self):
        assert ek._location_key("Route 103 (Optional)") == "route 103"
        assert ek._location_key("Route 115 (Optional)") == "route 115"
        assert ek._location_key("Route 134 (Optional)") == "route 134"
        assert ek._location_key("Sealed Chamber (Optional)") == "sealed chamber"

    def test_tate_and_liza(self):
        h = ek.parse_trainer_header("Gym Leaders Tate&Liza [Double Battle]")
        assert h["is_double_battle"] is True
        assert "Tate" in h["trainer_name"]
        assert h["ai_flags"] == 7

    def test_wallace_number_stripped_from_leader(self):
        h = ek.parse_trainer_header("Leader #1 Wallace")
        assert h["trainer_name"] == "Leader Wallace"

    def test_grunt_number_kept(self):
        h = ek.parse_trainer_header("Magma Grunt #1 [Double Battle with Grunt #2]")
        assert h["trainer_name"] == "Magma Grunt #1"
        assert h["is_double_battle"] is True


# Encounter lines
class TestParseEncounterLine:
    def test_grass_range(self):
        rows = ek.parse_encounter_line("Grass (4-7): 20% Meowth, 20% Sandshrew, 10% Nidoran(m)")
        assert rows[0]["method"] == "walk"
        assert rows[0]["min_level"] == 4
        assert rows[0]["max_level"] == 7
        assert rows[0]["lookup_name"] == "meowth"
        assert rows[0]["rate"] == 20
        nido = next(r for r in rows if r["lookup_name"] == "nidoran-m")
        assert nido["rate"] == 10

    def test_rate_after_species_mauville(self):
        rows = ek.parse_encounter_line(
            "Grass (20): Elekid 20%, Pikachu 20%, Voltorb 15%, Magnemite 14%, Mareep 10%, Porygon 10%, Electrike 5%, Pichu 4%, Flaaffy 2%"
        )
        by_name = {r["lookup_name"]: r["rate"] for r in rows}
        assert by_name == {
            "elekid": 20, "pikachu": 20, "voltorb": 15, "magnemite": 14,
            "mareep": 10, "porygon": 10, "electrike": 5, "pichu": 4, "flaaffy": 2,
        }
        assert all("%" not in r["lookup_name"] and "%" not in r["name"] for r in rows)

    def test_missing_comma_between_rate_pairs(self):
        rows = ek.parse_encounter_line(
            "Cave [B1F] (60-70): 4% Misdreavus, 4% Houndour 1% Duskull, 1% Dusclops"
        )
        by_name = {r["lookup_name"]: r["rate"] for r in rows}
        assert by_name["misdreavus"] == 4
        assert by_name["houndour"] == 4
        assert by_name["duskull"] == 1
        assert by_name["dusclops"] == 1
        assert all("%" not in r["lookup_name"] for r in rows)

    def test_single_level_surf(self):
        rows = ek.parse_encounter_line("Surfing (43): 60% Luvdisc, 30% Seaking")
        assert rows[0]["method"] == "surf"
        assert rows[0]["min_level"] == 43
        assert rows[0]["max_level"] == 43

    def test_rods(self):
        assert ek.parse_encounter_line("Old Rod (5): 70% Carvanha")[0]["method"] == "old-rod"
        assert ek.parse_encounter_line("Good Rod (23): 60% Psyduck")[0]["method"] == "good-rod"
        assert ek.parse_encounter_line("Super Rod (65): 40% Golduck")[0]["method"] == "super-rod"

    def test_cave_is_walk(self):
        rows = ek.parse_encounter_line("Cave (10-12): 20% Nosepass, 20% Geodude")
        assert rows[0]["method"] == "walk"
        assert rows[0]["sub_area"] is None

    def test_sub_area(self):
        rows = ek.parse_encounter_line("Grass [Area 1] (45-50): 20% Vileplume")
        assert rows[0]["sub_area"] == "area 1"
        assert rows[0]["method"] == "walk"

    def test_rock_smash(self):
        rows = ek.parse_encounter_line("Rock Smash [B2F] (15-16): 70% Geodude, 30% Nosepass")
        assert rows[0]["method"] == "rock-smash"
        assert rows[0]["sub_area"] == "b2f"

    def test_gift_egg(self):
        rows = ek.parse_encounter_line("Gift (Egg): Wynaut")
        assert rows[0]["method"] == "gift"
        assert rows[0]["lookup_name"] == "wynaut"
        assert rows[0]["rate"] == 100
        assert rows[0]["special_condition"] == "egg"

    def test_gift_level(self):
        rows = ek.parse_encounter_line("Gift (25): Castform")
        assert rows[0]["min_level"] == 25
        assert rows[0]["method"] == "gift"

    def test_diving(self):
        rows = ek.parse_encounter_line("Diving [Route 124] (68): 60% Kabutops")
        assert rows[0]["method"] == "dive"

    def test_item_note_is_not_an_encounter(self):
        assert ek.parse_encounter_line("*Heart Scale 1 tile east") is None

    @pytest.mark.parametrize("note", ["(can't get anything)", "(can\u2019t get anything)", "(cant get anything)"])
    def test_cant_get_anything_note_is_dropped(self, note):
        rows = ek.parse_encounter_line(f"Cave (5-60): 99% Numel, 1% Houndour {note}")
        assert [r["lookup_name"] for r in rows] == ["numel", "houndour"]

    def test_all_caps_species(self):
        rows = ek.parse_encounter_line("Desert (37-42): 20% TRAPINCH, 20% DIGLETT")
        assert {r["lookup_name"] for r in rows} == {"trapinch", "diglett"}


# Document-level: one location with encounters + trainers
ROUTE_102 = """
---------
Route 102
---------

Grass (4-7): 20% Meowth, 20% Sandshrew, 10% Nidoran(m)

Surfing (43): 60% Luvdisc

Old Rod (5): 70% Carvanha, 30% Barboach

>>>>>>>>>>>>>>>>
Youngster Calvin
Sentret(m) Lv.6: Assist, Quick Attack [0|Mild]
Poochyena(m) Lv.6: Bite, Super Fang, Mud-Slap, Rock Smash [0|Lax]

---
Bug Catcher Rick
Caterpie(m) Lv.5 @Choice Band: Tackle [Hasty]
Wurmple(m) Lv.5 @Poison Barb: Tackle, Poison Sting, String Shot [15]

---
Leader Roxanne
Nosepass(f) Lv.15 @Sitrus Berry: SELFDESTRUCT, Attract [Naughty]
Lileep(m) Lv.14 @Sitrus Berry: Sludge Bomb, Giga Drain
"""


class TestParseDocument:
    def test_route_102_encounters_and_trainers(self):
        result = ek.parse_document(ROUTE_102)
        loc_names = [l["name"] for l in result["locations"]]
        assert "route 102" in loc_names

        routes = {r["name"]: r for r in result["encounters"]}
        names = {row[0]["name"] for row in routes["route 102"]["data"]}
        assert "meowth" in names
        assert "nidoran-m" in names
        assert "luvdisc" in names
        assert "carvanha" in names

        trainers = result["trainers"]
        calvin = next(t for t in trainers if t["trainer_name"] == "Youngster Calvin")
        assert calvin["ai_flags"] == 7
        assert calvin["location_key"] == "route 102"
        assert calvin["pokemon"][0]["nature"] == "Mild"
        assert calvin["pokemon"][0]["ivs"]["hp"] == 0

        rick = next(t for t in trainers if t["trainer_name"] == "Bug Catcher Rick")
        assert rick["pokemon"][0]["nature"] == "Hasty"
        assert rick["pokemon"][0]["ivs"] is None
        assert rick["pokemon"][1]["ivs"]["hp"] == 15
        assert rick["pokemon"][1]["nature"] is None

        roxanne = next(t for t in trainers if t["trainer_name"] == "Leader Roxanne")
        assert roxanne["pokemon"][0]["nature"] == "Naughty"
        assert roxanne["pokemon"][1]["nature"] is None
        assert roxanne["pokemon"][1]["ivs"] is None

    def test_gym_subsection_changes_location(self):
        text = """
--------------
Lavaridge Town
--------------

>>>>>>>>>>>>>>>>
Lavaridge Gym
>>>>>>>>>>>>>>>>

>>>>>>>>>>>>>>>>
Kindler Jeff
Magmar(m) Lv.36 @Charcoal: Fire Blast [Lonely]
"""
        result = ek.parse_document(text)
        jeff = result["trainers"][0]
        assert jeff["location_key"] == "lavaridge gym"
        assert jeff["location"] == "Lavaridge Gym"

    def test_two_dash_separator_still_splits_trainers(self):
        text = """
--------------
Petalburg Gym
--------------

>>>>>>>>>>>>>>>>
Cooltrainer Berke (Sleep Room)
Smeargle(m) Lv.44 @Lum Berry: Spore [Calm]
--
Leader Norman [Double Battle]
Slaking(m) Lv.48 @Lum Berry: Hyper Beam
"""
        result = ek.parse_document(text)
        names = [t["trainer_name"] for t in result["trainers"]]
        assert names == ["Cooltrainer Berke (Sleep Room)", "Leader Norman"]
        assert result["trainers"][1]["is_double_battle"] is True

    def test_partner_tilde_is_two_trainers(self):
        text = """
--------------
Mossdeep City
--------------

>>>>>>>>>>>>>>>>
Expert Clifford [Double Battle with Kathleen]
Electrode Lv.67 @Choice Band: EXPLOSION
~
Hex Maniac Kathleen [Double Battle with Clifford]
Gengar(f) Lv.68 @Lum Berry: Imprison, Protect
"""
        result = ek.parse_document(text)
        names = [t["trainer_name"] for t in result["trainers"]]
        assert names == ["Expert Clifford", "Hex Maniac Kathleen"]
        assert all(t["is_double_battle"] for t in result["trainers"])

    def test_optional_location_header_drops_the_tag(self):
        text = """
-------------------
Route 103 (Optional)
-------------------

>>>>>>>>>>>>>>>>
SwimmerM Luis
Magikarp(m) Lv.10: Tackle
"""
        result = ek.parse_document(text)
        assert [l["name"] for l in result["locations"]] == ["route 103"]
        assert result["trainers"][0]["location_key"] == "route 103"
        assert result["trainers"][0]["location"] == "Route 103"


# Full mastersheet smoke (source committed next to the parser)
@pytest.fixture(scope="module")
def parsed_mastersheet():
    path = _HACK_DIR / "source" / "ek-mastersheet.txt"
    text = path.read_text(encoding="utf-8-sig")
    return ek.parse_document(text)


class TestFullMastersheet:

    def test_has_hoenn_walkthrough_locations(self, parsed_mastersheet):
        parsed = parsed_mastersheet
        names = [l["name"] for l in parsed["locations"]]
        assert names[0] == "littleroot town"
        assert "petalburg woods" in names
        assert "victory road" in names
        assert len(names) >= 80
        assert all("(optional)" not in n for n in names)

    def test_no_trainer_move_has_broken_hyphens(self, parsed_mastersheet):
        parsed = parsed_mastersheet
        broken = [
            m
            for t in parsed["trainers"]
            for p in t["pokemon"]
            for m in p["moves"]
            if "- " in m or " -" in m
        ]
        assert broken == []

    def test_gym_leaders_present(self, parsed_mastersheet):
        parsed = parsed_mastersheet
        names = [t["trainer_name"] for t in parsed["trainers"]]
        for expected in (
            "Leader Roxanne",
            "Leader Brawly",
            "Leader Wattson",
            "Leader Flannery",
            "Leader Norman",
            "Leader Winona",
            "Leader Wallace",
            "Leader Juan",
        ):
            assert expected in names, expected
        assert any("Tate" in n and "Liza" in n for n in names)

    def test_e4_and_champion(self, parsed_mastersheet):
        parsed = parsed_mastersheet
        names = [t["trainer_name"] for t in parsed["trainers"]]
        assert "Elite Four Sidney" in names
        assert "Elite Four Phoebe" in names
        assert "Elite Four Glacia" in names
        assert "Elite Four Drake" in names
        assert "Champion Steven" in names

    def test_winona_is_doubles_with_risky_ai(self, parsed_mastersheet):
        parsed = parsed_mastersheet
        w = next(t for t in parsed["trainers"] if t["trainer_name"] == "Leader Winona")
        assert w["is_double_battle"] is True
        assert w["ai_flags"] == 23

    def test_may_starter_filters(self, parsed_mastersheet):
        parsed = parsed_mastersheet
        mays = [t for t in parsed["trainers"] if t["trainer_name"] == "Pkmn Trainer May"]
        filters = {t["starter_filter"] for t in mays}
        assert filters >= {"treecko", "torchic", "mudkip"}

    def test_unparsed_pokemon_lines_are_zero(self, parsed_mastersheet):
        parsed = parsed_mastersheet
        assert parsed["unparsed_pokemon_lines"] == []

    def test_gyms_json_has_eight(self, parsed_mastersheet):
        parsed = parsed_mastersheet
        gyms = ek.build_gyms(parsed["trainers"])
        assert [g["gym_number"] for g in gyms] == list(range(1, 9))
        assert gyms[0]["trainer_name"] == "Roxanne"
        assert gyms[6]["trainer_name"] == "Tate & Liza"
        assert gyms[7]["trainer_name"] == "Wallace"
