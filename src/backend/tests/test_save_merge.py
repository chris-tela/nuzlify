"""Identity keys and the re-import merge plan."""
from __future__ import annotations

import pytest

from api.save_identity import is_low_confidence, save_key
from api.save_merge import BLOCKED_MESSAGE, ExistingRow, IncomingMon, apply_known_routes, out_of_party, plan_merge
from pokesave.models import EVs, IVs, Pokemon

PROGRESS = {"badge_count": 3, "tid": 12345, "sid": 54321}


def _preview(name, status="Party", caught_on=None, **extra):
    return {"name": name, "poke_id": 1, "nickname": None, "level": 10, "status": status,
            "caught_on": caught_on, **extra}


def _row(id, key, name="zubat", status="Party", caught_on=None, route_source=None):
    return ExistingRow(id=id, save_key=key, name=name, status=status, caught_on=caught_on,
                       route_source=route_source)


def _merge(existing, incoming, prev=PROGRESS, new=PROGRESS):
    return plan_merge(existing, incoming, prev, new)


def _mon(species_id, *, pid=None, ec=None, ot_id=12345, ot_sid=54321, dvs=(10, 9, 8, 7), egg=False):
    atk, df, spe, spc = dvs
    return Pokemon(species="x", species_id=species_id, level=5, moves=[], ot_name="RED", ot_id=ot_id,
                   evs=EVs(hp=0, attack=0, defense=0, speed=0, sp_attack=0, sp_defense=0),
                   ivs=IVs(hp=0, attack=atk, defense=df, speed=spe, sp_attack=spc, sp_defense=spc),
                   pid=pid, encryption_constant=ec, ot_sid=ot_sid, is_egg=egg)


# save_key

def test_save_key_formats():
    assert save_key(6, _mon(25, pid=1, ec=0xBADF00D)) == "ec:0badf00d:12345:54321"
    assert save_key(4, _mon(25, pid=0xCAFEBABE)) == "pid:cafebabe:12345:54321"
    assert save_key(2, _mon(25, ot_sid=None)) == "lc:dv:a987:12345:172"  # Pikachu -> Pichu family


def test_unhatched_egg_keeps_its_key_when_it_hatches():
    assert save_key(4, _mon(175, pid=7, egg=True)) == save_key(4, _mon(176, pid=7))
    assert save_key(2, _mon(175, egg=True)) == save_key(2, _mon(175))


def test_gen12_key_is_low_confidence_and_survives_evolution():
    pichu, raichu = save_key(1, _mon(172)), save_key(1, _mon(26))
    assert pichu == raichu and is_low_confidence(pichu)
    assert not is_low_confidence(save_key(3, _mon(25, pid=1)))


def test_save_key_differs_by_trainer():
    assert save_key(5, _mon(25, pid=1)) != save_key(5, _mon(25, pid=1, ot_id=1))


@pytest.mark.savegen
@pytest.mark.parametrize("version,template", [
    ("B2", None),
    pytest.param("X", "gen6_x_zapdos-file.sav", marks=pytest.mark.fixtures),  # L14: blank X won't reload
])
def test_save_key_stable_across_evolution(tmp_path, request, version, template):
    """The same PID/EC parsed as Pikachu and as Raichu gives the same key."""
    from tests import app_parse, savegen
    from tests.savegen import MonSpec

    keys = []
    for species in (25, 26):
        if template:
            sav = savegen.from_template(request.getfixturevalue("fixture_save")(template))
        else:
            sav = savegen.blank(version)
        sav.add_party(MonSpec(species=species, level=30, pid=0xCAFEBABE, ec=0x0BADF00D))
        sav.export(tmp_path / f"{species}.sav")
        parsed = app_parse.parse(tmp_path / f"{species}.sav")
        keys.append(save_key(parsed.generation, parsed.party[0]))
    assert keys[0] is not None and keys[0] == keys[1]


@pytest.mark.savegen
def test_gen2_key_stable_across_evolution(tmp_path):
    from tests import app_parse, savegen
    from tests.savegen import MonSpec

    keys = []
    for species in (172, 26):
        sav = savegen.blank("C")
        sav.add_party(MonSpec(species=19, level=2))  # PKHeX can't reload an empty Gen 2 party
        pk = sav.build_pkm(MonSpec(species=species, level=20))
        pk.IV_ATK, pk.IV_DEF, pk.IV_SPE, pk.IV_SPA = 12, 5, 9, 3
        pk.RefreshChecksum()
        sav.raw.SetBoxSlotAtIndex(pk, 0, 0)
        sav.export(tmp_path / f"{species}.sav")
        parsed = app_parse.parse(tmp_path / f"{species}.sav")
        keys.append(save_key(parsed.generation, parsed.boxes[next(iter(parsed.boxes))][0]))
    assert keys[0] == keys[1] and keys[0].startswith("lc:dv:c593:")


# plan_merge

def test_merge_matches_on_save_key_not_species():
    # The row was a Zubat; the save now has a Golbat with the same key.
    plan = _merge([_row(1, "pid:a")], [IncomingMon("pid:a", _preview("golbat", level=22))])
    assert plan.update == [(1, {"name": "golbat", "poke_id": 1, "nickname": None, "level": 22,
                                "status": "Party"})]
    assert plan.create == [] and plan.missing == []


def test_merge_keeps_same_species_distinct():
    existing = [_row(1, "pid:a", caught_on="route-1", route_source="save"),
                _row(2, "pid:b", caught_on="route-2", route_source="save")]
    incoming = [IncomingMon("pid:b", _preview("zubat", caught_on="route-2")),
                IncomingMon("pid:a", _preview("zubat", caught_on="route-1")),
                IncomingMon("pid:c", _preview("zubat", caught_on="route-3"))]
    plan = _merge(existing, incoming)
    assert {i: c["caught_on"] for i, c in plan.update} == {1: "route-1", 2: "route-2"}
    assert [p["caught_on"] for p in plan.create] == ["route-3"]


def test_merge_never_deletes_missing():
    plan = _merge([_row(1, "pid:a"), _row(2, "pid:b")], [IncomingMon("pid:a", _preview("zubat"))])
    assert plan.missing == [2]
    assert [i for i, _ in plan.update] == [1]


def test_missing_fainted_row_is_not_reported():
    plan = _merge([_row(1, "pid:a", status="Fainted")], [])
    assert plan.missing == [] and plan.untouched == [1]


@pytest.mark.parametrize("status", ["Fainted", "Unknown"])
def test_merge_preserves_fainted_status(status):
    plan = _merge([_row(1, "pid:a", status=status)], [IncomingMon("pid:a", _preview("zubat", status="Stored"))])
    (row_id, changes), = plan.update
    assert "status" not in changes


def test_merge_updates_party_to_stored():
    plan = _merge([_row(1, "pid:a", status="Party")], [IncomingMon("pid:a", _preview("zubat", status="Stored"))])
    assert plan.update[0][1]["status"] == "Stored"


def test_merge_keeps_user_route_override():
    row = _row(1, "pid:a", caught_on="mt-moon-b1f", route_source="user")
    plan = _merge([row], [IncomingMon("pid:a", _preview("zubat", caught_on="mt-moon-1f",
                                                       met_location_id=59, origin_kind="wild"))])
    changes = plan.update[0][1]
    assert not {"caught_on", "met_location_id", "origin_kind", "route_source"} & changes.keys()


def test_merge_updates_save_route_and_marks_source():
    row = _row(1, "pid:a", caught_on="mt-moon-1f", route_source="save")
    plan = _merge([row], [IncomingMon("pid:a", _preview("zubat", caught_on="mt-moon-b1f",
                                                       met_location_id=59, origin_kind="wild"))])
    changes = plan.update[0][1]
    assert (changes["caught_on"], changes["met_location_id"], changes["route_source"]) == ("mt-moon-b1f", 59, "save")


def test_merge_never_erases_route_with_missing_suggestion():
    row = _row(1, "pid:a", caught_on="mt-moon-1f", route_source="save")
    plan = _merge([row], [IncomingMon("pid:a", _preview("zubat", caught_on=None))])
    assert "caught_on" not in plan.update[0][1]


def test_merge_leaves_manual_rows_untouched():
    plan = _merge([_row(1, None, name="pikachu")], [IncomingMon("pid:a", _preview("pikachu"))])
    assert plan.untouched == [1]
    assert plan.update == [] and len(plan.create) == 1


def test_merge_gen2_unique_key_applies_without_asking():
    key = "lc:dv:a987:12345:41"
    plan = _merge([_row(1, key)], [IncomingMon(key, _preview("golbat"))])
    assert plan.low_confidence == []
    assert [i for i, _ in plan.update] == [1]
    assert plan.update[0][1]["name"] == "golbat"


def test_merge_gen2_level_drop_asks():
    # A lower level can't be the same Pokémon: a DV look-alike, so ask.
    key = "lc:dv:a987:12345:41"
    row = ExistingRow(id=1, save_key=key, name="golbat", status="Party", level=30)
    plan = _merge([row], [IncomingMon(key, _preview("zubat", level=8))])
    assert [i for i, _ in plan.low_confidence] == [1]


def test_unchanged_duplicates_pair_by_position_without_asking():
    # Five Magmar with one key, re-imported unchanged: each keeps its own row.
    key = "lc:dv:0000:1:126"
    rows = [ExistingRow(id=i, save_key=key, name="magmar", status="Stored", level=41,
                        save_storage="box", save_box=0, save_slot=i) for i in range(5)]
    mons = [IncomingMon(key, _preview("magmar", level=41, save_storage="box", save_box=0, save_slot=i))
            for i in reversed(range(5))]
    plan = _merge(rows, mons)
    assert plan.low_confidence == [] and plan.create == [] and plan.missing == []
    # Each row is paired with the Magmar in its own slot.
    assert sorted((i, c["save_slot"]) for i, c in plan.update) == [(i, i) for i in range(5)]


def test_moved_duplicates_ask():
    key = "lc:dv:0000:1:126"
    rows = [ExistingRow(id=i, save_key=key, name="magmar", status="Stored", level=41,
                        save_storage="box", save_box=0, save_slot=i) for i in range(2)]
    mons = [IncomingMon(key, _preview("magmar", level=41, save_storage="box", save_box=1, save_slot=i))
            for i in range(2)]
    plan = _merge(rows, mons)
    assert sorted(i for i, _ in plan.low_confidence) == [0, 1]


def test_duplicate_keys_go_to_low_confidence():
    # Two identical static encounters in Gen 2: pair them, but ask.
    key = "lc:dv:0000:1:144"
    plan = _merge([_row(1, key)], [IncomingMon(key, _preview("articuno")), IncomingMon(key, _preview("articuno"))])
    assert [i for i, _ in plan.low_confidence] == [1]
    assert len(plan.create) == 1


def test_duplicate_pid_keys_are_not_auto_applied():
    plan = _merge([_row(1, "pid:a"), _row(2, "pid:a")], [IncomingMon("pid:a", _preview("zubat"))])
    assert plan.update == []
    assert [i for i, _ in plan.low_confidence] == [1]
    assert plan.missing == [2]


def test_incoming_without_key_is_created():
    plan = _merge([], [IncomingMon(None, _preview("egg"))])
    assert plan.create == [_preview("egg")]


@pytest.mark.parametrize("new", [
    {**PROGRESS, "badge_count": 2},
    {**PROGRESS, "tid": 1},
    {**PROGRESS, "sid": 1},
])
def test_merge_rejects_regressed_save(new):
    plan = _merge([_row(1, "pid:a")], [IncomingMon("pid:a", _preview("zubat"))], new=new)
    assert plan.blocked_reason == BLOCKED_MESSAGE
    assert (plan.update, plan.create, plan.missing, plan.low_confidence) == ([], [], [], [])


def test_merge_allows_more_badges_and_first_import():
    assert _merge([], [], new={**PROGRESS, "badge_count": 4}).blocked_reason is None
    assert _merge([], [], prev={}).blocked_reason is None
    # Gen 1/2 have no SID: a missing value isn't a change.
    assert _merge([], [], new={**PROGRESS, "sid": None}).blocked_reason is None


# What an update does with rows the save no longer has / already placed

def test_party_row_missing_from_save_leaves_party():
    # The save's party is the truth: a party Pokémon it no longer has (died,
    # released, traded) can't stay in the party, or a few updates overfill it.
    rows = [_row(1, "pid:a", status="Party"), _row(2, "pid:b", status="Stored"),
            _row(3, "pid:c", status="Fainted"), _row(4, "pid:d", status="Party")]
    plan = _merge(rows, [IncomingMon("pid:d", _preview("zubat"))])
    assert plan.missing == [1, 2]
    assert out_of_party(rows, plan.missing) == [1]


def test_known_route_is_not_asked_again():
    # Gen 1 saves have no catch location: the first import asked the user.
    # An update must reuse that answer instead of asking again.
    pokemon = [
        {"save_key": "lc:dv:1:2:3", "caught_on": None,
         "route_suggestion": {"kind": "candidates", "slugs": ["kanto-route-1", "kanto-route-2"], "chosen": None}},
        {"save_key": "lc:dv:9:2:3", "caught_on": None,
         "route_suggestion": {"kind": "candidates", "slugs": ["kanto-route-1"], "chosen": "kanto-route-1"}},
    ]
    rows = [_row(1, "lc:dv:1:2:3", caught_on="kanto-route-2", route_source="user"),
            _row(2, "lc:dv:5:2:3", caught_on="viridian-forest", route_source="user")]
    apply_known_routes(pokemon, rows)
    assert pokemon[0]["caught_on"] == "kanto-route-2"
    assert pokemon[0]["route_suggestion"] == {"kind": "exact", "slugs": ["kanto-route-2"],
                                              "chosen": "kanto-route-2", "gift_label": None}
    # A Pokémon the run doesn't have yet is still asked about.
    assert pokemon[1]["route_suggestion"]["kind"] == "candidates"
