"""Tests for the Gen V save parser (Black/White, Black 2/White 2)."""
import struct

import pytest

from pokesave.crypto.gen5 import crc16_ccitt
from pokesave.parsers.gen5 import Gen5Parser

_SAVE_SIZE = 0x80000
_BW_MAIN_SIZE = 0x24000
_BW_INFO_LENGTH = 0x8C
_B2W2_MAIN_SIZE = 0x26000
_B2W2_INFO_LENGTH = 0x94

# Money is the first field of the Misc block; the badge bitmask follows it.
# BW Misc is at 0x21200; B2W2 Misc is at 0x21100 (PKHeX block 52).
_BW_MONEY_OFFSET = 0x21200
_B2W2_MONEY_OFFSET = 0x21100

# Badge names in gym order, matching official English names / PKHeX.
_BW_BADGES = [
    "Trio", "Basic", "Insect", "Bolt",
    "Quake", "Jet", "Freeze", "Legend",
]
_B2W2_BADGES = [
    "Basic", "Toxic", "Insect", "Bolt",
    "Quake", "Jet", "Legend", "Wave",
]


def _build_save(badge_byte: int, game: str = "BW", money: int = 66567) -> bytes:
    """Build a synthetic Gen 5 save with a valid footer CRC.

    Only the fields under test are populated; everything else stays zeroed,
    which the parser treats as empty party/boxes.
    """
    if game == "BW":
        main_size, info_length = _BW_MAIN_SIZE, _BW_INFO_LENGTH
        money_offset = _BW_MONEY_OFFSET
    else:
        main_size, info_length = _B2W2_MAIN_SIZE, _B2W2_INFO_LENGTH
        money_offset = _B2W2_MONEY_OFFSET

    data = bytearray(_SAVE_SIZE)
    struct.pack_into("<I", data, money_offset, money)
    data[money_offset + 0x04] = badge_byte

    # Footer: CRC-16-CCITT over the first info_length bytes, stored at
    # footer + info_length + 0x0E. Seed the info block so the CRC is non-zero
    # and cannot be matched by the all-zero footer of the other variant.
    footer_offset = main_size - 0x100
    data[footer_offset : footer_offset + 4] = b"\x01\x02\x03\x04"
    info_data = bytes(data[footer_offset : footer_offset + info_length])
    struct.pack_into(
        "<H", data, footer_offset + info_length + 0x0E, crc16_ccitt(info_data)
    )
    return bytes(data)


def test_synthetic_bw_save_is_detected_as_black_white():
    assert Gen5Parser().detect_version(_build_save(0x00)) == "Black/White"


def test_synthetic_b2w2_save_is_detected_as_black2_white2():
    save = _build_save(0x00, game="B2W2")
    assert Gen5Parser().detect_version(save) == "Black 2/White 2"


@pytest.mark.parametrize(
    "badge_byte,expected",
    [
        (0x00, []),
        (0x01, ["Trio"]),
        (0x1F, ["Trio", "Basic", "Insect", "Bolt", "Quake"]),
        (
            0xFF,
            [
                "Trio", "Basic", "Insect", "Bolt",
                "Quake", "Jet", "Freeze", "Legend",
            ],
        ),
    ],
)
def test_bw_badges_parsed_from_bitmask(badge_byte, expected):
    save = Gen5Parser().parse(_build_save(badge_byte))
    assert save.trainer.badges == expected


def test_b2w2_badges_parsed_from_bitmask():
    save = Gen5Parser().parse(_build_save(0x07, game="B2W2"))
    assert save.trainer.badges == ["Basic", "Toxic", "Insect"]


def test_money_still_parses_alongside_badges():
    save = Gen5Parser().parse(_build_save(0xFF, money=12345))
    assert save.trainer.money == 12345


def test_non_sequential_badge_bits_are_still_decoded():
    """Parser reports the bits that are set; it does not second-guess gym order."""
    save = Gen5Parser().parse(_build_save(0b10010011))
    assert save.trainer.badges == ["Trio", "Basic", "Quake", "Legend"]


@pytest.mark.parametrize(
    "variant,expected", [("BW", _BW_BADGES), ("B2W2", _B2W2_BADGES)]
)
def test_all_eight_badges_use_gym_table_names(variant, expected):
    save = Gen5Parser().parse(_build_save(0xFF, game=variant))
    assert save.trainer.badges == expected
