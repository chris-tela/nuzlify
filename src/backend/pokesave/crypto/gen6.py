"""Gen VI/VII encryption, block shuffling, and checksum routines.

Gen 6/7 Pokemon data structure (PK6/PK7):
  - 8 bytes header (EC + sanity + checksum) -- NOT encrypted
  - 224 bytes block data (4 x 56-byte blocks A,B,C,D) -- encrypted
  - 28 bytes battle stats (party only) -- encrypted with same seed

Encryption uses the same LCRNG as Gen 4/5 but seeded with the
Encryption Constant (EC) instead of the checksum or PID:
  - Block data: PRNG-seeded XOR, seed = EC
  - Battle stats: PRNG-seeded XOR, seed = EC (re-seeded)
  - Block order: ((EC >> 0xD) & 0x1F) % 24

Save-level integrity uses CRC-16-CCITT (same as Gen 4/5).

References:
  - https://projectpokemon.org/home/docs/gen-6/xy-save-structure-r82/
  - PKHeX.Core PokeCrypto.cs, SAV6.cs
"""

from pokesave.crypto.gen4 import (
    BLOCK_ORDER,
    _prng_decrypt,
    crc16_ccitt,
    lcrng_next,
)

# Re-export shared utilities
__all__ = [
    "BLOCK_ORDER",
    "lcrng_next",
    "decrypt_pokemon_blocks",
    "decrypt_battle_stats",
    "get_block_order",
    "pokemon_checksum",
    "crc16_ccitt",
]

# Block size for Gen 6/7 Pokemon data
_BLOCK_SIZE = 56
_TOTAL_BLOCK_DATA = 224   # 4 x 56
_BATTLE_STATS_SIZE = 28

# Map block letter to its canonical index: A=0, B=1, C=2, D=3
_LETTER_INDEX = {"A": 0, "B": 1, "C": 2, "D": 3}


def decrypt_pokemon_blocks(encrypted: bytes, ec: int) -> bytes:
    """Decrypt the 224-byte Pokemon block data.

    The block data consists of 112 u16 words (224 bytes). The PRNG is seeded
    with the Pokemon's Encryption Constant (EC), and each word is XOR'd with
    the upper 16 bits of successive PRNG outputs.
    """
    if len(encrypted) != _TOTAL_BLOCK_DATA:
        raise ValueError(
            f"Expected {_TOTAL_BLOCK_DATA} bytes of block data, got {len(encrypted)}"
        )
    return _prng_decrypt(encrypted, ec)


def decrypt_battle_stats(encrypted: bytes, ec: int) -> bytes:
    """Decrypt battle stats for a party Pokemon (Gen 6/7).

    Battle stats are appended to the 232-byte stored data in party Pokemon.
    In Gen 6/7, this section is 28 bytes. The PRNG is re-seeded with the
    Encryption Constant (EC).
    """
    if len(encrypted) != _BATTLE_STATS_SIZE:
        raise ValueError(
            f"Expected {_BATTLE_STATS_SIZE} bytes of battle stat data, "
            f"got {len(encrypted)}"
        )
    return _prng_decrypt(encrypted, ec)


def get_block_order(ec: int) -> tuple[int, int, int, int]:
    """Return byte offsets for blocks (A, B, C, D) in the decrypted data.

    The 224 bytes of decrypted Pokemon data contain four 56-byte blocks
    whose order depends on ((EC >> 0xD) & 0x1F) % 24. This function
    returns a 4-tuple where:
      - index 0 = byte offset of block A
      - index 1 = byte offset of block B
      - index 2 = byte offset of block C
      - index 3 = byte offset of block D

    Each offset is one of (0, 56, 112, 168).
    """
    index = ((ec >> 0xD) & 0x1F) % 24
    order_str = BLOCK_ORDER[index]

    offsets = [0, 0, 0, 0]
    for position, letter in enumerate(order_str):
        canonical_index = _LETTER_INDEX[letter]
        offsets[canonical_index] = position * _BLOCK_SIZE

    return (offsets[0], offsets[1], offsets[2], offsets[3])


def pokemon_checksum(decrypted_data: bytes) -> int:
    """Compute the Pokemon data checksum over decrypted block data.

    Sums all 224 bytes interpreted as 16-bit little-endian words (112 words)
    and returns the lower 16 bits.
    """
    if len(decrypted_data) != _TOTAL_BLOCK_DATA:
        raise ValueError(
            f"Expected {_TOTAL_BLOCK_DATA} bytes of decrypted data, "
            f"got {len(decrypted_data)}"
        )

    import struct
    words = struct.unpack(f"<{_TOTAL_BLOCK_DATA // 2}H", decrypted_data)
    return sum(words) & 0xFFFF
