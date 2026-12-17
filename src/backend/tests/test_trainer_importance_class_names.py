"""Bosses whose trainer names carry their in-game class ("Team Plasma Ghetsis",
"Pokémon Professor Kukui") are still matched to their NOTABLE_TRAINERS entries."""
import pytest

from trainer_importance import classify_importance


@pytest.mark.parametrize("name, location, games, reason", [
    ("Team Plasma Ghetsis", "N's Castle", ("black", "white"), "evil_team_leader"),
    ("Team Flare Lysandre", "Lysandre Labs", ("x", "y"), "evil_team_leader"),
    ("Team Skull Gladion", "Route 5", ("sun", "moon"), "rival"),
    ("Pokémon Professor Kukui", "Pokémon League", ("sun", "moon"), "champion"),
    ("Aether President Lusamine", "Aether Paradise", ("ultra-sun", "ultra-moon"), "evil_team_leader"),
])
def test_class_named_bosses_are_important(name, location, games, reason):
    assert classify_importance(name, location, set(), game_names=games) == (reason, True)


def test_their_grunts_stay_unimportant():
    assert classify_importance("Team Skull Grunt", "Route 5", set(), game_names=("sun", "moon"))[1] is False
    assert classify_importance("Team Plasma Grunt", "N's Castle", set(), game_names=("black", "white"))[1] is False
