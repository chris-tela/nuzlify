"""Ways to damage a save file, for the corruption tests.

Every mutator takes and returns bytes and never touches the input.
"""
from __future__ import annotations

import struct

# Gen 3: two slots of 14 sectors, 0x1000 bytes each.
G3_SECTOR = 0x1000
G3_SLOT = 14 * G3_SECTOR
G3_ID = 0xFF4
G3_COUNTER = 0xFFC

# Gen 4: two 0x40000 partitions.
G4_PARTITION = 0x40000


def _g3_sector0(data: bytes, slot: int) -> int:
    base = slot * G3_SLOT
    for i in range(14):
        off = base + i * G3_SECTOR
        if struct.unpack_from("<H", data, off + G3_ID)[0] == 0:
            return off
    raise ValueError(f"slot {slot} has no section 0")


def break_gen3_slot(data: bytes, slot: int) -> bytes:
    """Corrupt section 0 of a Gen 3 slot so its checksum no longer matches."""
    out = bytearray(data)
    off = _g3_sector0(data, slot)
    out[off + 0x20] ^= 0xFF
    return bytes(out)


def remove_gen3_slot(data: bytes, slot: int) -> bytes:
    """Make a Gen 3 slot unusable for PKHeX (invalid sector IDs)."""
    out = bytearray(data)
    base = slot * G3_SLOT
    for i in range(14):
        struct.pack_into("<H", out, base + i * G3_SECTOR + G3_ID, 0xFFFF)
    return bytes(out)


def gen3_active_slot(data: bytes) -> int:
    a = struct.unpack_from("<I", data, _g3_sector0(data, 0) + G3_COUNTER)[0]
    b = struct.unpack_from("<I", data, _g3_sector0(data, 1) + G3_COUNTER)[0]
    return 1 if b > a else 0


def make_gen3_backup_newer(data: bytes) -> bytes:
    """Give the currently older slot the higher save counter (every sector)."""
    out = bytearray(data)
    old = 1 - gen3_active_slot(data)
    top = max(
        struct.unpack_from("<I", data, _g3_sector0(data, s) + G3_COUNTER)[0] for s in (0, 1)
    )
    for i in range(14):
        struct.pack_into("<I", out, old * G3_SLOT + i * G3_SECTOR + G3_COUNTER, top + 1)
    return bytes(out)


def break_gen4_block(data: bytes, partition: int, block_start: int, block_size: int) -> bytes:
    """Corrupt one byte inside a Gen 4 block (so its CRC no longer matches)."""
    out = bytearray(data)
    out[partition * G4_PARTITION + block_start + block_size // 2] ^= 0xFF
    return bytes(out)


def set_gen4_counters(data: bytes, partition: int, block_start: int, block_size: int, value: int) -> bytes:
    """Set both save counters of one Gen 4 block copy (0xFFFFFFFF = never written)."""
    out = bytearray(data)
    pos = partition * G4_PARTITION + block_start + block_size - 0x14
    struct.pack_into("<II", out, pos, value, value)
    return bytes(out)


def truncate(data: bytes, n: int) -> bytes:
    return data[:n]


def append(data: bytes, footer: bytes) -> bytes:
    return data + footer


def zero_range(data: bytes, start: int, end: int) -> bytes:
    out = bytearray(data)
    out[start:end] = bytes(end - start)
    return bytes(out)


def strip_beef(data: bytes) -> bytes:
    """Remove the 3DS block-table footer marker ("BEEF" magic)."""
    out = bytearray(data)
    pos = len(out) - 0x1F0
    if struct.unpack_from("<I", out, pos)[0] == 0x42454546:
        struct.pack_into("<I", out, pos, 0)
    return bytes(out)


def prepend_3ds_partition_header(data: bytes) -> bytes:
    """Prefix 0x5400 zero bytes, like a full partition image instead of `main`."""
    return bytes(0x5400) + data
