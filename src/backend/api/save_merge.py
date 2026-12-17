"""Plan how a re-imported save changes a game file's Pokémon.

Replaces delete-and-reinsert. Pure: takes plain rows and previews, returns
a ``MergePlan``; the router executes it. Rules:

* Rows match on ``save_key``, never on species, so two of the same species
  stay distinct.
* Only save-owned fields are updated. ``status`` changes only while the row
  is still Party/Stored, so a Fainted or Unknown mark is never overwritten.
* Route fields change only when the route wasn't set by the user. A row
  with no ``route_source`` but a valid route slug (an older import, or a
  hand edit) counts as user-set.
* Keyed rows the save no longer has are reported as ``missing``, never
  deleted. Fainted rows aren't reported: they're expected to be gone.
* Keys that appear more than once are paired by save position (storage,
  box, slot) first. A pair goes to ``low_confidence`` for the user to
  confirm only when it looks off: a low-confidence key (Gen 1/2) whose
  level went down, or a shared key whose position moved. An unchanged
  re-import asks nothing.
* Rows with no key (entered by hand, or imported before save keys
  existed) are never matched by key. With ``adopt_keyless``, a save
  Pokémon left unmatched is paired with a keyless row of the same
  evolution family, as a ``low_confidence`` match, so the first re-import
  after this change doesn't duplicate the whole team. Keyless rows that
  aren't adopted are left untouched.
* A save with fewer badges or a different trainer ID than the last import
  is blocked: it's probably a reset or a different run.
"""
from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass, field

from pokesave.data.families import base_species

from .save_identity import is_low_confidence

BLOCKED_MESSAGE = (
    "This save looks like a different or reset run (fewer badges or a "
    "different trainer ID). Nothing was changed."
)

# Fields the save is the source of truth for.
SAVE_OWNED = (
    "name", "poke_id", "nickname", "level", "moves", "ivs", "evs",
    "held_item", "ability", "nature",
    "save_key", "egg_location_id", "save_storage", "save_box", "save_slot",
)
ROUTE_FIELDS = ("caught_on", "met_location_id", "origin_kind")
SAVE_STATUSES = {"Party", "Stored"}


@dataclass
class ExistingRow:
    id: int
    save_key: str | None
    name: str
    status: str
    caught_on: str | None = None
    route_source: str | None = None
    poke_id: int | None = None
    level: int | None = None
    nickname: str | None = None
    save_storage: str | None = None
    save_box: int | None = None
    save_slot: int | None = None


@dataclass
class IncomingMon:
    save_key: str | None
    preview: dict


@dataclass
class MergePlan:
    update: list[tuple[int, dict]] = field(default_factory=list)
    create: list[dict] = field(default_factory=list)
    missing: list[int] = field(default_factory=list)
    untouched: list[int] = field(default_factory=list)
    low_confidence: list[tuple[int, dict]] = field(default_factory=list)
    blocked_reason: str | None = None


def route_is_users(row: ExistingRow, valid_slugs: set[str] | None = None) -> bool:
    """Whether the row's route was set by the user and must be kept."""
    if row.route_source == "user":
        return True
    if row.route_source is None and row.caught_on is not None:
        # Older rows have no source. A real route slug was picked by someone;
        # leftover display text ("Route 101") from old imports can be replaced.
        return valid_slugs is None or row.caught_on in valid_slugs
    return False


def changes_for(row: ExistingRow, preview: dict, valid_slugs: set[str] | None = None) -> dict:
    """The fields of ``row`` that this save is allowed to change."""
    out = {k: preview[k] for k in SAVE_OWNED if k in preview}
    if row.status in SAVE_STATUSES and preview.get("status") in SAVE_STATUSES:
        out["status"] = preview["status"]
    if not route_is_users(row, valid_slugs):
        for k in ROUTE_FIELDS:
            # A missing suggestion never erases a route already recorded.
            if preview.get(k) is not None:
                out[k] = preview[k]
        # A location covering several routes: keep the one picked before.
        options = (preview.get("route_suggestion") or {}).get("slugs") or []
        if row.caught_on is not None and row.caught_on in options:
            out.pop("caught_on", None)
        if out.get("caught_on") is not None:
            out["route_source"] = "save"
    return out


def is_blocked(prev: dict | None, new: dict | None) -> bool:
    prev, new = prev or {}, new or {}
    if prev.get("badge_count") is not None and new.get("badge_count") is not None:
        if new["badge_count"] < prev["badge_count"]:
            return True
    for k in ("tid", "sid"):
        if prev.get(k) is not None and new.get(k) is not None and prev[k] != new[k]:
            return True
    return False


def plan_merge(
    existing: list[ExistingRow],
    incoming: list[IncomingMon],
    prev_progress: dict | None,
    new_progress: dict | None,
    *,
    valid_slugs: set[str] | None = None,
    adopt_keyless: bool = False,
) -> MergePlan:
    if is_blocked(prev_progress, new_progress):
        return MergePlan(blocked_reason=BLOCKED_MESSAGE)

    plan = MergePlan()
    keyless: list[ExistingRow] = []
    rows_by_key: dict[str, list[ExistingRow]] = defaultdict(list)
    for row in existing:
        if row.save_key is None:
            keyless.append(row)
        else:
            rows_by_key[row.save_key].append(row)

    mons_by_key: dict[str, list[IncomingMon]] = defaultdict(list)
    unmatched: list[IncomingMon] = []
    for mon in incoming:
        if mon.save_key is None:
            unmatched.append(mon)
        else:
            mons_by_key[mon.save_key].append(mon)

    for key, mons in mons_by_key.items():
        rows = rows_by_key.pop(key, [])
        shared = len(mons) > 1 or len(rows) > 1
        pairs, rows_left, mons_left = _pair(rows, mons) if shared else (list(zip(rows, mons)), rows[len(mons):], mons[len(rows):])
        for row, mon in pairs:
            unsure = (shared and not _same_spot(row, mon)) or (is_low_confidence(key) and _level_dropped(row, mon))
            target = plan.low_confidence if unsure else plan.update
            target.append((row.id, changes_for(row, mon.preview, valid_slugs)))
        unmatched.extend(mons_left)
        _missing(plan, rows_left)

    for rows in rows_by_key.values():
        _missing(plan, rows)

    if adopt_keyless:
        unmatched = _adopt(plan, keyless, unmatched, valid_slugs)
    else:
        plan.untouched.extend(r.id for r in keyless)
    plan.create.extend(m.preview for m in unmatched)
    return plan


def _spot(storage, box, slot) -> tuple:
    return (storage, box, slot)


def _same_spot(row: ExistingRow, mon: IncomingMon) -> bool:
    p = mon.preview
    return (row.save_slot is not None
            and _spot(row.save_storage, row.save_box, row.save_slot)
            == _spot(p.get("save_storage"), p.get("save_box"), p.get("save_slot")))


def _level_dropped(row: ExistingRow, mon: IncomingMon) -> bool:
    new = mon.preview.get("level")
    return row.level is not None and new is not None and new < row.level


def _pair(rows: list[ExistingRow], mons: list[IncomingMon]):
    """Pair rows and save Pokémon sharing a key: same save position first,
    then in order. Returns (pairs, rows left over, Pokémon left over)."""
    rows, mons = list(rows), list(mons)
    pairs = []
    for mon in list(mons):
        row = next((r for r in rows if _same_spot(r, mon)), None)
        if row is not None:
            pairs.append((row, mon))
            rows.remove(row)
            mons.remove(mon)
    n = min(len(rows), len(mons))
    pairs += list(zip(rows[:n], mons[:n]))
    return pairs, rows[n:], mons[n:]


def _adopt(plan: MergePlan, keyless: list[ExistingRow], unmatched: list[IncomingMon],
           valid_slugs: set[str] | None) -> list[IncomingMon]:
    """Pair unmatched save Pokémon (with a key) with keyless rows of the same
    family: same species first, then the closest level. Returns what's left."""
    free = [r for r in keyless if r.poke_id is not None]
    left = []
    for mon in unmatched:
        poke_id = mon.preview.get("poke_id")
        family = [r for r in free if poke_id is not None and base_species(r.poke_id) == base_species(poke_id)]
        if mon.save_key is None or not family:
            left.append(mon)
            continue
        level = mon.preview.get("level") or 0
        row = min(family, key=lambda r: (r.poke_id != poke_id, abs((r.level or 0) - level), r.id))
        free.remove(row)
        plan.low_confidence.append((row.id, changes_for(row, mon.preview, valid_slugs)))
    adopted = {i for i, _ in plan.low_confidence}
    plan.untouched.extend(r.id for r in keyless if r.id not in adopted)
    return left


def _missing(plan: MergePlan, rows: list[ExistingRow]) -> None:
    for row in rows:
        (plan.untouched if row.status == "Fainted" else plan.missing).append(row.id)


def out_of_party(rows: list[ExistingRow], gone: list[int]) -> list[int]:
    """Rows to move out of the party: party rows the save no longer has.

    The save's party is the truth, so a party Pokémon that's gone from the save
    (died, released, traded) can't stay in the party; otherwise each update
    that misses a few adds to the party past six. It's still kept (Stored), and
    reported as possibly gone for the user to mark.
    """
    gone_ids = set(gone)
    return [r.id for r in rows if r.id in gone_ids and r.status == "Party"]


def apply_known_routes(pokemon: list[dict], rows: list[ExistingRow]) -> None:
    """Give save Pokémon the run already has their stored route, in place.

    A save with no catch location (Gen 1, Gold/Silver) or one covering several
    routes makes the preview ask where each Pokémon was caught. An update must
    reuse the answer the run already has for that save key, not ask again.
    """
    known = {r.save_key: r.caught_on for r in rows if r.save_key and r.caught_on}
    for p in pokemon:
        route = known.get(p.get("save_key"))
        if route:
            p["caught_on"] = route
            p["route_suggestion"] = {"kind": "exact", "slugs": [route], "chosen": route, "gift_label": None}
