"""
Put each Gen 7 Totem battle where the player actually fights it.

battle_order for Sun/Moon and Ultra Sun/Ultra Moon comes from the source trainer
list, which keeps every Totem in one block at the very end, after the postgame.
The Bulbapedia walkthrough that the rest of the ordering is rebuilt from has no
Totem entries at all, so the reorder leaves them stranded there too. With the
trials sorting after everything, "what's left after trial N" is unanswerable:
only the four Kahuna grand trials can serve as progress checkpoints.

Each Totem is pinned to the end of the location block that leads into its
trial, in the ordering the database already holds. Every anchor is taken from
the Bulbapedia walkthrough wikitext: the Totem's own section, and the trainer
battles the walkthrough lists immediately before and after it.

                SM Part / USUM Part   before                 after
    Ilima       4 / 3   Verdant Cavern    Skull Grunt (cave)     Route 3
    Lana        8 / 8   Brooklet Hill     Route 5, Brooklet Hill Paniola Ranch / Route 6
    Kiawe       9 / 9   Wela Volcano Park Hiker David (Wela)     Route 8
    Mallow     10 / 10  Lush Jungle       Route 8 (Golfers,      Route 5 North (Caleb)
                                          Karate Family, Eileen)
    Sophocles  15 / 16  Hokulani Obs.     Mount Hokulani         Guzma, Malie Garden
    Acerola    17 / 18  Thrifty Megamart  Route 14               Plumeria, Route 15
    Kommo-o    23 / 24  Vast Poni Canyon  SM: canyon trainers    SM: Lusamine (Ultra Space)
                                          USUM: ...Heather, Eric, USUM: Necrozma
                                          Terry, Joshah
    Mina        - / 26  Seafolk Village   captain gauntlet       Hapu's grand trial

The USUM walkthrough Parts 22 onward were empty when scripts/_bulbapedia_cache
was built; Kommo-o and Mina were checked against the live pages. USUM stores
the late Vast Poni Canyon trainers (Terry, Joshah, Hiroshi, Heather, Eric) with
location "Battle Tree", so Kommo-o anchors on the last of them by name rather
than on a location block. Mallow likewise anchors on the last Route 8 trainer
the database has in story position: SM files Golfer Maile under "Hano Grand
Resort", and USUM files the Karate Family as "Black Belt Guy & Samuel" under
"Battle Tree". (Ace Trainer Eileen, and SM's Karate Family, sit in the
database's postgame block instead; no Totem placement can fix that.)

Pure functions over any row objects with .trainer_name and .location, so the
walkthrough reorder and the in-place migration share one definition.
"""
from __future__ import annotations

from typing import Sequence, TypeVar

T = TypeVar("T")

# ("after", location, n): just after the nth contiguous run of `location`.
# ("before_trainer", name): just before the only row with that trainer_name.
# ("after_trainer", name): just after the only row with that trainer_name.
_SHARED = {
    "Totem Ilima": ("after", "Verdant Cavern", 0),
    "Totem Lana": ("after", "Brooklet Hill", 0),
    "Totem Kiawe": ("after", "Wela Volcano Park", 0),
    "Totem Sophocles": ("after", "Mount Hokulani", 0),
    "Totem Acerola": ("after", "Route 14", 0),
}

ANCHORS = {
    "sm": {
        **_SHARED,
        "Totem Mallow": ("after_trainer", "Golfer Maile"),
        "Totem Kommo-o": ("after", "Vast Poni Canyon", 1),
    },
    "usum": {
        **_SHARED,
        "Totem Mallow": ("after_trainer", "Black Belt Guy & Samuel"),
        "Totem Kommo-o": ("after_trainer", "Veteran Eric"),
        "Totem Mina": ("before_trainer", "Island Kahuna Hapu"),
    },
}

# Trial and grand-trial battles in the order Gym.gym_number gives them.
CHECKPOINTS = {
    "sm": [
        "Totem Ilima", "Island Kahuna Hala", "Totem Lana", "Totem Kiawe",
        "Totem Mallow", "Island Kahuna Olivia", "Totem Sophocles",
        "Totem Acerola", "Island Kahuna Nanu", "Island Kahuna Hapu",
        "Totem Kommo-o",
    ],
    "usum": [
        "Totem Ilima", "Island Kahuna Hala", "Totem Lana", "Totem Kiawe",
        "Totem Mallow", "Island Kahuna Olivia", "Totem Sophocles",
        "Totem Acerola", "Island Kahuna Nanu", "Totem Kommo-o", "Totem Mina",
        "Island Kahuna Hapu",
    ],
}

# game_name -> pair. Paired versions share one set of rows.
PAIR_OF_GAME = {"sun": "sm", "moon": "sm", "ultra-sun": "usum", "ultra-moon": "usum"}


def _name(row) -> str:
    return (row.trainer_name or "").strip()


def _location(row) -> str:
    return (row.location or "").strip()


def _location_runs(rows: Sequence, location: str) -> list[tuple[int, int]]:
    """Half-open spans of each contiguous run of `location`."""
    runs: list[tuple[int, int]] = []
    start = None
    for i, row in enumerate(rows):
        if _location(row) == location:
            if start is None:
                start = i
        elif start is not None:
            runs.append((start, i))
            start = None
    if start is not None:
        runs.append((start, len(rows)))
    return runs


def _anchor_index(rows: Sequence, anchor: tuple) -> int:
    if anchor[0] == "after":
        _, location, occurrence = anchor
        runs = _location_runs(rows, location)
        if occurrence >= len(runs):
            raise ValueError(
                f"anchor {location!r} has {len(runs)} run(s); wanted run #{occurrence}"
            )
        return runs[occurrence][1]

    kind, trainer = anchor
    matches = [i for i, row in enumerate(rows) if _name(row) == trainer]
    if len(matches) != 1:
        raise ValueError(f"anchor trainer {trainer!r} matches {len(matches)} rows; need exactly 1")
    return matches[0] + 1 if kind == "after_trainer" else matches[0]


def place_totems(rows: Sequence[T], pair: str) -> list[T]:
    """
    Return `rows` with every Totem moved to its trial, everything else untouched.

    Idempotent: Totems are lifted out wherever they currently sit before being
    placed, so running it on already-corrected rows changes nothing. A missing
    anchor raises rather than falling back to the end of the list, since the
    end of the list is the defect being fixed. Where a pair has two rows for
    one Totem (Sun and Moon each face a different Ilima Totem), both land at
    the anchor in their existing relative order.
    """
    anchors = ANCHORS[pair]
    totems: dict[str, list[T]] = {}
    rest: list[T] = []
    for row in rows:
        if _name(row) in anchors:
            totems.setdefault(_name(row), []).append(row)
        else:
            rest.append(row)

    missing = set(anchors) - set(totems)
    if missing:
        raise ValueError(f"{pair}: no rows for {sorted(missing)}")

    # Anchors resolve against the list without any Totems, so one Totem's
    # placement can never shift another's anchor.
    positions = {name: _anchor_index(rest, anchors[name]) for name in anchors}

    out: list[T] = []
    by_position: dict[int, list[str]] = {}
    for name, index in positions.items():
        by_position.setdefault(index, []).append(name)
    sequence = CHECKPOINTS[pair]
    for index in range(len(rest) + 1):
        for name in sorted(by_position.get(index, []), key=sequence.index):
            out.extend(totems[name])
        if index < len(rest):
            out.append(rest[index])
    return out


def checkpoint_positions(rows: Sequence, pair: str) -> list[tuple[str, int]]:
    """Index of each checkpoint's first row, in checkpoint order."""
    first: dict[str, int] = {}
    for i, row in enumerate(rows):
        first.setdefault(_name(row), i)
    return [(name, first[name]) for name in CHECKPOINTS[pair] if name in first]


def checkpoints_ascend(rows: Sequence, pair: str) -> bool:
    positions = [p for _, p in checkpoint_positions(rows, pair)]
    return len(positions) == len(CHECKPOINTS[pair]) and positions == sorted(positions)
