from types import SimpleNamespace

import route
from src.backend.route_area_names import AREA_RENAMES, merge_encounters, renamed_area, renamed_parent


def enc(name, lo, hi, *methods):
    return [{"name": name}, {"min_level": lo}, {"max_level": hi}, {"game_name": "x"}, {"region_name": "r"},
            [{"method": m, "rates": {"default": 10}, "special": False, "special_condition": None} for m in methods]]


def test_unnamed_areas_take_their_walkthrough_names():
    assert renamed_area("reversal-mountain-unknown-area-48") == "reversal-mountain-outside"
    assert renamed_area("reversal-mountain-unknown-area-60") == "reversal-mountain-inside"
    assert renamed_area("reversal-mountain-b1f") == "reversal-mountain-b1f"
    assert renamed_parent("reversal-mountain-inside") == "reversal-mountain"
    # Areas folded into the location itself derive from nothing.
    assert renamed_area("reflection-cave-unknown-area-305") == "reflection-cave"
    assert renamed_parent("reflection-cave") is None


def test_no_unknown_names_survive_the_renames():
    assert not any("unknown" in new for new in AREA_RENAMES.values())


def test_merge_keeps_every_species_widest_levels_and_all_methods():
    a = [enc("woobat", 37, 40, "walk"), enc("boldore", 37, 39, "walk")]
    b = [enc("woobat", 39, 42, "walk", "cave-spots"), enc("terrakion", 42, 42, "static")]
    merged = {e[0]["name"]: e for e in merge_encounters(a, b)}
    assert set(merged) == {"woobat", "boldore", "terrakion"}
    assert merged["woobat"][1]["min_level"] == 37 and merged["woobat"][2]["max_level"] == 42
    assert [m["method"] for m in merged["woobat"][5]] == ["walk", "cave-spots"]


def test_merge_leaves_inputs_untouched():
    a = [enc("woobat", 37, 40, "walk")]
    merge_encounters(a, [enc("woobat", 30, 45, "surf")])
    assert a[0][1]["min_level"] == 37 and len(a[0][5]) == 1


class _FakeQuery:
    def __init__(self, row):
        self.row = row

    def filter(self, *_):
        return self

    def first(self):
        return self.row


class _FakeSession:
    def __init__(self, row):
        self.row = row
        self.commits = 0

    def query(self, _model):
        return _FakeQuery(self.row)

    def commit(self):
        self.commits += 1


def test_renamed_area_merges_into_existing_row():
    row = SimpleNamespace(data=[enc("woobat", 37, 40, "walk")])
    db = _FakeSession(row)
    inserted = route._store_route_encounters(
        "reversal-mountain-unknown-area-49", "black-2",
        [enc("boldore", 38, 40, "walk")], db=db, version_id=1, region_id=1,
    )
    assert inserted is False
    assert [e[0]["name"] for e in row.data] == ["woobat", "boldore"]
    assert db.commits == 1
