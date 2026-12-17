"""Pokemon type lookup tables.

Gen 1 uses a non-contiguous type index scheme with a gap where Steel and Dark
would later be inserted. The Bird type (unused) occupied index 0x06.
Gen 2+ uses a mostly contiguous scheme but with index 9 skipped (was the ???
type, later removed).
"""

# Gen 1 type indices (used in Gen 1 save data)
# Note: index 0x06 is the unused "Bird" type, not included here.
# There is a gap between Rock (0x05) and Bug (0x07), and between
# Ghost (0x08) and Fire (0x14).
GEN1_TYPES: dict[int, str] = {
    0x00: "Normal",
    0x01: "Fighting",
    0x02: "Flying",
    0x03: "Poison",
    0x04: "Ground",
    0x05: "Rock",
    0x07: "Bug",
    0x08: "Ghost",
    0x14: "Fire",
    0x15: "Water",
    0x16: "Grass",
    0x17: "Electric",
    0x18: "Psychic",
    0x19: "Ice",
    0x1A: "Dragon",
}

# Gen 2+ type indices (used in Gen 2 through Gen 5 save data)
# Index 9 was the ??? type (used by Curse in Gen 2-4), removed in Gen 5.
# Steel and Dark were added in Gen 2.
TYPES: dict[int, str] = {
    0: "Normal",
    1: "Fighting",
    2: "Flying",
    3: "Poison",
    4: "Ground",
    5: "Rock",
    6: "Bug",
    7: "Ghost",
    8: "Steel",
    9: "???",
    10: "Fire",
    11: "Water",
    12: "Grass",
    13: "Electric",
    14: "Psychic",
    15: "Ice",
    16: "Dragon",
    17: "Dark",
}
