"""Gen IV save file parser (Diamond/Pearl/Platinum/HeartGold/SoulSilver).

Gen 4 saves are 512 KiB (0x80000 bytes) with two block pairs. Each pair
consists of a small block (trainer/party data) and a big block (PC storage).

Pokemon data uses PRNG-seeded XOR encryption (seed=checksum for block data,
seed=PID for battle stats) and 24 block permutations.

Save-level integrity uses CRC-16-CCITT.

References:
  - https://bulbapedia.bulbagarden.net/wiki/Save_data_structure_(Generation_IV)
  - https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9mon_data_structure_(Generation_IV)
  - PKHeX.Core SAV4.cs, PokeCrypto4.cs
"""

from __future__ import annotations

import logging
import struct

from pokesave.detect import size_within_tolerance
from pokesave.crypto.gen4 import (
    crc16_ccitt,
    decrypt_battle_stats,
    decrypt_pokemon_blocks,
    get_block_order,
    pokemon_checksum,
)
from pokesave.data.abilities import ABILITY_NAMES
from pokesave.data.items import GEN4_ITEMS
from pokesave.data.moves import MOVE_NAMES
from pokesave.data.natures import NATURE_NAMES
from pokesave.data.species import SPECIES_NAMES
from pokesave.encoding.gen4 import decode_string
from pokesave.data.growth import level_from_exp
from pokesave.data.locations import location_name
from pokesave.models import (
    EVs,
    Item,
    IVs,
    Move,
    Playtime,
    Pokemon,
    SaveFile,
    Stats,
    Trainer,
)
from pokesave.parsers.base import BaseParser, ds_date

logger = logging.getLogger(__name__)

_SAVE_SIZE = 0x80000  # 512 KiB

# General (small) and storage (big) block sizes per game.
_DP_SMALL = 0xC100
_DP_BIG = 0x121E0
_PT_SMALL = 0xCF2C
_PT_BIG = 0x121E4
_HGSS_SMALL = 0xF628
_HGSS_BIG = 0x12310

_BACKUP_OFFSET = 0x40000

_FOOTER_SIZE_SINNOH = 0x14  # DP / Platinum
_FOOTER_SIZE_HGSS = 0x10

# HGSS leaves a gap after the general block; storage starts here in each half.
_HGSS_STORAGE_OFFSET = 0xF700

_BOX_POKEMON_SIZE = 136
_PARTY_POKEMON_SIZE = 236
_SINGLE_BLOCK_SIZE = 32

_NUM_BOXES = 18
_POKEMON_PER_BOX = 30

# Event flags, offset inside the general block.
_EVENT_FLAG_OFFSET = {"Diamond/Pearl": 0xFDC, "Platinum": 0xFEC, "HeartGold/SoulSilver": 0x10C4}

# Day-Care: two party-sized slots in the general block; each starts with the
# 0x88-byte box record (PKHeX SAV4DP/SAV4Pt/SAV4HGSS DaycareOffset).
_DAYCARE_OFFSET = {"Diamond/Pearl": 0x141C, "Platinum": 0x1654, "HeartGold/SoulSilver": 0x15FC}
_DAYCARE_SLOT_SIZE = 0xEC

# Box names: 18 names of 40 bytes in the storage block, after the box data
# (PKHeX SAV4Sinnoh BOX_NAME = 4 + 18 * 0xFF0; SAV4HGSS BOX_NAME = 0x12008).
_BOX_NAME_OFFSET_SINNOH = 4 + 18 * 30 * 0x88
_BOX_NAME_OFFSET_HGSS = 0x12008
_BOX_NAME_LENGTH = 40

_DP_PARTY_OFFSET = 0x94
_PT_PARTY_OFFSET = 0x9C
_HGSS_PARTY_OFFSET = 0x94

# PC storage offset within the big block.
# DP/Pt: +4 skips the current-box u32; boxes are packed 30*136.
# HGSS: box data starts at offset 0 of the storage block, each box padded
# to 0x1000 (30*136 + 0x10). PKHeX SAV4HGSS.GetBoxOffset.
_PC_OFFSET = 0x04
_HGSS_PC_OFFSET = 0
_HGSS_BOX_STRIDE = 0x1000

_DP_TRAINER_NAME_OFFSET = 0x64
_PT_TRAINER_NAME_OFFSET = 0x68
_HGSS_TRAINER_NAME_OFFSET = 0x64

_DP_TID_OFFSET = 0x74
_PT_TID_OFFSET = 0x78
_HGSS_TID_OFFSET = 0x74

_BALL_NAMES: dict[int, str] = {
    1: "Master Ball",
    2: "Ultra Ball",
    3: "Great Ball",
    4: "Poke Ball",
    5: "Safari Ball",
    6: "Net Ball",
    7: "Dive Ball",
    8: "Nest Ball",
    9: "Repeat Ball",
    10: "Timer Ball",
    11: "Luxury Ball",
    12: "Premier Ball",
    13: "Dusk Ball",
    14: "Heal Ball",
    15: "Quick Ball",
    16: "Cherish Ball",
    # HGSS balls (stored in the HGSS ball byte, PK4 0x86); PKHeX Ball enum
    17: "Fast Ball",
    18: "Level Ball",
    19: "Lure Ball",
    20: "Heavy Ball",
    21: "Love Ball",
    22: "Friend Ball",
    23: "Moon Ball",
    24: "Sport Ball",
}


def _safe_species_name(species_id: int) -> str:
    return SPECIES_NAMES.get(species_id, f"Pokemon #{species_id}")


def _safe_move_name(move_id: int) -> str:
    return MOVE_NAMES.get(move_id, f"Move #{move_id}")


def _safe_item_name(item_id: int) -> str:
    return GEN4_ITEMS.get(item_id, f"Item #{item_id}")


def _safe_nature_name(nature_id: int) -> str:
    return NATURE_NAMES.get(nature_id, f"Nature #{nature_id}")


class Gen4Parser(BaseParser):
    """Parser for Generation IV Pokemon save files."""

    def parse(self, data: bytes) -> SaveFile:
        """Parse a Gen 4 save file into a structured SaveFile model."""
        if len(data) == 2 * _SAVE_SIZE:
            data = data[:_SAVE_SIZE]  # 1 MiB flash dump; the save is the first half
        if not size_within_tolerance(len(data), _SAVE_SIZE):
            raise ValueError(
                f"Gen 4 save file must be 524288 bytes (512 KiB) ±5%, got {len(data)}"
            )
        data = data[:_SAVE_SIZE]  # drop emulator padding

        game = self.detect_version(data)
        small_size, big_size = self._get_block_sizes(game)
        active_small_offset, active_big_offset = self._get_active_offsets(
            data, small_size, big_size, game
        )
        small_block = data[active_small_offset : active_small_offset + small_size]
        big_block = data[active_big_offset : active_big_offset + big_size]

        return SaveFile(
            generation=4,
            game=game,
            trainer=self._parse_trainer(small_block, game),
            party=self._parse_party(small_block, game),
            boxes=self._parse_pc_boxes(big_block, game),
            bag=self._parse_bag(small_block, game),
            daycare=self._parse_daycare(small_block, game),
            box_names=self._parse_box_names(big_block, game),
            # 2912 flags in the general block (PKHeX SAV4DP / SAV4Pt / SAV4HGSS).
            event_flags=bytes(small_block[_EVENT_FLAG_OFFSET[game] :][: 2912 // 8])
            if game in _EVENT_FLAG_OFFSET else None,
        )

    def validate_checksum(self, data: bytes) -> bool:
        """Validate CRC-16-CCITT checksums on the save blocks."""
        game = self.detect_version(data)
        small_size, big_size = self._get_block_sizes(game)
        footer_size = self._get_footer_size(game)
        storage_offset = self._get_storage_offset(game, small_size)

        # The CRC is the last 2 bytes of the footer.
        crc_rel = footer_size - 2

        all_valid = True

        for base in (0, _BACKUP_OFFSET):
            small_start = base
            footer_start = small_start + small_size - footer_size
            if footer_start + footer_size <= len(data):
                stored_crc = struct.unpack_from("<H", data, footer_start + crc_rel)[0]
                block_data = data[small_start : small_start + small_size - footer_size]
                computed_crc = crc16_ccitt(block_data)
                if stored_crc != computed_crc:
                    logger.warning(
                        "Small block CRC mismatch at base 0x%X "
                        "(stored=0x%04X, computed=0x%04X)",
                        base,
                        stored_crc,
                        computed_crc,
                    )
                    all_valid = False

            big_start = base + storage_offset
            big_footer_start = big_start + big_size - footer_size
            if big_footer_start + footer_size <= len(data):
                stored_crc = struct.unpack_from("<H", data, big_footer_start + crc_rel)[0]
                block_data = data[big_start : big_start + big_size - footer_size]
                computed_crc = crc16_ccitt(block_data)
                if stored_crc != computed_crc:
                    logger.warning(
                        "Big block CRC mismatch at base 0x%X "
                        "(stored=0x%04X, computed=0x%04X)",
                        base,
                        stored_crc,
                        computed_crc,
                    )
                    all_valid = False

        return all_valid

    def detect_version(self, data: bytes) -> str:
        """Detect the specific Gen 4 game version.

        Checks the backup block footer at 0x40000 for GeneralSize and SDK magic.
        """
        if self._check_footer(data, _DP_SMALL):
            return "Diamond/Pearl"
        if self._check_footer(data, _PT_SMALL):
            return "Platinum"
        if self._check_footer(data, _HGSS_SMALL):
            return "HeartGold/SoulSilver"
        return "Unknown Gen 4"

    def _check_footer(self, data: bytes, general_size: int) -> bool:
        """Check if the footer matches the expected GeneralSize.

        Checks both primary (0x0) and backup (0x40000) blocks. The footer
        at offset general_size - 0xC stores the block size, and the SDK
        date stamp at general_size - 0x8 must be non-zero.
        """
        for block_base in (0x0, _BACKUP_OFFSET):
            footer_offset = block_base + general_size
            size_offset = footer_offset - 0xC
            stamp_offset = footer_offset - 0x8

            if size_offset + 4 > len(data) or size_offset < 0:
                continue

            block_size = struct.unpack_from("<I", data, size_offset)[0]
            if block_size != general_size:
                continue

            if stamp_offset + 4 <= len(data):
                stamp = struct.unpack_from("<I", data, stamp_offset)[0]
                if stamp != 0:
                    return True

        return False

    def _get_block_sizes(self, game: str) -> tuple[int, int]:
        """Return (small_block_size, big_block_size) for the given game."""
        if "Diamond" in game or "Pearl" in game:
            return (_DP_SMALL, _DP_BIG)
        if "Platinum" in game:
            return (_PT_SMALL, _PT_BIG)
        if "HeartGold" in game or "SoulSilver" in game:
            return (_HGSS_SMALL, _HGSS_BIG)
        return (_DP_SMALL, _DP_BIG)

    def _get_footer_size(self, game: str) -> int:
        if "HeartGold" in game or "SoulSilver" in game:
            return _FOOTER_SIZE_HGSS
        return _FOOTER_SIZE_SINNOH

    def _get_storage_offset(self, game: str, small_size: int) -> int:
        """Return the storage block offset within a partition.

        For DP/Pt the storage block immediately follows the general block.
        For HGSS there is a gap; the storage block starts at 0xF700.
        """
        if "HeartGold" in game or "SoulSilver" in game:
            return _HGSS_STORAGE_OFFSET
        return small_size

    def _get_active_offsets(
        self, data: bytes, small_size: int, big_size: int, game: str
    ) -> tuple[int, int]:
        """Determine active save block offsets by comparing save counters.

        PKHeX picks the general and storage partitions independently.
        Returns (small_block_offset, big_block_offset).
        """
        storage_offset = self._get_storage_offset(game, small_size)
        footer_size = self._get_footer_size(game)

        def _crc_ok(start: int, size: int) -> bool:
            if start + size > len(data):
                return False
            stored = struct.unpack_from("<H", data, start + size - 2)[0]
            return stored == crc16_ccitt(data[start : start + size - footer_size])

        def _newer_is_backup(block_start: int, block_size: int) -> bool:
            # When only one copy passes its CRC, the game loads that one.
            primary_ok = _crc_ok(block_start, block_size)
            backup_ok = _crc_ok(block_start + _BACKUP_OFFSET, block_size)
            if primary_ok != backup_ok:
                return backup_ok
            # Otherwise the newer copy, per PKHeX SAV4.GetActiveBlock: counters
            # sit 0x14 bytes before the block end (major, then minor).
            pos = block_start + block_size - 0x14
            backup = pos + _BACKUP_OFFSET
            if backup + 8 > len(data):
                return False
            for rel in (0, 4):
                result = _compare_counters(
                    struct.unpack_from("<I", data, pos + rel)[0],
                    struct.unpack_from("<I", data, backup + rel)[0],
                )
                if result is not None:
                    return result == 1
            return False  # identical counters: use the primary, like PKHeX

        small_off = _BACKUP_OFFSET if _newer_is_backup(0, small_size) else 0
        big_off = (
            _BACKUP_OFFSET + storage_offset
            if _newer_is_backup(storage_offset, big_size)
            else storage_offset
        )

        return (small_off, big_off)

    def _get_party_offset(self, game: str) -> int:
        if "Platinum" in game:
            return _PT_PARTY_OFFSET
        if "HeartGold" in game or "SoulSilver" in game:
            return _HGSS_PARTY_OFFSET
        return _DP_PARTY_OFFSET

    def _get_trainer_offsets(self, game: str) -> tuple[int, int]:
        """Return (name_offset, tid_offset) for the given game."""
        if "Platinum" in game:
            return (_PT_TRAINER_NAME_OFFSET, _PT_TID_OFFSET)
        if "HeartGold" in game or "SoulSilver" in game:
            return (_HGSS_TRAINER_NAME_OFFSET, _HGSS_TID_OFFSET)
        return (_DP_TRAINER_NAME_OFFSET, _DP_TID_OFFSET)

    def _parse_trainer(self, small_block: bytes, game: str) -> Trainer:
        name_offset, tid_offset = self._get_trainer_offsets(game)
        platinum = "Platinum" in game

        # 8 two-byte characters.
        name = decode_string(small_block[name_offset : name_offset + 16])
        tid = struct.unpack_from("<H", small_block, tid_offset)[0]
        sid = struct.unpack_from("<H", small_block, tid_offset + 2)[0]

        gender_offset = 0x80 if platinum else 0x7C
        if gender_offset < len(small_block):
            gender = "Female" if small_block[gender_offset] == 1 else "Male"
        else:
            gender = "Unknown"

        # Hours (u16), minutes (u8), seconds (u8).
        playtime_offset = 0x8A if platinum else 0x86

        hours = 0
        minutes = 0
        seconds = 0
        if playtime_offset + 4 <= len(small_block):
            hours = struct.unpack_from("<H", small_block, playtime_offset)[0]
            minutes = small_block[playtime_offset + 2]
            seconds = small_block[playtime_offset + 3]

        money_offset = 0x7C if platinum else 0x78
        money = 0
        if money_offset + 4 <= len(small_block):
            money = struct.unpack_from("<I", small_block, money_offset)[0]

        # Playtime tells an untouched save's 0xFF badge byte from a full set.
        badges = self._parse_badges(small_block, game, hours, minutes)
        pokedex_owned, pokedex_seen = self._parse_pokedex(small_block, game)

        return Trainer(
            name=name,
            id=tid,
            secret_id=sid,
            gender=gender,
            money=money,
            badges=badges,
            playtime=Playtime(hours=hours, minutes=minutes, seconds=seconds),
            pokedex_owned=pokedex_owned,
            pokedex_seen=pokedex_seen,
        )

    def _parse_badges(
        self, small_block: bytes, game: str, hours: int = 0, minutes: int = 0
    ) -> list[str]:
        """Parse badge data from the trainer block.

        PKHeX: General[Trainer1 + 0x1A] is the Johto/Sinnoh badge byte.
        HGSS Kanto badges are at Trainer1 + 0x1F (Badges16), not the next byte.
        Uninitialized 0xFF on a 0:00 playtime save is not a full badge set.
        """
        # Brand-new dumps have 0xFFFF playtime and 0xFFFFFFFF money.
        uninitialized = hours > 999

        def from_byte(byte: int, names: list[str]) -> list[str]:
            if uninitialized and byte == 0xFF:
                return []
            return [name for i, name in enumerate(names) if byte & (1 << i)]

        if "Platinum" in game:
            badge_offset = 0x82  # Trainer1 0x68 + 0x1A
        else:
            badge_offset = 0x7E  # Trainer1 0x64 + 0x1A

        if "HeartGold" in game or "SoulSilver" in game:
            badge_names_johto = [
                "Zephyr", "Hive", "Plain", "Fog",
                "Storm", "Mineral", "Glacier", "Rising",
            ]
            badge_names_kanto = [
                "Boulder", "Cascade", "Thunder", "Rainbow",
                "Soul", "Marsh", "Volcano", "Earth",
            ]
            kanto_offset = 0x83  # Trainer1 + 0x1F
            if badge_offset >= len(small_block) or kanto_offset >= len(small_block):
                return []
            badges = from_byte(small_block[badge_offset], badge_names_johto)
            badges.extend(from_byte(small_block[kanto_offset], badge_names_kanto))
            return badges

        badge_names = [
            "Coal", "Forest", "Cobble", "Fen",
            "Relic", "Mine", "Icicle", "Beacon",
        ]
        if badge_offset >= len(small_block):
            return []
        return from_byte(small_block[badge_offset], badge_names)

    def _parse_pokedex(
        self, small_block: bytes, game: str
    ) -> tuple[int, int]:
        """Not read yet: the Pokedex offsets haven't been mapped for Gen 4."""
        return (0, 0)

    def _parse_box_names(self, big_block: bytes, game: str) -> dict[int, str]:
        hgss = "HeartGold" in game or "SoulSilver" in game
        base = _BOX_NAME_OFFSET_HGSS if hgss else _BOX_NAME_OFFSET_SINNOH
        return {
            i: decode_string(big_block[base + i * _BOX_NAME_LENGTH : base + (i + 1) * _BOX_NAME_LENGTH])
            for i in range(18)
        }

    def _parse_daycare(self, small_block: bytes, game: str) -> list[Pokemon]:
        """The Pokémon at the Day-Care (two slots)."""
        base = next((off for name, off in _DAYCARE_OFFSET.items() if name in game), None)
        if base is None:
            return []
        found: list[Pokemon] = []
        for i in range(2):
            start = base + i * _DAYCARE_SLOT_SIZE
            record = small_block[start : start + _BOX_POKEMON_SIZE]
            if len(record) < _BOX_POKEMON_SIZE or not any(record):
                continue
            pkmn = self._parse_pokemon(record, is_party=False, location="Day-Care")
            if pkmn is not None:
                pkmn.slot = len(found)
                found.append(pkmn)
        return found

    def _parse_party(self, small_block: bytes, game: str) -> list[Pokemon]:
        party_offset = self._get_party_offset(game)

        if party_offset + 4 > len(small_block):
            return []

        # The count (u32) sits right before the first Pokemon.
        party_count = struct.unpack_from("<I", small_block, party_offset)[0]
        if party_count > 6:
            # Garbage in the upper bytes; fall back to the low byte.
            party_count = min(small_block[party_offset], 6)

        pokemon_start = party_offset + 4
        party = []

        for i in range(party_count):
            offset = pokemon_start + i * _PARTY_POKEMON_SIZE
            if offset + _PARTY_POKEMON_SIZE > len(small_block):
                break

            pkmn_data = small_block[offset : offset + _PARTY_POKEMON_SIZE]
            try:
                pkmn = self._parse_pokemon(pkmn_data, is_party=True, location="party")
                if pkmn is not None:
                    pkmn.slot = i
                    party.append(pkmn)
            except Exception as e:
                logger.warning(
                    "Failed to parse party Pokemon %d at offset 0x%X: %s",
                    i,
                    offset,
                    e,
                )

        return party

    def _parse_pc_boxes(
        self, big_block: bytes, game: str
    ) -> dict[str, list[Pokemon]]:
        """PC boxes: 18 boxes x 30 Pokemon x 136 bytes."""
        boxes: dict[str, list[Pokemon]] = {}

        # HGSS: each box is padded to 0x1000. DP/Pt: packed 30*136 after u32.
        hgss = "HeartGold" in game or "SoulSilver" in game
        pc_data_offset = _HGSS_PC_OFFSET if hgss else _PC_OFFSET

        for box_idx in range(_NUM_BOXES):
            box_name = f"Box {box_idx + 1}"
            box_pokemon: list[Pokemon] = []

            for slot in range(_POKEMON_PER_BOX):
                if hgss:
                    offset = pc_data_offset + box_idx * _HGSS_BOX_STRIDE + slot * _BOX_POKEMON_SIZE
                else:
                    offset = pc_data_offset + (
                        box_idx * _POKEMON_PER_BOX + slot
                    ) * _BOX_POKEMON_SIZE

                if offset + _BOX_POKEMON_SIZE > len(big_block):
                    break

                pkmn_data = big_block[offset : offset + _BOX_POKEMON_SIZE]

                pid = struct.unpack_from("<I", pkmn_data, 0)[0]
                if pid == 0:
                    # PID 0 is valid; a zero checksum too means an empty slot.
                    checksum = struct.unpack_from("<H", pkmn_data, 0x06)[0]
                    if checksum == 0:
                        continue

                try:
                    pkmn = self._parse_pokemon(
                        pkmn_data, is_party=False, location=box_name
                    )
                    if pkmn is not None:
                        pkmn.box = box_idx
                        pkmn.slot = slot
                        box_pokemon.append(pkmn)
                except Exception as e:
                    logger.warning(
                        "Failed to parse box %d slot %d: %s",
                        box_idx + 1,
                        slot,
                        e,
                    )

            boxes[box_name] = box_pokemon

        return boxes

    def _parse_pokemon(
        self, pkmn_data: bytes, is_party: bool, location: str
    ) -> Pokemon | None:
        """One Pokemon record: 136 bytes in a box, 236 in the party.

        Returns None for an empty or unreadable slot.
        """
        expected_size = _PARTY_POKEMON_SIZE if is_party else _BOX_POKEMON_SIZE
        if len(pkmn_data) < expected_size:
            return None

        # 8-byte header: PID, unused u16, checksum.
        pid = struct.unpack_from("<I", pkmn_data, 0x00)[0]
        stored_checksum = struct.unpack_from("<H", pkmn_data, 0x06)[0]

        encrypted_blocks = pkmn_data[0x08:0x88]
        try:
            decrypted_blocks = decrypt_pokemon_blocks(encrypted_blocks, stored_checksum)
        except Exception as e:
            logger.warning(
                "Block decryption failed for Pokemon PID=0x%08X: %s", pid, e
            )
            return None

        # A mismatch means leftover or corrupt data, not a Pokemon.
        computed_checksum = pokemon_checksum(decrypted_blocks)
        if computed_checksum != stored_checksum:
            return None

        a_off, b_off, c_off, d_off = get_block_order(pid)

        block_a = decrypted_blocks[a_off : a_off + _SINGLE_BLOCK_SIZE]
        block_b = decrypted_blocks[b_off : b_off + _SINGLE_BLOCK_SIZE]
        block_c = decrypted_blocks[c_off : c_off + _SINGLE_BLOCK_SIZE]
        block_d = decrypted_blocks[d_off : d_off + _SINGLE_BLOCK_SIZE]

        species_id = struct.unpack_from("<H", block_a, 0x00)[0]
        held_item_id = struct.unpack_from("<H", block_a, 0x02)[0]
        otid = struct.unpack_from("<I", block_a, 0x04)[0]
        experience = struct.unpack_from("<I", block_a, 0x08)[0]
        friendship = block_a[0x0C]
        ability_id = block_a[0x0D]

        ev_hp = block_a[0x10]
        ev_atk = block_a[0x11]
        ev_def = block_a[0x12]
        ev_spd = block_a[0x13]
        ev_spa = block_a[0x14]
        ev_spd_def = block_a[0x15]

        if species_id == 0:
            return None

        tid = otid & 0xFFFF
        sid = (otid >> 16) & 0xFFFF

        move_ids = [
            struct.unpack_from("<H", block_b, i * 2)[0] for i in range(4)
        ]
        move_pps = [block_b[0x08 + i] for i in range(4)]

        iv_bitfield = struct.unpack_from("<I", block_b, 0x10)[0]
        iv_hp = iv_bitfield & 0x1F
        iv_atk = (iv_bitfield >> 5) & 0x1F
        iv_def = (iv_bitfield >> 10) & 0x1F
        iv_spd = (iv_bitfield >> 15) & 0x1F
        iv_spa = (iv_bitfield >> 20) & 0x1F
        iv_spd_def = (iv_bitfield >> 25) & 0x1F
        is_egg = bool((iv_bitfield >> 30) & 0x1)
        is_nicknamed = bool((iv_bitfield >> 31) & 0x1)

        nature_id = pid % 25

        nickname_raw = block_c[0x00:0x16]  # 11 characters
        origin_game_id = block_c[0x17]

        ot_name_raw = block_d[0x00:0x10]  # 8 characters
        # Egg date at 0x10, met date at 0x13 (year-2000, month, day).
        # Egg/met locations. DP fields (PK4 0x7E/0x80) hold 3002 "Faraway
        # place" for any location that doesn't exist in Diamond/Pearl; Pt/HGSS
        # write the real one to the extended fields in block B (PK4 0x44/0x46).
        # PKHeX G4PKM prefers the extended value when it's non-zero.
        egg_location_dp = struct.unpack_from("<H", block_d, 0x16)[0]
        met_location_dp = struct.unpack_from("<H", block_d, 0x18)[0]
        egg_location_ext = struct.unpack_from("<H", block_b, 0x1C)[0]
        met_location_ext = struct.unpack_from("<H", block_b, 0x1E)[0]
        egg_location = egg_location_ext or egg_location_dp
        met_location_id = met_location_ext or met_location_dp
        pokerus_byte = block_d[0x1A]
        # DP/Pt ball at PK4 0x83; HGSS-only balls at 0x86. PKHeX shows the larger.
        ball_id = max(block_d[0x1B], block_d[0x1E])
        # Bits 0-6 are the met level, bit 7 the OT gender.
        met_level = block_d[0x1C] & 0x7F

        shiny_val = tid ^ sid ^ ((pid >> 16) & 0xFFFF) ^ (pid & 0xFFFF)
        is_shiny = shiny_val < 8
        has_pokerus = pokerus_byte != 0

        nickname = decode_string(nickname_raw)
        ot_name = decode_string(ot_name_raw)
        species_name = _safe_species_name(species_id)
        nature_name = _safe_nature_name(nature_id)

        moves: list[Move] = []
        for i in range(4):
            if move_ids[i] != 0:
                moves.append(
                    Move(
                        name=_safe_move_name(move_ids[i]),
                        pp=move_pps[i],
                    )
                )

        held_item = _safe_item_name(held_item_id) if held_item_id != 0 else None
        pokeball = _BALL_NAMES.get(ball_id, f"Ball #{ball_id}")
        met_loc_name = location_name(4, met_location_id)
        ability_name = ABILITY_NAMES.get(ability_id, f"Ability #{ability_id}")

        hp = None
        max_hp = None
        stats = None

        if is_party:
            # Party records add 100 bytes of battle stats, encrypted by PID:
            decrypted_stats = decrypt_battle_stats(pkmn_data[0x88:0xEC], pid)
            # 0x00: Status condition (u32)
            # 0x04: Level (u8)
            # 0x05: Capsule index (u8)
            # 0x06: Current HP (u16)
            # 0x08: Max HP (u16)
            # 0x0A: Atk (u16)
            # 0x0C: Def (u16)
            # 0x0E: Spd (u16)
            # 0x10: SpA (u16)
            # 0x12: SpD (u16)
            level = decrypted_stats[0x04]
            hp = struct.unpack_from("<H", decrypted_stats, 0x06)[0]
            max_hp = struct.unpack_from("<H", decrypted_stats, 0x08)[0]
            stat_atk = struct.unpack_from("<H", decrypted_stats, 0x0A)[0]
            stat_def = struct.unpack_from("<H", decrypted_stats, 0x0C)[0]
            stat_spd = struct.unpack_from("<H", decrypted_stats, 0x0E)[0]
            stat_spa = struct.unpack_from("<H", decrypted_stats, 0x10)[0]
            stat_spd_def = struct.unpack_from("<H", decrypted_stats, 0x12)[0]

            stats = Stats(
                hp=max_hp,
                attack=stat_atk,
                defense=stat_def,
                speed=stat_spd,
                sp_attack=stat_spa,
                sp_defense=stat_spd_def,
            )
        else:
            # Box records don't store a level.
            level = level_from_exp(species_id, experience)

        return Pokemon(
            species=species_name,
            species_id=species_id,
            nickname=nickname if is_nicknamed else None,
            level=level,
            moves=moves,
            hp=hp,
            max_hp=max_hp,
            stats=stats,
            evs=EVs(
                hp=ev_hp,
                attack=ev_atk,
                defense=ev_def,
                speed=ev_spd,
                sp_attack=ev_spa,
                sp_defense=ev_spd_def,
            ),
            ivs=IVs(
                hp=iv_hp,
                attack=iv_atk,
                defense=iv_def,
                speed=iv_spd,
                sp_attack=iv_spa,
                sp_defense=iv_spd_def,
            ),
            held_item=held_item,
            ability=ability_name,
            nature=nature_name,
            friendship=friendship,
            ot_name=ot_name,
            ot_id=tid,
            met_location=met_loc_name,
            met_level=met_level,
            pokeball=pokeball,
            pokerus=has_pokerus,
            is_shiny=is_shiny,
            is_egg=is_egg,
            location=location,
            pid=pid,
            ot_sid=sid,
            met_location_id=met_location_id,
            egg_location_id=egg_location,
            met_date=ds_date(block_d[0x13:0x16]),
            origin_game_id=origin_game_id,
        )

    def _parse_bag(
        self, small_block: bytes, game: str
    ) -> dict[str, list[Item]]:
        """Not read yet: returns empty pockets until the bag offsets are mapped."""
        pocket_names = [
            "Items", "Medicine", "Poke Balls", "TMs/HMs",
            "Berries", "Mail", "Battle Items", "Key Items",
        ]
        return {name: [] for name in pocket_names}


def _compare_counters(primary: int, backup: int) -> int | None:
    """Which save copy is newer: 0 primary, 1 backup, None if tied.

    Mirrors PKHeX SAV4BlockDetection.CompareCounters: 0xFFFFFFFF means the
    copy was never written (erased flash), so the other copy wins unless the
    counter could have rolled over.
    """
    if primary == 0xFFFFFFFF and backup != 0xFFFFFFFE:
        return 1
    if backup == 0xFFFFFFFF and primary != 0xFFFFFFFE:
        return 0
    if primary > backup:
        return 0
    if primary < backup:
        return 1
    return None
