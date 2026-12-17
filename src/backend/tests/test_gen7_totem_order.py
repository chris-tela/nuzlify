from types import SimpleNamespace

import pytest

import gen7_totem_order as g7


def row(name, location):
    return SimpleNamespace(trainer_name=name, location=location)


def names(rows):
    return [r.trainer_name for r in rows]


def sm_rows():
    """A miniature SM ordering: story, a postgame tail, then the Totem block."""
    return [
        row("Youngster Joey", "Route 1"),
        row("Grunt A", "Verdant Cavern"),
        row("Rising Star Ian", "Route 3"),
        row("Island Kahuna Hala", "Iki Town"),
        row("Fisherman Hal", "Brooklet Hill"),
        row("Youngster Anthony", "Route 6"),
        row("Sightseer Mariah", "Wela Volcano Park"),
        row("Backpacker Kiana", "Route 8"),
        # The last Route 8 battle, filed under a neighbouring location.
        row("Golfer Maile", "Hano Grand Resort"),
        row("Worker Jeff", "Diglett's Cave"),
        row("Island Kahuna Olivia", "Ruins of Life"),
        row("Office Worker Jessica", "Mount Hokulani"),
        row("Team Skull Boss Guzma", "Malie Garden"),
        row("Fisherman Hisato", "Route 14"),
        row("Team Skull Admin Plumeria", "Route 15"),
        row("Grunt B", "Po Town"),
        row("Island Kahuna Nanu", "Ula'ula Grand Trial"),
        row("Island Kahuna Hapu", "Poni Grand Trial"),
        row("Veteran Harry", "Vast Poni Canyon"),
        row("Sightseer Jamie", "Poni Breaker Coast"),
        row("Punk Guy Adam", "Vast Poni Canyon"),
        row("Aether President Lusamine", "Ultra Space"),
        row("Pokemon Trainer Ryuki", "Vast Poni Canyon"),  # postgame revisit
        row("Totem Ilima", "Ilima's Trial"),
        row("Totem Ilima", "Ilima's Trial"),
        row("Totem Lana", "Lana's Trial"),
        row("Totem Kiawe", "Kiawe's Trial"),
        row("Totem Mallow", "Mallow's Trial"),
        row("Totem Sophocles", "Sophocle's Trial"),
        row("Totem Acerola", "Acerola's Trial"),
        row("Totem Kommo-o", "Kommo-o's Trial"),
    ]


def usum_rows():
    rows = [r for r in sm_rows() if r.trainer_name not in {
        "Island Kahuna Hapu", "Veteran Harry", "Sightseer Jamie", "Punk Guy Adam",
        "Aether President Lusamine", "Pokemon Trainer Ryuki",
    }]
    maile = names(rows).index("Golfer Maile")
    rows.insert(maile + 1, row("Black Belt Guy & Samuel", "Battle Tree"))
    story_end = names(rows).index("Totem Ilima")
    rows[story_end:story_end] = [
        row("Soliera 4", "Vast Poni Cavern"),
        row("Punk Girl Anna", "Poni Breaker Coast"),
        row("Grunt C", "Vast Poni Cavern"),
        # The source files these late canyon trainers under "Battle Tree".
        row("Black Belt Terry", "Battle Tree"),
        row("Veteran Eric", "Battle Tree"),
        row("!", "Battle Tree"),  # Necrozma, fought after the trial
        row("Captain Sophocles", "Mina's Trial"),
        row("Island Kahuna Hapu", "Poni Grand Trial"),
        row("Team Skull Gladion", "Mount Lanakila"),
    ]
    rows.append(row("Totem Mina", "Mina's Trial"))
    return rows


@pytest.mark.parametrize("pair, build", [("sm", sm_rows), ("usum", usum_rows)])
def test_checkpoints_come_out_in_gym_number_order(pair, build):
    before = build()
    assert not g7.checkpoints_ascend(before, pair)

    after = g7.place_totems(before, pair)
    assert g7.checkpoints_ascend(after, pair), g7.checkpoint_positions(after, pair)


@pytest.mark.parametrize("pair, build", [("sm", sm_rows), ("usum", usum_rows)])
def test_only_reorders(pair, build):
    before = build()
    after = g7.place_totems(before, pair)
    assert sorted(map(id, after)) == sorted(map(id, before))
    others = [r for r in before if not r.trainer_name.startswith("Totem ")]
    assert [r for r in after if not r.trainer_name.startswith("Totem ")] == others


@pytest.mark.parametrize("pair, build", [("sm", sm_rows), ("usum", usum_rows)])
def test_is_idempotent(pair, build):
    once = g7.place_totems(build(), pair)
    assert g7.place_totems(once, pair) == once


def test_each_totem_closes_its_own_area():
    out = names(g7.place_totems(sm_rows(), "sm"))

    def follows(totem, last_before, first_after):
        i = out.index(totem)
        assert out[i - 1] == last_before, (totem, out[i - 1])
        assert out[i + 1] == first_after, (totem, out[i + 1])

    follows("Totem Lana", "Fisherman Hal", "Youngster Anthony")
    # Mallow leads into Diglett's Cave, not straight into Olivia: the trainers
    # between the two are still ahead after the trial.
    follows("Totem Mallow", "Golfer Maile", "Worker Jeff")
    # Acerola's trial is on Route 14; Plumeria and Po Town come after it.
    follows("Totem Acerola", "Fisherman Hisato", "Team Skull Admin Plumeria")
    # SM clears Vast Poni Canyon after Hapu, and before Lusamine.
    follows("Totem Kommo-o", "Punk Guy Adam", "Aether President Lusamine")


def test_both_ilima_rows_stay_together_and_in_order():
    before = sm_rows()
    first, second = [r for r in before if r.trainer_name == "Totem Ilima"]
    out = g7.place_totems(before, "sm")
    i = out.index(first)
    assert out[i + 1] is second
    assert out[i - 1].trainer_name == "Grunt A"


def test_usum_mallow_follows_the_karate_family():
    out = names(g7.place_totems(usum_rows(), "usum"))
    assert out.index("Totem Mallow") == out.index("Black Belt Guy & Samuel") + 1
    assert out[out.index("Totem Mallow") + 1] == "Worker Jeff"


def test_usum_fights_kommo_o_and_mina_before_hapu():
    out = names(g7.place_totems(usum_rows(), "usum"))
    # After the canyon trainers the source mislabels, before Necrozma.
    assert out.index("Totem Kommo-o") == out.index("Veteran Eric") + 1
    assert out.index("!") == out.index("Totem Kommo-o") + 1
    assert out.index("Totem Mina") == out.index("Island Kahuna Hapu") - 1


def test_missing_anchor_raises_instead_of_appending():
    rows = [r for r in sm_rows() if r.location != "Route 14"]
    with pytest.raises(ValueError, match="Route 14"):
        g7.place_totems(rows, "sm")


def test_missing_totem_raises():
    rows = [r for r in sm_rows() if r.trainer_name != "Totem Kiawe"]
    with pytest.raises(ValueError, match="Totem Kiawe"):
        g7.place_totems(rows, "sm")


def test_a_trainer_anchor_must_be_unambiguous():
    rows = usum_rows()
    rows.insert(0, row("Veteran Eric", "Route 1"))
    with pytest.raises(ValueError, match="Veteran Eric"):
        g7.place_totems(rows, "usum")
