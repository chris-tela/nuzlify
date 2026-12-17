"""Compare the app's save parser to PKHeX on every real fixture save.

PKHeX is the oracle: agreement is strong evidence, not proof (plan limit L16).
Mismatches owned by a later task are listed in ``oracle_known_failures``.
"""
from __future__ import annotations

import re
from pathlib import Path

import pytest

from pokesave.encoding.tables import GEN12_DISPLAY
from tests import app_parse, savegen
from tests.oracle_known_failures import owner
from tests.save_fixtures import all_fixture_saves

FIELDS = (
    "parse", "party_count", "box_count", "species", "level",
    "pid", "ec", "met_location", "egg_location", "met_level", "version", "slot", "egg",
    "nickname", "ot_name", "daycare_count", "battle_box_count", "box_names", "trainer_name",
)

# Per-Pokémon fields compared, as (app attribute, oracle key).
MON_FIELDS = {
    "species": ("species_id", "species"),
    "level": ("level", "level"),
    "pid": ("pid", "pid"),
    "ec": ("encryption_constant", "ec"),
    "met_location": ("met_location_id", "met_location"),
    "egg_location": ("egg_location_id", "egg_location"),
    "met_level": ("met_level", "met_level"),
    "version": ("origin_game_id", "version"),
    "slot": ("slot", "slot"),
    "egg": ("is_egg", "is_egg"),
    "ot_name": ("ot_name", "ot_name"),
    "nickname": ("nickname", "nickname"),
}

# Fields PKHeX reports that a generation doesn't store (Gen 1/2 have no PID,
# met data is Crystal-only, and so on). Compared only from this generation up.
MIN_GEN = {"pid": 3, "ec": 6, "met_location": 2, "egg_location": 4, "met_level": 2, "version": 3}


def _app_box_mons(save) -> list:
    """Boxed Pokémon in box order.

    Gen 1/2 parsers list the current box first under its ``Box N`` key, so
    sort by N when every key has that form; later gens keep box order.
    """
    items = list(save.boxes.items())
    if items and all(re.fullmatch(r"Box \d+", k) for k, _ in items):
        items.sort(key=lambda kv: int(kv[0].split()[1]))
    return [p for _, mons in items for p in mons]


def _oracle_box_mons(snap: dict) -> list[dict]:
    return [m for b in sorted(snap["boxes"]) for m in snap["boxes"][b]]


def compare(app, oracle: dict, fields: tuple[str, ...]) -> dict[str, list[str]]:
    """Return mismatches grouped by field (empty dict when they agree)."""
    out: dict[str, list[str]] = {}

    def add(field, msg):
        out.setdefault(field, []).append(msg)

    app_box = _app_box_mons(app)
    or_box = _oracle_box_mons(oracle)
    if "party_count" in fields and len(app.party) != len(oracle["party"]):
        add("party_count", f"party: app {len(app.party)} vs PKHeX {len(oracle['party'])}")
    if "box_count" in fields and len(app_box) != len(or_box):
        add("box_count", f"boxed: app {len(app_box)} vs PKHeX {len(or_box)}")

    pairs = [("party", i, a, o) for i, (a, o) in enumerate(zip(app.party, oracle["party"]))]
    if len(app_box) == len(or_box):
        # Only pair boxed Pokémon slot-by-slot when the counts agree; otherwise
        # every later slot would report a knock-on mismatch.
        pairs += [("box", i, a, o) for i, (a, o) in enumerate(zip(app_box, or_box))]
    if "trainer_name" in fields:
        want = oracle["trainer_name"]
        if oracle["generation"] <= 2:
            want = "".join(GEN12_DISPLAY.get(c, c) for c in want)
        if app.trainer.name != want:
            add("trainer_name", f"trainer: app {app.trainer.name!r} vs PKHeX {want!r}")

    if "box_names" in fields:
        want = oracle["box_names"]
        if oracle["generation"] <= 2:
            want = {i: "".join(GEN12_DISPLAY.get(c, c) for c in n) for i, n in want.items()}
        diff = [(i, app.box_names.get(i), n) for i, n in want.items() if app.box_names.get(i) != n]
        if diff:
            add("box_names", f"{len(diff)} box names differ (box, app, PKHeX): {diff[:4]}")

    # Day-Care and Battle Box: same Pokémon, in order.
    for kind in ("daycare", "battle_box"):
        app_list, or_list = getattr(app, kind), oracle[kind]
        if len(app_list) != len(or_list):
            add(f"{kind}_count", f"{kind}: app {len(app_list)} vs PKHeX {len(or_list)}")
        else:
            pairs += [(kind, i, a, o) for i, (a, o) in enumerate(zip(app_list, or_list))]

    gen = oracle["generation"]
    for where, i, a, o in pairs:
        for field, (attr, key) in MON_FIELDS.items():
            if field not in fields or gen < MIN_GEN.get(field, 1):
                continue
            av, ov = getattr(a, attr, None), o.get(key)
            if gen == 2 and field in ("met_location", "met_level") and av is None:
                av = 0  # Gold/Silver (and empty Crystal caught data) store nothing; PKHeX says 0
            if field in ("nickname", "ot_name") and gen <= 2:
                ov = "".join(GEN12_DISPLAY.get(c, c) for c in ov)  # PKHeX glyph placeholders
            if field == "nickname" and av is None:
                continue  # the app leaves a nickname out when it's just the species name
            if av != ov:
                loc = f"{where}[{i}]" if where != "box" else f"box {o.get('box')} slot {o.get('slot')}"
                add(field, f"{loc} {field}: app {av!r} vs PKHeX {ov!r}")
    return out


def _oracle_input(path: Path, tmp_path: Path) -> Path:
    """The file to give PKHeX for ``path``.

    PKHeX 26.10.18 won't open two formats the app accepts: a 1 MiB DS flash
    dump (the save is the first 512 KiB) and a 64 KiB half-size Gen 3 save
    (one slot). Give it the equivalent file it does read.
    """
    data = path.read_bytes()
    if len(data) == 0x100000:
        out = tmp_path / "oracle_first_half.sav"
        out.write_bytes(data[:0x80000])
        return out
    if path.name.startswith("gen3_") and len(data) == 0x10000:
        out = tmp_path / "oracle_padded.sav"
        out.write_bytes(data + bytes(0x10000))  # slot B absent: PKHeX uses slot A
        return out
    return path


_SAVES = all_fixture_saves()


@pytest.mark.savegen
@pytest.mark.fixtures
@pytest.mark.parametrize("path", _SAVES or [pytest.param(None, id="no-fixtures")], ids=lambda p: p.name if p else "none")
def test_app_matches_pkhex(path: Path | None, tmp_path):
    if path is None:
        pytest.skip("no fixture saves found")
    try:
        oracle = savegen.pkhex_snapshot(_oracle_input(path, tmp_path))
    except ValueError as e:
        mismatches = {"oracle": [str(e)]}
    else:
        try:
            app = app_parse.parse(path)
        except Exception as e:  # the app can't read a file PKHeX reads
            mismatches = {"parse": [f"app failed: {type(e).__name__}: {e}"]}
        else:
            mismatches = compare(app, oracle, FIELDS)

    unexpected = {f: m for f, m in mismatches.items() if owner(path.name, f) is None}
    known = {f: owner(path.name, f) for f in mismatches if owner(path.name, f) is not None}
    if unexpected:
        lines = [f"{f}: {msg}" for f, msgs in unexpected.items() for msg in msgs[:5]]
        pytest.fail(f"{path.name} disagrees with PKHeX:\n" + "\n".join(lines), pytrace=False)
    if known:
        pytest.xfail("; ".join(f"{f} (owned by {task})" for f, task in known.items()))
