"""Turn a save file's item name into the app's item slug.

The app names items by PokeAPI identifier ("kings-rock", "exp-share",
"pretty-wing"): the item table, the sprite files and trainer data all use it.
Save parsers give display names ("King's Rock", "Exp. Share", "Pretty
Feather"), so a plain lower-and-hyphenate produced "king's-rock" and missed.

RENAMES lists the display names whose PokeAPI identifier is an older or
different name. It was built by comparing every Gen 2-7 save table entry with
the PokeAPI identifier for the same game index (PokeAPI item_game_indices.csv
and items.csv @ fb1605aac09064bb34a12a8b790c2b800b4d0550).

Gen 2's own items (Bitter Berry, Pink Bow, PSNCureBerry...) are left alone:
PokeAPI files them under their Gen 3 successors, but the damage calc's Gen 2
data knows them by their Gen 2 names.
"""
from __future__ import annotations

import re

RENAMES = {
    # PokeAPI keeps the Gen 5 "Wing" names; PKHeX uses today's "Feather".
    "health-feather": "health-wing", "muscle-feather": "muscle-wing",
    "resist-feather": "resist-wing", "genius-feather": "genius-wing",
    "clever-feather": "clever-wing", "swift-feather": "swift-wing",
    "pretty-feather": "pretty-wing", "lunar-feather": "lunar-wing",
    "silver-feather": "silver-wing", "rainbow-feather": "rainbow-wing",
    "leek": "stick",
    "upgrade": "up-grade",
    "parlyz-heal": "paralyze-heal",
    "moo-moo-milk": "moomoo-milk",
    "x-defend": "x-defense",
    "x-special": "x-sp-atk",
    "guidebook": "journal",
    "sticker-case": "seal-case",
    "sticker-bag": "seal-bag",
    "secret-medicine": "secret-potion",
    "pokemon-box-link": "pokemon-box",
    "adventure-guide": "adventure-rules",
    "bike": "bicycle",
}


def item_slug(name: str | None) -> str | None:
    """'King's Rock' -> 'kings-rock', 'Exp. Share' -> 'exp-share', 'Pretty Feather' -> 'pretty-wing'.

    Placeholders for unknown IDs ("Item #523") keep their old "item-#523" form.
    """
    if not name or not name.strip():
        return None
    s = name.strip().lower().replace(" ", "-")
    if s.startswith("item-#"):
        return s
    s = re.sub(r"['’.]", "", s)
    s = re.sub(r"-{2,}", "-", s).strip("-")
    return RENAMES.get(s, s)
