"""Gen III character encoding.

Gen 3 uses a completely different proprietary single-byte encoding from
Gen 1/2.  The string terminator is 0xFF.  Space is 0x00.

Special escape byte 0xFC introduces multi-byte control sequences (text
color, player name substitution, etc.).  For our read-only parser we skip
the escape byte and its control byte, emitting '?' as a placeholder.

References:
  - https://bulbapedia.bulbagarden.net/wiki/Character_encoding_(Generation_III)
"""

from pokesave.encoding.tables import GEN3_INTL, GEN3_JP

# International character map

# Generated from PKHeX (see pokesave/encoding/tables.py).
_INTL_CHARMAP: dict[int, str] = dict(GEN3_INTL)

# Japanese character map
# Gen 3 Japanese encoding maps bytes to half-width katakana, hiragana, and
# a subset of kanji / special characters.

# Generated from PKHeX G3_JP, for Pokémon whose language byte is Japanese.
_JP_CHARMAP: dict[int, str] = dict(GEN3_JP)

TERMINATOR = 0xFF
ESCAPE_BYTE = 0xFC


def decode_string(data: bytes, japanese: bool = False) -> str:
    """Decode Gen 3 encoded bytes to a Python string.

    The proprietary encoding uses 0xFF as the string terminator.
    Decoding stops at the first terminator or at the end of *data*.

    Escape sequences (0xFC + control byte) are replaced with '?' for now;
    a future revision can expand them into player-name placeholders, color
    codes, etc.
    """
    if not data:
        return ""

    charmap = _JP_CHARMAP if japanese else _INTL_CHARMAP
    chars: list[str] = []
    i = 0
    length = len(data)

    while i < length:
        byte = data[i]
        ch = charmap.get(byte)
        # Stop at the terminator or any byte that isn't a character (this
        # includes the 0xFC control prefix), as PKHeX StringConverter3 does.
        if byte == TERMINATOR or ch is None:
            break
        chars.append(ch)
        i += 1

    return "".join(chars)
