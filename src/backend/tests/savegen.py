"""Write and read Pokémon saves with PKHeX.Core, for tests only.

PKHeX.Core is GPL-3.0-or-later, so it stays in the test tree: the app code
(``api``, ``pokesave``, ``db``) must never import pythonnet, clr or PKHeX.
Fetch the DLL once with ``python scripts/fetch_pkhex.py``.

Two uses:

* **Generator.** Build a save with known contents (``blank`` or
  ``from_template``, then ``add_party`` / ``add_box`` / ``set_flag``) and
  ``export`` it with valid checksums, so a test can check that the app's
  parser reads back exactly what was written.
* **Oracle.** ``pkhex_snapshot(path)`` returns PKHeX's reading of any save
  in a plain dict, to compare against the app's parser.

Agreement with PKHeX is strong evidence, not proof (plan limit L16).
"""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Any

PKHEX_DIR = Path(__file__).resolve().parent / "_pkhex"
DLL = PKHEX_DIR / "PKHeX.Core.dll"
RUNTIME_CONFIG = PKHEX_DIR / "rc.json"

_core: Any = None
_unavailable_reason: str | None = None


class PKHeXUnavailable(RuntimeError):
    """pythonnet, the .NET runtime or the PKHeX DLL is missing."""


def unavailable_reason() -> str | None:
    """Why PKHeX can't be loaded here, or None when it can."""
    try:
        load_pkhex()
    except PKHeXUnavailable as e:
        return str(e)
    return None


def load_pkhex():
    """Return the ``PKHeX.Core`` namespace, loading the CLR once per process."""
    global _core, _unavailable_reason
    if _core is not None:
        return _core
    if _unavailable_reason is not None:
        raise PKHeXUnavailable(_unavailable_reason)
    try:
        if not DLL.exists() or not RUNTIME_CONFIG.exists():
            raise PKHeXUnavailable(
                f"PKHeX.Core.dll not found in {PKHEX_DIR}; run `python scripts/fetch_pkhex.py`"
            )
        try:
            import pythonnet
        except ImportError as e:
            raise PKHeXUnavailable("pythonnet is not installed (pip install -r requirements-dev.txt)") from e
        try:
            pythonnet.load("coreclr", runtime_config=str(RUNTIME_CONFIG))
        except RuntimeError:
            # The runtime was already loaded in this process; that's fine.
            pass
        except Exception as e:  # missing .NET 10 runtime and similar
            raise PKHeXUnavailable(f"could not start the .NET runtime: {e}") from e
        import clr  # noqa: E402  (only importable after pythonnet.load)

        clr.AddReference(str(DLL))
        import PKHeX.Core as core  # noqa: E402

        _core = core
        return core
    except PKHeXUnavailable as e:
        _unavailable_reason = str(e)
        raise


# ── Specs and snapshots ──────────────────────────────────────────────────────


@dataclass
class MonSpec:
    species: int
    level: int
    met_location: int = 0
    egg_location: int = 0
    met_level: int | None = None
    pid: int = 0x1234ABCD
    ec: int | None = None
    ot_is_player: bool = True
    is_egg: bool = False
    ball: int = 4
    held_item: int = 0  # save-file item ID (Gen 2+)


def _mon_snap(pk, generation: int, box: int | None, slot: int) -> dict:
    return {
        "species": int(pk.Species),
        "level": int(pk.CurrentLevel),
        "pid": int(pk.PID) if generation >= 3 else None,
        "ec": int(pk.EncryptionConstant) if generation >= 6 else None,
        "met_location": int(pk.MetLocation),
        "egg_location": int(pk.EggLocation) if generation >= 4 else None,
        "met_level": int(pk.MetLevel),
        "version": int(pk.Version),
        "is_egg": bool(pk.IsEgg),
        "nickname": str(pk.Nickname),
        "ot_name": str(pk.OriginalTrainerName),
        "is_shiny": bool(pk.IsShiny) if generation >= 2 else None,
        "hp": int(pk.Stat_HPCurrent),
        "pokerus": int(pk.PokerusStrain) > 0 if generation >= 2 else None,
        "tid": int(pk.TID16),
        "sid": int(pk.SID16) if generation >= 3 else None,
        "box": box,
        "slot": slot,
    }


def _badge_count(sav) -> int | None:
    for attr in ("Badges", "BadgeCount"):
        if hasattr(sav, attr):
            try:
                value = int(getattr(sav, attr))
            except Exception:
                continue
            return bin(value).count("1") if attr == "Badges" else value
    return None


def _decrypt(sav, memory):
    import System

    return sav.GetDecryptedPKM(System.Memory[System.Byte](memory.ToArray()))


def _daycare_snap(sav, gen: int) -> list[dict]:
    """Occupied Day-Care slots, in order (ORAS has two Day-Cares)."""
    if hasattr(sav, "DaycareCount"):
        cares = [sav[i] for i in range(int(sav.DaycareCount))]
    elif hasattr(sav, "GetDaycareSlot"):
        cares = [sav]
    else:
        return []
    out = []
    for care in cares:
        for i in range(int(care.DaycareSlotCount)):
            if not care.IsDaycareOccupied(i):
                continue
            pk = _decrypt(sav, care.GetDaycareSlot(i))
            if int(pk.Species) != 0:
                out.append(_mon_snap(pk, gen, None, len(out)))
    return out


def _battle_box_snap(sav, gen: int) -> list[dict]:
    if not hasattr(sav, "BattleBox"):
        return []
    box = sav.BattleBox
    out = []
    for i in range(6):
        pk = _decrypt(sav, box[i])
        if int(pk.Species) != 0:
            out.append(_mon_snap(pk, gen, None, i))
    return out


def snapshot_of(sav) -> dict:
    """PKHeX's reading of an in-memory save, in plain Python types."""
    gen = int(sav.Generation)
    party = []
    for i in range(int(sav.PartyCount)):
        pk = sav.GetPartySlotAtIndex(i)
        if int(pk.Species) != 0:  # a corrupt record (Gen 3 "Bad Egg") reads as species 0
            party.append(_mon_snap(pk, gen, None, i))
    boxes: dict[int, list[dict]] = {}
    if bool(sav.HasBox):
        for b in range(int(sav.BoxCount)):
            mons = []
            for s in range(int(sav.BoxSlotCount)):
                pk = sav.GetBoxSlotAtIndex(b, s)
                if int(pk.Species) == 0:
                    continue
                mons.append(_mon_snap(pk, gen, b, s))
            if mons:
                boxes[b] = mons
    return {
        "daycare": _daycare_snap(sav, gen),
        "trainer_name": str(sav.OT),
        "box_names": {i: str(sav.GetBoxName(i)) for i in range(int(sav.BoxCount))} if hasattr(sav, "GetBoxName") else {},
        "battle_box": _battle_box_snap(sav, gen),
        "game": str(sav.Version),
        "generation": gen,
        "tid": int(sav.TID16),
        "sid": int(sav.SID16) if gen >= 3 else None,
        "badges": _badge_count(sav),
        "party": party,
        "boxes": boxes,
    }


def pkhex_snapshot(path: Path) -> dict:
    """Load a save file with PKHeX and return its reading (see ``snapshot_of``)."""
    core = load_pkhex()
    sav = core.SaveUtil.GetSaveFile(str(path))
    if sav is None:
        raise ValueError(f"PKHeX could not read {path}")
    return snapshot_of(sav)


# ── Generator ────────────────────────────────────────────────────────────────


class Save:
    """A PKHeX save being built for a test."""

    def __init__(self, sav):
        self._sav = sav
        self._core = load_pkhex()

    @property
    def raw(self):
        """The underlying PKHeX SaveFile object, for anything not wrapped here."""
        return self._sav

    @property
    def generation(self) -> int:
        return int(self._sav.Generation)

    @property
    def tid16(self) -> int:
        return int(self._sav.TID16)

    @property
    def sid16(self) -> int:
        return int(self._sav.SID16)

    def build_pkm(self, spec: MonSpec):
        core, sav = self._core, self._sav
        gen = self.generation
        pk = sav.BlankPKM
        pk.Species = spec.species
        pk.CurrentLevel = spec.level
        pk.Version = sav.Version
        if spec.ot_is_player:
            pk.OriginalTrainerName = sav.OT
            pk.TID16 = sav.TID16
            pk.SID16 = sav.SID16
        else:
            pk.OriginalTrainerName = "OTHER"
            pk.TID16 = (int(sav.TID16) ^ 1) & 0xFFFF
            pk.SID16 = sav.SID16
        pk.Nickname = core.SpeciesName.GetSpeciesNameGeneration(spec.species, 2, gen)
        met_level = spec.level if spec.met_level is None else spec.met_level
        if gen >= 3:
            pk.PID = spec.pid
            pk.Language = 2
            pk.Ball = spec.ball
            pk.MetLevel = met_level
            pk.MetLocation = spec.met_location
            if gen >= 4 and spec.egg_location:
                pk.EggLocation = spec.egg_location
            if gen >= 6:
                pk.EncryptionConstant = spec.ec if spec.ec is not None else (spec.pid ^ 0x5555)
        elif gen == 2:
            pk.MetLocation = spec.met_location
            pk.MetLevel = met_level
        if spec.held_item:
            pk.HeldItem = spec.held_item
        if spec.is_egg:
            pk.IsEgg = True
        pk.HealPP()
        pk.ResetPartyStats()
        pk.RefreshChecksum()
        return pk

    def add_party(self, spec: MonSpec, slot: int = 0) -> None:
        self._sav.SetPartySlotAtIndex(self.build_pkm(spec), slot)
        # Some blank saves (B2) don't raise PartyCount on their own.
        if int(self._sav.PartyCount) <= slot:
            self._sav.PartyCount = slot + 1

    def add_box(self, spec: MonSpec, box: int, slot: int) -> None:
        self._sav.SetBoxSlotAtIndex(self.build_pkm(spec), box, slot)

    def clear_party(self) -> None:
        for i in reversed(range(int(self._sav.PartyCount))):
            self._sav.DeletePartySlot(i)

    def _flags(self):
        # Gen 6 keeps event flags on an EventWork6 object, not the save itself.
        return self._sav if hasattr(self._sav, "SetEventFlag") else self._sav.EventWork

    def set_flag(self, index: int, value: bool = True) -> None:
        self._flags().SetEventFlag(index, value)

    def get_flag(self, index: int) -> bool:
        return bool(self._flags().GetEventFlag(index))

    @property
    def flag_count(self) -> int:
        return int(self._flags().EventFlagCount)

    def set_badges(self, mask: int) -> None:
        if not hasattr(self._sav, "Badges"):
            raise NotImplementedError(f"{type(self._sav).__name__} has no Badges property")
        self._sav.Badges = mask

    def snapshot(self) -> dict:
        """PKHeX's reading of this save as it is in memory (no reload)."""
        return snapshot_of(self._sav)

    def _current_box_count(self) -> int:
        box = int(self._sav.CurrentBox)
        return sum(
            1 for s in range(int(self._sav.BoxSlotCount)) if int(self._sav.GetBoxSlotAtIndex(box, s).Species) != 0
        )

    def export(self, path: Path) -> bytes:
        if self.generation <= 2 and (int(self._sav.PartyCount) == 0 or self._current_box_count() == 0):
            # PKHeX writes an empty Gen 1/2 party or current-box list without
            # its 0xFF terminator, then refuses to reload its own file.
            raise ValueError(
                "Gen 1/2 saves need at least one party Pokémon and one in the current box "
                f"(box {int(self._sav.CurrentBox)}) or PKHeX can't reload them"
            )
        data = bytes(self._sav.Write().ToArray())
        if self.generation == 2 and len(data) == 0x10000:
            # PKHeX pads blank Gen 2 saves to 64 KiB; cartridge/emulator
            # saves are the 32 KiB SRAM image, which is what users upload.
            data = data[:0x8000]
        Path(path).write_bytes(data)
        return data


def blank(version: str) -> Save:
    """A fresh save for ``version``, a PKHeX ``GameVersion`` name such as ``"RD"``,
    ``"C"``, ``"B2"``, ``"X"`` or ``"OR"``.

    PKHeX 26.10.18 can't export blank Gen 3/4 saves (limit L15); use
    ``from_template`` with a real save for those.
    """
    core = load_pkhex()
    return Save(core.BlankSaveFile.Get(getattr(core.GameVersion, version), "TESTER"))


def from_template(path: Path) -> Save:
    """Start from a real save file."""
    core = load_pkhex()
    sav = core.SaveUtil.GetSaveFile(str(path))
    if sav is None:
        raise ValueError(f"PKHeX could not read template {path}")
    return Save(sav)
