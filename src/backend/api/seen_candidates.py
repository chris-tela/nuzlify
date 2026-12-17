"""Routes the player has passed but the save shows nothing for (Phase D2).

A failed encounter leaves no trace in a save, so the import screen
offers these routes for the user to mark seen. Only routes before the
furthest point the save proves are listed.
"""
from __future__ import annotations


def route_timeline(
    ordered: list[str],
    parents: dict[str, str],
    caught: dict[str, list[str]],
    trainers: set[str],
    done: set[str],
    with_encounters: set[str],
    gyms: dict[str, str] | None = None,
    gym_types: dict[str, str] | None = None,
) -> list[dict]:
    """Every route up to the furthest one reached, in story order, with a status.

    ``caught`` maps a route (or sub-area) to the save keys caught there.
    ``gyms`` maps a beaten gym's slot to a label (badge and leader), and
    ``gym_types`` maps it to the gym's specialty type, for its colour.
    Status is the first that applies: ``caught``, ``gym``, ``done`` (already in
    route progress) or ``attention`` (Seen, for the user to confirm).
    Beaten trainers (``trainers``) only show how far the player has got:
    beating a route's trainers doesn't mean its encounter was used, so such
    a route is ``attention`` like any other passed route, and a place with
    trainers but no wild Pokémon is left out. Places with no wild Pokémon are left out unless something
    was caught there. A revisit counts at its first position.
    """
    keys: dict[str, list[str]] = {}
    for slug, ks in caught.items():
        keys.setdefault(parents.get(slug, slug), []).extend(ks)
    trainers = {parents.get(s, s) for s in trainers}
    done = {parents.get(s, s) for s in done}
    gyms = gyms or {}
    reached = set(keys) | set(gyms) | trainers | done
    first: dict[str, int] = {}
    for i, slug in enumerate(ordered):
        first.setdefault(slug, i)
    positions = [first[s] for s in reached if s in first]
    if not positions:
        return []
    offerable = set(with_encounters) | {parents[c] for c in with_encounters if c in parents}
    out: list[dict] = []
    seen: set[str] = set()
    for slug in ordered[:max(positions) + 1]:
        if slug in seen:
            continue
        seen.add(slug)
        if slug in keys:
            status = "caught"
        elif slug in gyms:
            row = {"slug": slug, "status": "gym", "keys": [], "label": gyms[slug]}
            if (gym_types or {}).get(slug):
                row["badge_type"] = gym_types[slug]
            out.append(row)
            continue
        elif slug in done:
            status = "done"
        elif slug in offerable:
            status = "attention"
        else:
            continue
        out.append({"slug": slug, "status": status, "keys": keys.get(slug, [])})
    return out
