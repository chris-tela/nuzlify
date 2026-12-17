"""The locations_ordered moves shared by fix_location_order_local_db.py and
migrate_location_order_to_prod.py. Pure list functions: no database access.

Citations for each move are in fix_location_order_local_db.py's docstring.
Each fix checks the starting state, raises SystemExit on anything unexpected,
and returns without change when the list is already fixed.
"""
from __future__ import annotations

SEA = ["hoenn-route-105", "hoenn-route-107", "hoenn-route-108"]


def nth(lst: list[str], item: str, n: int) -> int:
    """Index of the n-th (0-based) occurrence of item."""
    hits = [i for i, x in enumerate(lst) if x == item]
    if len(hits) <= n:
        raise SystemExit(f"expected occurrence {n} of {item!r}, found {len(hits)}")
    return hits[n]


def move_after(lst: list[str], item: str, src_occ: int, anchor: str, anchor_occ: int) -> None:
    lst.pop(nth(lst, item, src_occ))
    lst.insert(nth(lst, anchor, anchor_occ) + 1, item)


def fix_route_22(lst: list[str]) -> None:
    if lst[nth(lst, "pallet-town", 1) + 1:][:1] == ["kanto-route-22"]:
        return
    if lst.count("kanto-route-22") != 1:
        raise SystemExit("expected exactly one kanto-route-22")
    move_after(lst, "kanto-route-22", 0, "pallet-town", 1)


def fix_whirl_islands(lst: list[str]) -> None:
    if lst[nth(lst, "mahogany-gym", 0) + 1:][:1] == ["whirl-islands"]:
        return
    if lst.count("whirl-islands") != 1 or lst.index("whirl-islands") < lst.index("mahogany-gym"):
        raise SystemExit("expected one whirl-islands, after mahogany-gym")
    move_after(lst, "whirl-islands", 0, "mahogany-gym", 0)


def fix_sea_routes(lst: list[str], drop_early: bool) -> None:
    gym = nth(lst, "petalburg-gym", 0)
    early = [r for r in SEA if r in lst[:gym]]
    if not early:
        return
    if early != SEA:
        raise SystemExit(f"expected all of {SEA} before petalburg-gym, found {early}")
    if drop_early:  # Emerald: the same three already follow Petalburg Gym
        if lst[gym + 1:gym + 5] != ["hoenn-route-115"] + SEA:
            raise SystemExit(f"expected route 115 and {SEA} after petalburg-gym, found {lst[gym + 1:gym + 5]}")
        for r in SEA:
            lst.pop(lst.index(r))
        return
    for r in SEA:
        lst.pop(lst.index(r))
    at = nth(lst, "petalburg-gym", 0) + 1
    lst[at:at] = SEA


def fix_route_120(lst: list[str]) -> None:
    gym, city = nth(lst, "fortree-gym", 0), nth(lst, "fortree-city", 0)
    route = nth(lst, "hoenn-route-120", 0)
    if city < route < gym:
        return
    if route != gym + 1:
        raise SystemExit(f"expected hoenn-route-120 right after fortree-gym, found it at {route} (gym {gym})")
    lst.pop(route)
    lst.insert(nth(lst, "fortree-gym", 0), "hoenn-route-120")


def fix_emerald_gyms(lst: list[str]) -> None:
    if "mossdeep-gym" not in lst:
        lst.insert(nth(lst, "mossdeep-city", 0) + 1, "mossdeep-gym")
    if "sootopolis-gym" not in lst:
        lst.insert(nth(lst, "sootopolis-city", 1) + 1, "sootopolis-gym")


FIXES = {
    "red": [fix_route_22], "blue": [fix_route_22], "yellow": [fix_route_22],
    "firered": [fix_route_22], "leafgreen": [fix_route_22],
    "gold": [fix_whirl_islands], "silver": [fix_whirl_islands], "crystal": [fix_whirl_islands],
    "ruby": [lambda l: fix_sea_routes(l, False), fix_route_120],
    "sapphire": [lambda l: fix_sea_routes(l, False), fix_route_120],
    "emerald": [lambda l: fix_sea_routes(l, True), fix_emerald_gyms],
    "omega-ruby": [lambda l: fix_sea_routes(l, False), fix_route_120],
    "alpha-sapphire": [lambda l: fix_sea_routes(l, False), fix_route_120],
}


def planned(name: str, before: list[str]) -> list[str]:
    """The fixed copy of one version's list (the input is not modified)."""
    after = list(before)
    for fix in FIXES[name]:
        fix(after)
    allowed_new = {"emerald": {"mossdeep-gym", "sootopolis-gym"}}.get(name, set())
    if set(after) - set(before) - allowed_new:
        raise SystemExit(f"{name}: unexpected new entries {set(after) - set(before)}")
    return after
