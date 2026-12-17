"""Trainer Pokemon get the types and base stats of the game's generation.

The importer used to write every species' current types and base stats, so
Gen 1-5 trainers got Fairy types (Clefairy, Mr. Mime, Togekiss) and Gen 1-6
trainers got stats from later base-stat buffs.
"""
from types import SimpleNamespace

from populate_trainers import _compute_pokemon_stats


def _species(name, **kwargs):
    return SimpleNamespace(name=name, **kwargs)


CLEFAIRY = _species(
    "clefairy", poke_id=35, types=["fairy"],
    past_types={"generation": "5", "past_types": ["normal"]},
    base_hp=70, base_attack=45, base_defense=48,
    base_special_attack=60, base_special_defense=65, base_speed=35,
    past_base_stats=[{"generation": 1, "stats": {"special": 60}}],
)
# Pikachu's Defense and Sp. Def were raised in Gen 6 (30 -> 40, 40 -> 50).
PIKACHU = _species(
    "pikachu", poke_id=25, types=["electric"], past_types=None,
    base_hp=35, base_attack=55, base_defense=40,
    base_special_attack=50, base_special_defense=50, base_speed=90,
    past_base_stats=[
        {"generation": 1, "stats": {"special": 50}},
        {"generation": 5, "stats": {"defense": 30, "special_defense": 40}},
    ],
)
POKEMON_MAP = {"clefairy": CLEFAIRY, "pikachu": PIKACHU}

FLAT_IVS = {"hp": 0, "at": 0, "df": 0, "sa": 0, "sd": 0, "sp": 0}


def _entry(name, level=50, **kwargs):
    return {"name": name, "level": level, "ivs": FLAT_IVS, "moves": [], **kwargs}


def test_types_follow_the_games_generation():
    assert _compute_pokemon_stats(_entry("Clefairy"), POKEMON_MAP, is_dv=False, generation=2)["types"] == ["normal"]
    assert _compute_pokemon_stats(_entry("Clefairy"), POKEMON_MAP, is_dv=False, generation=5)["types"] == ["normal"]
    assert _compute_pokemon_stats(_entry("Clefairy"), POKEMON_MAP, is_dv=False, generation=6)["types"] == ["fairy"]


def test_base_stats_follow_the_games_generation():
    gen3 = _compute_pokemon_stats(_entry("Pikachu"), POKEMON_MAP, is_dv=False, generation=3)["stats"]
    gen6 = _compute_pokemon_stats(_entry("Pikachu"), POKEMON_MAP, is_dv=False, generation=6)["stats"]
    # Level 50, 0 IVs, 0 EVs, neutral nature: stat = base + 5.
    assert (gen3["defense"], gen3["special_defense"]) == (35, 45)
    assert (gen6["defense"], gen6["special_defense"]) == (45, 55)


def test_gen1_uses_the_single_special_stat_for_both_specials():
    stats = _compute_pokemon_stats(_entry("Clefairy"), POKEMON_MAP, is_dv=True, generation=1)["stats"]
    assert stats["special_attack"] == stats["special_defense"] == 65  # Special 60 + 5


def test_no_generation_keeps_current_data():
    """Hacks that run on modern species data (Heart & Soul, Unbound) pass no generation."""
    mon = _compute_pokemon_stats(_entry("Pikachu"), POKEMON_MAP, is_dv=False)
    assert mon["types"] == ["electric"]
    assert (mon["stats"]["defense"], mon["stats"]["special_defense"]) == (45, 55)
    assert _compute_pokemon_stats(_entry("Clefairy"), POKEMON_MAP, is_dv=False)["types"] == ["fairy"]
