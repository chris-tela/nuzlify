"""Gen IV and Gen V character encoding.

Gen 4 (Diamond/Pearl/Platinum/HeartGold/SoulSilver) uses a proprietary 16-bit
encoding.  Each character is a little-endian u16 value.  The terminator is
0xFFFF.

The international (non-Japanese) character table maps:
  0x0121-0x012A  →  0-9
  0x012B-0x0144  →  A-Z
  0x0145-0x015E  →  a-z
  0x015F-0x019E  →  Latin Extended (À-ÿ, matching Unicode U+00C0-U+00FF)
  0x01DE         →  space
  Other values   →  punctuation and special characters

Gen 5 (Black/White/Black2/White2) uses standard UTF-16-LE with a 0xFFFF
terminator.  This is handled by ``decode_string_gen5()``.

References:
  - https://bulbapedia.bulbagarden.net/wiki/Character_encoding_(Generation_IV)
  - https://bulbapedia.bulbagarden.net/wiki/Character_encoding_(Generation_V)
  - PKHeX.Core StringConverter4Util.cs
"""

from __future__ import annotations

import struct

from pokesave.encoding.tables import GEN4, GEN5_REMAP

# Gen 4 terminator
TERMINATOR: int = 0xFFFF

# Gen 4 character lookup table (international / English)
# Built from verified save data and cross-referenced with PKHeX tables.

# Generated from PKHeX StringConverter4Util (see pokesave/encoding/tables.py).
_G4_CHAR_TABLE: dict[int, str] = dict(GEN4)


def _g4_char(value: int) -> str:
    """Convert a Gen 4 character code to a Unicode character."""
    ch = _G4_CHAR_TABLE.get(value)
    if ch is not None:
        return ch
    # Fallback: return '?' for unknown codes
    if value == 0x0000:
        return ''
    return '?'


def decode_string(data: bytes) -> str:
    """Decode Gen 4 16-bit encoded bytes to a Python string.

    Reads *data* as a sequence of little-endian unsigned 16-bit integers.
    Stops at the first 0xFFFF terminator or at the end of *data*.

    Each u16 value is mapped through the Gen 4 character table to produce
    the correct Unicode character.
    """
    if not data:
        return ""

    chars: list[str] = []
    pair_count = len(data) // 2

    for i in range(pair_count):
        value = struct.unpack_from("<H", data, i * 2)[0]
        if value == TERMINATOR:
            break
        chars.append(_g4_char(value))

    return "".join(chars)


def decode_string_gen5(data: bytes) -> str:
    """Decode Gen 5 UTF-16-LE encoded bytes to a Python string.

    Gen 5 uses standard UTF-16-LE encoding.  The string is terminated by
    the u16 value 0xFFFF (which corresponds to the Unicode non-character
    U+FFFF).
    """
    if not data:
        return ""

    # Trim to an even number of bytes.
    usable = len(data) & ~1
    if usable == 0:
        return ""

    # Decode the whole chunk as UTF-16-LE, then split at the terminator.
    # U+FFFF is the terminator character.
    try:
        decoded = data[:usable].decode("utf-16-le", errors="replace")
    except (UnicodeDecodeError, ValueError):
        # Extremely unlikely with errors="replace", but be safe.
        return ""

    # PKHeX StringConverter5 stops at U+FFFF or U+0000, and shows the games'
    # half-width gender codes as normal symbols.
    for stop in ("\uFFFF", "\x00"):
        idx = decoded.find(stop)
        if idx != -1:
            decoded = decoded[:idx]
    return decoded.translate(GEN5_REMAP)
