"""Tests for Blaze Black 2 / Volt White 2 Redux wiki parsers."""
import importlib.util
import sys
from pathlib import Path

_HACK_DIR = Path(__file__).resolve().parents[2] / "data" / "rom_hacks" / "pokemon_bb2_vw2_redux"
_PARSERS = _HACK_DIR / "parsers"
sys.path.insert(0, str(_PARSERS))


def _load(modname: str, filename: str):
    spec = importlib.util.spec_from_file_location(modname, _PARSERS / filename)
    mod = importlib.util.module_from_spec(spec)
    sys.modules[modname] = mod
    spec.loader.exec_module(mod)
    return mod


redux_common = rc = _load("redux_common", "redux_common.py")
parse_overlay = _load("bb2_parse_overlay", "parse_overlay.py")
pwe = _load("bb2_parse_wiki_encounters", "parse_wiki_encounters.py")
pwt = _load("bb2_parse_wiki_trainers", "parse_wiki_trainers.py")

ROUTE20_GRASS = """
## Spring
<table><tr><th colspan="1">Encounter Method</th></tr>
<tr><td rowspan="1" style="vertical-align: middle;">Grass</td>
<td> <a href="../../pokemons/519">Pidove</a> <br> Lv: 05-07 <br> 20.0% </td>
<td> <a href="../../pokemons/540">Sewaddle</a> <br> Lv: 05-07 <br> 20.0% </td></tr>
<tr><td rowspan="1">Fish</td>
<td> <a href="../../pokemons/550">Basculin-Blue</a> <br> Lv: 05-15 <br> 60.0% </td></tr>
</table>
## Summer
<table><tr><td rowspan="1">Grass</td>
<td> <a href="../../pokemons/519">Pidove</a> <br> Lv: 05-07 <br> 20.0% </td>
<td> <a href="../../pokemons/540">Sewaddle</a> <br> Lv: 05-07 <br> 20.0% </td></tr>
<tr><td rowspan="1">Fish</td>
<td> <a href="../../pokemons/550">Basculin-Blue</a> <br> Lv: 05-15 <br> 60.0% </td></tr>
</table>
## Autumn
<table><tr><td rowspan="1">Grass</td>
<td> <a href="../../pokemons/519">Pidove</a> <br> Lv: 05-07 <br> 20.0% </td>
<td> <a href="../../pokemons/540">Sewaddle</a> <br> Lv: 05-07 <br> 20.0% </td></tr>
<tr><td rowspan="1">Fish</td>
<td> <a href="../../pokemons/550">Basculin-Blue</a> <br> Lv: 05-15 <br> 60.0% </td></tr>
</table>
## Winter
<table><tr><td rowspan="1">Grass</td>
<td> <a href="../../pokemons/519">Pidove</a> <br> Lv: 05-07 <br> 20.0% </td>
<td> <a href="../../pokemons/220">Swinub</a> <br> Lv: 05-07 <br> 10.0% </td></tr>
<tr><td rowspan="1">Fish</td>
<td> <a href="../../pokemons/550">Basculin-Blue</a> <br> Lv: 05-15 <br> 60.0% </td></tr>
</table>
"""

CHEREN_MD = r'''
## Trainer School:

!!! Level-Info
    No level shift based on difficulty, levels are as stated.

=== "Easy and Normal Mode"

    | Trainer | &nbsp; | Pokémon | &nbsp; |
    |: --- :|: --- :|: --- :|: --- :|
    | <br>![][ROXANNE]<br>__ROXANNE__<br>Hoenn Leader<br>:grey_exclamation::warning:<br> | ![][74] <br> __[Geodude]__ <br>Sturdy<br>Lv. 10<br>---<br>• Rock Tomb<br>• Sandstorm | ![][299] <br> __[Nosepass]__ <br>Sand Force<br>Lv. 11<br>---<br>• Rock Tomb |

=== "Challenge Mode"

    | Trainer | &nbsp; | Pokémon | &nbsp; |
    |: --- :|: --- :|: --- :|: --- :|
    | <br>![][ROXANNE]<br>__ROXANNE__<br>Hoenn Leader<br>:grey_exclamation::warning: | ![][347] <br> __[Anorith]__ <br>Battle Armor<br>Lv. 11<br>Metronome<br>• Rock Tomb |

## Cheren's Gym:

!!! Level-Info
    Levels -1 on Easy mode, +1 on Challenge mode.

| Trainer | &nbsp; | Pokémon | &nbsp; |
|: --- :|: --- :|: --- :|: --- :|
| <br>![][YoungsterPedro]<br>__Youngster Pedro__<br>:exclamation:  | ![][19] <br> __[Rattata]__ <br>Hustle<br>Lv. 10<br>---<br>• Quick Attack |

=== "Easy and Normal Mode"

    | Trainer | &nbsp; | Pokémon | &nbsp; |
    |: --- :|: --- :|: --- :|: --- :|
    | <br>![][LEADERCHEREN]<br>__LEADER CHEREN__<br>:exclamation::warning: | ![][572] <br> __[Minccino]__ <br>Technician<br>Lv. 11<br>---<br>• Work Up |

=== "Challenge Mode"

    | Trainer | &nbsp; | Pokémon | &nbsp; |
    |: --- :|: --- :|: --- :|: --- :|
    | <br>![][LEADERCHEREN]<br>__LEADER CHEREN__<br>:exclamation::warning: | ![][137] <br> __[Porygon]__ <br>Trace<br>Lv. 13<br>Enigma Berry<br>• Work Up<br>• Confusion |

[ROXANNE]: ../img/Trainers/Roxanne.gif
[YoungsterPedro]: ../img/Trainers/Youngster.gif
[LEADERCHEREN]: ../img/Trainers/Cheren.gif
'''


class TestMoveAliases:
    def test_wiki_typos_map_to_real_moves(self):
        assert rc.canonicalize_move("Faint Attack") == "Feint Attack"
        assert rc.canonicalize_move("Sword Dance") == "Swords Dance"
        assert rc.canonicalize_move("Dragon Meteor") == "Draco Meteor"
        assert rc.canonicalize_move("Scorching Sand") == "Scorching Sands"
        assert rc.canonicalize_move("Magic Leaf") == "Magical Leaf"
        assert rc.canonicalize_move("Electroball") == "Electro Ball"
        assert rc.canonicalize_move("Accupressure") == "Acupressure"
        assert rc.canonicalize_move("Acid Amor") == "Acid Armor"
        assert rc.canonicalize_move("GrassWhistle") == "Grass Whistle"
        assert rc.canonicalize_move("Bonomerang") == "Bonemerang"
        assert rc.canonicalize_move("DragonBreath") == "Dragon Breath"
        assert rc.canonicalize_move("Sleep Power") == "Sleep Powder"
        assert rc.canonicalize_move("ock Slide") == "Rock Slide"
        assert rc.canonicalize_move("Sheel Smash") == "Shell Smash"
        assert rc.canonicalize_move("Slee Powder") == "Sleep Powder"
        assert rc.canonicalize_move("Stength") == "Strength"
        assert rc.canonicalize_move("Mystic Fire") == "Mystical Fire"
        assert rc.canonicalize_move("V-Creat") == "V-Create"
        assert rc.canonicalize_move('"Grab"') is None
        assert rc.canonicalize_move("--") is None
        assert rc.canonicalize_move("`") is None
        assert rc.canonicalize_move("Thunder Punch") == "Thunder Punch"


class TestSpeciesNames:
    def test_basculin_forms(self):
        assert rc.species_to_slug("Basculin-Blue") == "basculin-blue-striped"
        assert rc.species_to_slug("Basculin-Red") == "basculin-red-striped"

    def test_nidoran_and_mime(self):
        assert rc.species_to_slug("Nidoran♂") == "nidoran-m"
        assert rc.species_to_slug("Mime Jr.") == "mime-jr"
        assert rc.species_to_slug("Farfetch'd") == "farfetchd"
        assert rc.species_to_slug("Rotom-Base") == "rotom"


class TestEncounters:
    def test_pidove_collapses_to_default_when_all_seasons_match(self):
        slots = pwe.parse_wild_area(ROUTE20_GRASS)
        pidove = [s for s in slots if s["name"] == "pidove"]
        assert pidove
        assert pidove[0]["rates"] == {"default": 20.0}
        assert pidove[0]["method"] == "walk"

    def test_swinub_is_winter_only(self):
        slots = pwe.parse_wild_area(ROUTE20_GRASS)
        swinub = [s for s in slots if s["name"] == "swinub"]
        assert len(swinub) == 2  # both games
        assert swinub[0]["rates"] == {"season-winter": 10.0}

    def test_basculin_is_not_merged_across_versions(self):
        slots = pwe.parse_wild_area(ROUTE20_GRASS)
        names = {(s["name"], s["game_name"]) for s in slots if "basculin" in s["name"]}
        assert ("basculin-blue-striped", "volt-white-2-redux") in names
        assert ("basculin-red-striped", "blaze-black-2-redux") in names


class TestTrainers:
    def test_level_info_shift(self):
        assert pwt.parse_level_info("Levels -1 on Easy mode, +1 on Challenge mode.") == (-1, 1)
        assert pwt.parse_level_info("No level shift based on difficulty, levels are as stated.") == (0, 0)

    def test_visit_suffix_shortens_after_headings(self):
        assert pwt.visit_suffix("First Visit") is None
        assert pwt.visit_suffix("Cheren's Gym") is None
        assert pwt.visit_suffix("After Roxie has been defeated") == "Post Roxie"
        assert pwt.visit_suffix("After Cheren has been defeated:") == "Post Cheren"
        assert pwt.visit_suffix("After Elesa has been defeated") == "Post Elesa"
        assert pwt.visit_suffix("After Drayden has been defeated") == "Post Drayden"
        assert pwt.visit_suffix("After defeating Roxie, Virbank City") == "Post Roxie"
        assert pwt.visit_suffix(
            "After Clay has been defeated and the Plasma Frigate has been cleared"
        ) == "Post Clay + Plasma Frigate"
        assert pwt.visit_suffix(
            "After the PWT and Plasma Frigate have been cleared"
        ) == "Post PWT + Plasma Frigate"
        assert pwt.visit_suffix("After Surf and Waterfall are obtained") == "Surf + Waterfall"
        assert pwt.visit_suffix(
            "After Surf and Waterfall are obtained, in Autumn"
        ) == "Surf + Waterfall (Autumn)"
        assert pwt.visit_suffix("Accessible after Surf is obtained") == "Surf"
        assert pwt.display_location("route 20", "After Roxie has been defeated") == "Route 20 | Post Roxie"
        assert pwt.display_location("route 20", "First Visit") == "Route 20"

    def test_label_rematches_postgame_repeats(self):
        trainers = [
            {"trainer_name": "LEADER CHEREN", "is_post_game": False, "source_page": "trainers/aspertia.md", "section": "Cheren's Gym"},
            {"trainer_name": "SHAUNTAL", "is_post_game": False, "source_page": "trainers/thepokémonleague.md", "section": "First Visit"},
            {"trainer_name": "HUGH", "is_post_game": False, "source_page": "trainers/floccesyranch.md", "section": "First Visit"},
            {"trainer_name": "LEADER CHEREN", "is_post_game": True, "source_page": "postgame/unovangymleaderrematches.md", "section": "Cheren, Postgame"},
            {"trainer_name": "SHAUNTAL", "is_post_game": True, "source_page": "postgame/elitefour.md", "section": "Shauntal"},
            {"trainer_name": "HUGH", "is_post_game": True, "source_page": "postgame/hugh.md", "section": "Undella Town"},
            {"trainer_name": "STEVEN", "is_post_game": True, "source_page": "postgame/otherimportanttrainers.md", "section": "Steven and Wallace"},
            {"trainer_name": "N", "is_post_game": True, "source_page": "postgame/otherimportanttrainers.md", "section": "N"},
        ]
        pwt.label_rematches(trainers)
        flagged = [t["trainer_name"] for t in trainers if t["is_rematch"]]
        assert flagged == [
            "LEADER CHEREN (Rematch)",
            "SHAUNTAL (Rematch)",
            "HUGH (Rematch)",
        ]
        assert not trainers[0]["is_rematch"]
        assert not trainers[6]["is_rematch"]
        assert not trainers[7]["is_rematch"]
        assert pwt.trainer_identity("LEADER CHEREN (Rematch)") == "cheren"
        assert pwt.trainer_identity("CHAMPION IRIS") == "iris"

    def test_cheren_tabs_and_gym_trainers(self, tmp_path, monkeypatch):
        wiki = tmp_path / "docs" / "trainers"
        wiki.mkdir(parents=True)
        (wiki / "cheren.md").write_text(CHEREN_MD, encoding="utf-8")
        monkeypatch.setattr(pwt, "read_wiki", lambda rel: CHEREN_MD)
        monkeypatch.setattr(rc, "wiki_docs_dir", lambda: str(tmp_path / "docs"))
        trainers = pwt.parse_page("trainers/cheren.md", "Aspertia City", False, 1)
        names = {t["trainer_name"] for t in trainers}
        assert "ROXANNE" in names
        assert "LEADER CHEREN" in names
        assert "Youngster Pedro" in names
        roxanne = [t for t in trainers if t["trainer_name"] == "ROXANNE"]
        assert {t["difficulty"] for t in roxanne} == {"normal", "challenge"}
        assert all(t["level_shift_easy"] == 0 for t in roxanne)
        cheren = [t for t in trainers if t["trainer_name"] == "LEADER CHEREN"]
        assert {t["difficulty"] for t in cheren} == {"normal", "challenge"}
        pedro = next(t for t in trainers if t["trainer_name"] == "Youngster Pedro")
        assert pedro["difficulty"] == "normal"
        assert pedro["level_shift_easy"] == -1
        assert pedro["level_shift_challenge"] == 1
        assert pedro["pokemon"][0]["lookup_name"] == "rattata"
        assert pedro["pokemon"][0]["level"] == 10
        chal_cheren = next(t for t in cheren if t["difficulty"] == "challenge")
        assert chal_cheren["pokemon"][0]["lookup_name"] == "porygon"
        assert chal_cheren["pokemon"][0]["item"] == "Enigma Berry"
        assert pedro["location"] == "Aspertia City"
        assert pedro["location_key"] == "aspertia city"


class TestOverlayTypes:
    def test_type_table_reads_charizard(self):
        md = """
## Type Changes
| Pokémon | Old Type | New Type | Justification |
|: --- :|: --- :|: --- :|: --- :|
| ![][006]<br>#006 [Charizard] | ![][fire]<br>![][flying] | ![][fire]<br>![][dragon] | Mega |
| ![][036]<br>#036 [Clefable] | ![][fairy] | ![][fairy] | canon, should not overlay |
"""
        types = parse_overlay.parse_type_changes(md)
        assert types[6] == ["fire", "dragon"]
        # Clefable is Fairy in both; still parsed but overlay skips canon via COMPLETE_TYPE_DEX
        assert 36 in types or 36 not in parse_overlay.COMPLETE_TYPE_DEX
