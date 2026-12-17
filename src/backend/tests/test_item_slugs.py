"""Save item names become the app's item slugs (PokeAPI identifiers).

Save import used to lower-and-hyphenate display names, so "King's Rock" was
stored as "king's-rock" and "Exp. Share" as "exp.-share". Neither matched the
item table or the sprite files ("kings-rock", "exp-share"), so those Pokemon
showed no item sprite or description.
"""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from api.item_slugs import RENAMES, item_slug
from api.save_import import _cleanse_pokemon
from pokesave.data.items import GEN3_ITEMS, GEN4_ITEMS, GEN5_ITEMS, GEN6_ITEMS, GEN7_ITEMS
from pokesave.models import EVs, IVs, Pokemon

ROOT = Path(__file__).resolve().parents[3]
SPRITES = ROOT / "src" / "backend" / "assets" / "sprites" / "items"
ADDED = ROOT / "scripts" / "data" / "missing_items.json"


@pytest.mark.parametrize("name,slug", [
    ("King's Rock", "kings-rock"),
    ("Exp. Share", "exp-share"),
    ("Guard Spec.", "guard-spec"),
    ("X Sp. Def", "x-sp-def"),
    ("S.S. Ticket", "ss-ticket"),
    ("Pretty Feather", "pretty-wing"),
    ("Leek", "stick"),
    ("Upgrade", "up-grade"),
    ("Moo-Moo Milk", "moomoo-milk"),
    ("Parlyz Heal", "paralyze-heal"),
    ("Ilima's Normalium Z", "ilimas-normalium-z"),
    ("Leftovers", "leftovers"),
    ("Item #523", "item-#523"),
])
def test_item_slug(name, slug):
    assert item_slug(name) == slug


def test_empty_names_are_none():
    assert item_slug(None) is None and item_slug("  ") is None


def test_slugs_have_no_punctuation():
    for table in (GEN3_ITEMS, GEN4_ITEMS, GEN5_ITEMS, GEN6_ITEMS, GEN7_ITEMS):
        for name in table.values():
            s = item_slug(name)
            assert s and not any(c in s for c in "'. ") or s.startswith("item-#"), (name, s)


def test_renames_target_slugs_are_final():
    assert all(item_slug(v) == v for v in RENAMES.values())


def test_save_import_stores_the_slug():
    mon = Pokemon(
        species="Slowpoke", species_id=79, level=20, moves=[], ot_name="T", ot_id=1,
        evs=EVs(hp=0, attack=0, defense=0, speed=0, sp_attack=0, sp_defense=0),
        ivs=IVs(hp=0, attack=0, defense=0, speed=0, sp_attack=0, sp_defense=0),
        held_item="King's Rock",
    )
    assert _cleanse_pokemon(mon)["held_item"] == "kings-rock"


def test_added_items_have_sprites_and_final_slugs():
    rows = json.loads(ADDED.read_text(encoding="utf-8"))
    assert len(rows) == len({r["name"] for r in rows}) == len({r["id"] for r in rows})
    for r in rows:
        assert item_slug(r["name"]) == r["name"]
        assert r["sprite"] and (SPRITES / r["sprite"]).is_file(), r["name"]
