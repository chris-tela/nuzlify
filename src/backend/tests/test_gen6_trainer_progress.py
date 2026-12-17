"""X/Y and ORAS routes reached, from beaten trainers.

Trainer-defeated flags sit at 0x6CC + trainer ID. There is no decomp; the
table comes from FlagsEditorEX's flag labels (scripts/gen_trainer_routes.py),
which name about 40% of the trainers. So the table is partial, and the import
screen shows how many trainers were beaten, never "x of y" or "all".

Checks on the numbering:
  - FlagsEditorEX puts TRID_NULL (trainer 0) at 0x6CC.
  - A Project Pokémon forum post gives ORAS Youngster Calvin (Route 102) as
    flag 1747 = 0x6CC + 7, matching the plugin.
  - On nine real post-game X/Y/ORAS saves, base 0x6CC finds more beaten
    labelled trainers than 0x6CB or 0x6CD on every save.
"""
from __future__ import annotations

import pytest

import utils
from api.route_crosswalk import load_crosswalk
from api.route_progress_inference import infer_routes
from api.trainer_routes import table_is_partial, trainer_slugs
from pokesave.progress import TRAINER_FLAG_BASE, defeated_trainer_ids
from tests import app_parse, savegen

BASE = 0x6CC
XY = set(utils.get_region_locations_ordered("X_Y_LOCATIONS_ORDERED", "kalos"))
ORAS = set(utils.get_region_locations_ordered("OMEGA_RUBY_ALPHA_SAPPHIRE_LOCATIONS_ORDERED", "hoenn"))

# FlagsEditorEX flags_gen6xy_en / flags_gen6oras_en, flag - 0x6CC.
XY_YOUNGSTER_AIDAN = 1      # 0x6CD, Route 12
XY_LASS_LISE = 3            # 0x6CF, Santalune Forest
ORAS_YOUNGSTER_CALVIN = 7   # 0x6D3 = 1747, Route 102


def test_gen6_games_use_base_0x6cc():
    for game in ("Pokemon X", "Pokemon Y", "Pokemon Omega Ruby", "Pokemon Alpha Sapphire"):
        assert TRAINER_FLAG_BASE[game] == BASE


def test_trainers_land_on_their_routes():
    xy, oras = trainer_slugs("x-y"), trainer_slugs("omega-ruby-alpha-sapphire")
    assert xy[XY_YOUNGSTER_AIDAN] == "kalos-route-12"
    assert xy[XY_LASS_LISE] == "santalune-forest"
    assert oras[ORAS_YOUNGSTER_CALVIN] == "hoenn-route-102"
    # Gyms are their own route; floors and sub-areas fold onto their place.
    assert "lumiose-gym" in xy.values() and "frost-cavern" in xy.values()
    assert "hoenn-route-111" in oras.values()     # "Desert"
    assert "sootopolis-gym" in oras.values()


def test_every_slug_is_an_app_route_and_the_tables_are_partial():
    assert set(trainer_slugs("x-y").values()) <= XY
    assert set(trainer_slugs("omega-ruby-alpha-sapphire").values()) <= ORAS
    assert table_is_partial("x-y") and table_is_partial("omega-ruby-alpha-sapphire")
    assert not table_is_partial("gold-silver")


@pytest.mark.savegen
@pytest.mark.fixtures
def test_x_save_reaches_routes_without_a_total(tmp_path, fixture_save):
    sav = savegen.from_template(fixture_save("gen6_x_zapdos-file.sav"))
    for t in trainer_slugs("x-y"):
        sav.set_flag(BASE + t, False)
    sav.set_flag(BASE + XY_YOUNGSTER_AIDAN)
    sav.set_flag(BASE + XY_LASS_LISE)
    sav.export(tmp_path / "x.sav")

    save = app_parse.parse(tmp_path / "x.sav")
    assert {XY_YOUNGSTER_AIDAN, XY_LASS_LISE} <= defeated_trainer_ids(save)
    routes = {r.slug: r for r in infer_routes(save, "x-y", load_crosswalk("x-y"))}
    assert set(routes) == {"kalos-route-12", "santalune-forest"}
    assert all(r.partial and not r.cleared and r.defeated == 1 for r in routes.values())
