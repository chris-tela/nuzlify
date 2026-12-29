"""Gen 1 importance badges: Elite 4, Champion, Giovanni, Jessie & James."""
from trainer_importance import classify_importance

GEN1_RB = ("red", "blue")
GEN1_Y = ("yellow",)
GYM_LEADERS = {"brock", "misty", "lt. surge", "surge", "erika", "koga", "sabrina", "blaine", "giovanni"}


def _cls(name, location, games=GEN1_RB):
    return classify_importance(name, location, GYM_LEADERS, game_names=games)


def test_elite_4_name_and_location_are_elite_four():
    reason, important = _cls("Elite 4 Lorelei", "Elite 4")
    assert important
    assert reason == "elite_four"


def test_elite_4_bruno_agatha_lance():
    for name in ("Elite 4 Bruno", "Elite 4 Agatha", "Elite 4 Lance"):
        reason, important = _cls(name, "Elite 4")
        assert (reason, important) == ("elite_four", True), name


def test_champion_is_champion_not_rival():
    reason, important = _cls("Champion", "Champion")
    assert important
    assert reason == "champion"


def test_rival_lab_still_rival():
    reason, important = _cls("Rival 1", "Pallet Town")
    assert (reason, important) == ("rival", True)


def test_giovanni_hideout_is_evil_team_leader():
    reason, important = _cls("Giovanni 1", "Rocket Hideout B4F")
    assert (reason, important) == ("evil_team_leader", True)


def test_giovanni_silph_is_evil_team_leader():
    reason, important = _cls("Giovanni 2", "Silph Co.")
    assert (reason, important) == ("evil_team_leader", True)


def test_giovanni_gym_is_gym_leader():
    reason, important = _cls("Giovanni 3", "Viridian Gym")
    assert (reason, important) == ("gym_leader", True)


def test_yellow_jessie_james_are_evil_team_admin():
    for name in ("Rocket J&J", "Rocket J&J 3", "Rocket J&J 4"):
        reason, important = _cls(name, "Mt. Moon B2F", games=GEN1_Y)
        assert (reason, important) == ("evil_team_admin", True), name


def test_plain_rocket_grunt_stays_grunt():
    reason, important = _cls("Rocket 1", "Rocket Hideout B1F")
    assert (reason, important) == ("evil_team_grunt", False)


EK = ("emerald-kaizo",)
EK_LEADERS = {"roxanne", "brawly", "wattson", "flannery", "norman", "winona", "tate & liza", "wallace"}


def _ek(name, location="Route 102"):
    return classify_importance(name, location, EK_LEADERS, game_names=EK)


def test_ek_gym_leaders():
    assert _ek("Leader Roxanne", "Rustboro Gym") == ("gym_leader", True)
    assert _ek("Gym Leaders Tate&Liza", "Mossdeep Gym") == ("gym_leader", True)
    assert _ek("Leader Winona", "Fortree Gym") == ("gym_leader", True)


def test_ek_e4_and_champion():
    assert _ek("Elite Four Sidney", "Elite Four") == ("elite_four", True)
    assert _ek("Champion Steven", "Pokemon League") == ("champion", True)


def test_ek_rivals():
    assert _ek("Pkmn Trainer May") == ("rival", True)
    assert _ek("Pkmn Trainer Brendan") == ("rival", True)
    assert _ek("Pkmn Trainer Wally") == ("rival", True)
    assert _ek("Pkmn Trainer Red") == ("rival", True)


def test_ek_magma_aqua():
    assert _ek("Team Magma Grunt", "Petalburg Woods") == ("evil_team_grunt", False)
    assert _ek("Magma Admin Tabitha", "Mt. Chimney") == ("evil_team_admin", True)
    assert _ek("Aqua Admin Matt", "Aqua Hideout") == ("evil_team_admin", True)
    assert _ek("Magma Leader Maxie", "Magma Hideout") == ("evil_team_leader", True)
    assert _ek("Team Aqua Leader Archie", "Seafloor Cavern") == ("evil_team_leader", True)


def test_ek_optional_route_trainer_is_not_important():
    assert _ek("Bug Catcher Kent (Optional)", "Route 119") == (None, False)


RNB = ("run-and-bun",)
RNB_LEADERS = {"brawly", "roxanne", "wattson", "norman", "flannery", "winona", "tate & liza", "juan"}


def _rnb(name, location="Route 104"):
    return classify_importance(name, location, RNB_LEADERS, game_names=RNB)


def test_rnb_bosses_by_role():
    assert _rnb("Leader Tate & Liza", "Mossdeep Gym") == ("gym_leader", True)
    assert _rnb("Rival May/Brendan", "Route 110") == ("rival", True)
    assert _rnb("Pokémon Trainer Wally", "Mauville City") == ("rival", True)
    assert _rnb("Magma Leader Maxie & Magma Admin Tabitha", "Mossdeep Space Center") == ("evil_team_leader", True)
    assert _rnb("Aqua Admin Shelly", "Weather Institute") == ("evil_team_admin", True)
    assert _rnb("Champion Wallace", "Pokémon League") == ("champion", True)


def test_rnb_grunt_is_not_important_by_role():
    # populate_run_and_bun marks the [Boss]-tagged grunts important itself.
    assert _rnb("Team Aqua Grunt Museum #1", "Slateport Museum") == ("evil_team_grunt", False)


def test_only_alola_captains_are_trial_captains():
    assert classify_importance("Captain Ilima", "Verdant Cavern", set(), ("sun", "moon")) == ("trial_captain", True)
    assert classify_importance("Captain Mallow", "Lush Jungle", set(), ("ultra-sun", "ultra-moon"))[0] == "trial_captain"
    assert classify_importance("Captain Karin", "First Stratum", set(), ("odyssey",)) == (None, False)
