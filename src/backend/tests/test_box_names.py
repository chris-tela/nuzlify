"""The players' own box names are read.

The oracle test compares every fixture's box names with PKHeX; these pin a
few real examples. (PKHeX's SetBoxName takes a span, which pythonnet can't
pass, so names can't be written into generated saves.)
"""
import pytest

from tests import app_parse


@pytest.mark.fixtures
@pytest.mark.parametrize(
    "fixture,box,name",
    [
        ("gen6_y_tid-43215.sav", 4, "Stupid Methods"),
        ("gen6_alpha-sapphire_tid-28799.sav", 0, "Shinies"),
    ],
)
def test_custom_box_names(fixture_save, fixture, box, name):
    names = app_parse.parse(fixture_save(fixture)).box_names
    assert name in names.values(), names


@pytest.mark.fixtures
def test_gen1_boxes_are_numbered(fixture_save):
    names = app_parse.parse(fixture_save("gen1_red_save.sav")).box_names
    assert names == {i: f"Box {i + 1}" for i in range(12)}
