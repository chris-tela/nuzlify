"""Origin classification, one case per rule, on generated saves."""
import pytest

from pokesave.origin import OriginKind, classify_origin
from tests import app_parse, savegen
from tests.savegen import MonSpec


def _classify(tmp_path, sav, spec, version_override=None):
    sav.add_party(spec)
    if version_override is not None:
        pk = sav.raw.GetPartySlotAtIndex(0)
        pk.Version = getattr(savegen.load_pkhex().GameVersion, version_override)
        pk.RefreshChecksum()
        sav.raw.SetPartySlotAtIndex(pk, 0)
    if sav.generation <= 2:
        sav.add_box(MonSpec(species=19, level=2), box=0, slot=0)
    sav.export(tmp_path / "s.sav")
    save = app_parse.parse(tmp_path / "s.sav")
    return classify_origin(save.generation, save.game, save.party[0], save.trainer)


E = "gen3_emerald_save.sav"
HG = "gen4_heartgold_heart-gold-tid-53135-hg.sav"


@pytest.mark.savegen
def test_gen1_is_unknown(tmp_path):
    assert _classify(tmp_path, savegen.blank("RD"), MonSpec(species=16, level=3)) == OriginKind.UNKNOWN


@pytest.mark.savegen
@pytest.mark.parametrize(
    "spec,kind",
    [
        (MonSpec(species=161, level=3, met_location=2), OriginKind.WILD),
        (MonSpec(species=172, level=5, met_location=16, met_level=1), OriginKind.EGG),
        (MonSpec(species=95, level=10, met_location=126), OriginKind.NPC_TRADE),
        (MonSpec(species=151, level=5, met_location=127), OriginKind.EVENT),
        (MonSpec(species=161, level=3, met_location=0, met_level=0), OriginKind.UNKNOWN),
    ],
    ids=["wild", "egg", "npc-trade", "event", "no-caught-data"],
)
def test_crystal(tmp_path, spec, kind):
    assert _classify(tmp_path, savegen.blank("C"), spec) == kind


@pytest.mark.savegen
@pytest.mark.fixtures
@pytest.mark.parametrize(
    "spec,override,kind",
    [
        (MonSpec(species=261, level=2, met_location=0x10), None, OriginKind.WILD),
        (MonSpec(species=360, level=5, met_location=0x20, met_level=0), None, OriginKind.EGG),
        (MonSpec(species=296, level=5, met_location=254), None, OriginKind.NPC_TRADE),
        (MonSpec(species=151, level=10, met_location=255), None, OriginKind.EVENT),
        (MonSpec(species=261, level=2, met_location=0x10, ot_is_player=False), None, OriginKind.TRADED_IN),
        (MonSpec(species=16, level=3, met_location=0x65), "FR", OriginKind.TRADED_IN),
        (MonSpec(species=25, level=5, met_location=0x10, is_egg=True), None, OriginKind.UNHATCHED_EGG),
    ],
    ids=["wild", "egg", "npc-trade", "event", "other-ot", "other-game", "unhatched"],
)
def test_emerald(tmp_path, fixture_save, spec, override, kind):
    assert _classify(tmp_path, savegen.from_template(fixture_save(E)), spec, override) == kind


@pytest.mark.savegen
@pytest.mark.fixtures
@pytest.mark.parametrize(
    "spec,override,kind",
    [
        (MonSpec(species=161, level=3, met_location=177), None, OriginKind.WILD),
        (MonSpec(species=172, level=1, met_location=182, egg_location=2000), None, OriginKind.EGG),
        (MonSpec(species=95, level=10, met_location=2001), None, OriginKind.NPC_TRADE),
        (MonSpec(species=151, level=10, met_location=3001), None, OriginKind.EVENT),
        (MonSpec(species=261, level=20, met_location=55), "E", OriginKind.TRANSFER),
    ],
    ids=["wild", "egg", "npc-trade", "event", "pal-park"],
)
def test_heartgold(tmp_path, fixture_save, spec, override, kind):
    assert _classify(tmp_path, savegen.from_template(fixture_save(HG)), spec, override) == kind


@pytest.mark.savegen
@pytest.mark.parametrize(
    "spec,override,kind",
    [
        (MonSpec(species=504, level=3, met_location=124), None, OriginKind.WILD),
        (MonSpec(species=504, level=1, met_location=64, egg_location=60002), None, OriginKind.EGG),
        (MonSpec(species=504, level=10, met_location=30002), None, OriginKind.NPC_TRADE),
        (MonSpec(species=151, level=10, met_location=40001), None, OriginKind.EVENT),
        (MonSpec(species=161, level=20, met_location=30001), "HG", OriginKind.TRANSFER),
    ],
    ids=["wild", "egg", "npc-trade", "event", "poke-transfer"],
)
def test_black2(tmp_path, spec, override, kind):
    assert _classify(tmp_path, savegen.blank("B2"), spec, override) == kind


@pytest.mark.savegen
@pytest.mark.fixtures
@pytest.mark.parametrize(
    "spec,override,kind",
    [
        (MonSpec(species=661, level=3, met_location=12), None, OriginKind.WILD),
        (MonSpec(species=1, level=1, met_location=38, egg_location=60002), None, OriginKind.EGG),
        (MonSpec(species=25, level=10, met_location=30001), None, OriginKind.NPC_TRADE),
        (MonSpec(species=504, level=20, met_location=124), "B2", OriginKind.TRANSFER),
    ],
    ids=["wild", "hatched-egg", "npc-trade", "from-gen5"],
)
def test_x(tmp_path, fixture_save, spec, override, kind):
    assert _classify(tmp_path, savegen.from_template(fixture_save("gen6_x_zapdos-file.sav")), spec, override) == kind
