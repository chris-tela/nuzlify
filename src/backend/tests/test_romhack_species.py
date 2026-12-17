"""Complete overlay vs Classic gen-7 resolve for Renegade Platinum."""
from types import SimpleNamespace

from romhack_species import (
    overlay_row,
    resolve_types,
    species_generation_for,
    variant_for,
)


def _mon(**kwargs):
    defaults = dict(
        poke_id=6, name="charizard",
        types=["fire", "flying"],
        past_types={"generation": 5, "past_types": ["fire", "flying"]},
        abilities=["blaze", "solar-power"],
        base_hp=78, base_attack=84, base_defense=78,
        base_special_attack=109, base_special_defense=85, base_speed=100,
        past_base_stats=None,
    )
    defaults.update(kwargs)
    return SimpleNamespace(**defaults)


def test_species_generation_is_seven():
    assert species_generation_for("renegade-platinum", 12) == 7
    assert species_generation_for("platinum", 4) == 4


def test_default_variant_is_complete():
    gf = SimpleNamespace(game_name="renegade-platinum", romhack_variant=None)
    assert variant_for(gf) == "complete"


def test_complete_charizard_is_fire_dragon():
    types = resolve_types(_mon(), "renegade-platinum", "complete", 7)
    assert types == ["fire", "dragon"]


def test_classic_charizard_keeps_canon_types():
    types = resolve_types(_mon(), "renegade-platinum", "classic", 7)
    assert types == ["fire", "flying"]


def test_classic_has_no_overlay_row():
    assert overlay_row("renegade-platinum", "classic", "charizard", 6) is None


def test_redux_species_generation_is_eight():
    assert species_generation_for("blaze-black-2-redux", 14) == 8
    assert species_generation_for("volt-white-2-redux", 14) == 8


def test_redux_complete_charizard_is_fire_dragon():
    types = resolve_types(_mon(), "blaze-black-2-redux", "complete", 8)
    assert types == ["fire", "dragon"]


def test_redux_classic_charizard_keeps_canon_types():
    types = resolve_types(_mon(), "volt-white-2-redux", "classic", 8)
    assert types == ["fire", "flying"]


def test_species_generation_matches_each_hacks_engine():
    # Same mechanics generations as VERSION_TO_GEN in the frontend damage calc.
    assert species_generation_for("unbound", 10) == 8  # CFRU: Fairy type, Gen 8 data
    assert species_generation_for("emerald-kaizo", 13) == 3  # vanilla Emerald engine
    assert species_generation_for("heart-and-soul", 11) == 9  # pokeemerald-expansion, P_UPDATED_* = Gen 9
    assert species_generation_for("run-and-bun", 15) == 8  # Gen 8 mechanics, not the catalog id


def test_hacks_with_the_fairy_type_keep_it():
    clefairy = _mon(poke_id=35, name="clefairy", types=["fairy"],
                    past_types={"generation": "5", "past_types": ["normal"]})
    assert resolve_types(clefairy, "unbound", None, species_generation_for("unbound", 10)) == ["fairy"]
    assert resolve_types(clefairy, "heart-and-soul", None, species_generation_for("heart-and-soul", 11)) == ["fairy"]
    assert resolve_types(clefairy, "emerald-kaizo", None, species_generation_for("emerald-kaizo", 13)) == ["normal"]
    assert resolve_types(clefairy, "run-and-bun", None, species_generation_for("run-and-bun", 15)) == ["fairy"]
