from src.backend.trainer_versions import version_filter_for

BW = ["black", "white"]
B2W2 = ["black-2", "white-2"]


def test_opelucid_leader_depends_on_version():
    assert version_filter_for(BW, "Leader Drayden", "Opelucid Gym", ["Haxorus"]) == "black"
    assert version_filter_for(BW, "Leader Iris", "Opelucid Gym", ["Haxorus"]) == "white"


def test_shared_fight_has_no_version():
    assert version_filter_for(BW, "Leader Lenora", "Nacrene Gym", ["Herdier"]) is None


def test_same_name_and_place_split_by_team():
    assert version_filter_for(B2W2, "Pokémon Trainer N", "N's Castle", ["Zekrom"]) == "black-2"
    assert version_filter_for(B2W2, "Pokémon Trainer N", "N's Castle", ["Reshiram"]) == "white-2"
    # N's other castle fights happen in both versions.
    assert version_filter_for(B2W2, "Pokémon Trainer N", "N's Castle", ["Politoed"]) is None


def test_other_games_and_unpaired_rows_are_untouched():
    assert version_filter_for(["emerald"], "Magma Leader Maxie", "Mt. Chimney", []) is None
    assert version_filter_for(["ruby", "sapphire"], "Magma Leader Maxie", "Mt. Chimney", []) == "ruby"
