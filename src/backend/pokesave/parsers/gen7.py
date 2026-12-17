"""Gen VII save file parser (Sun/Moon/Ultra Sun/Ultra Moon).

Gen 7 uses the same block-based save structure as Gen 6 with BEEF footer
and CRC-16-CCITT checksums. Pokemon use PK7 format (same layout as PK6:
232 bytes stored, 260 bytes party).

Key differences from Gen 6:
  - Different save file sizes (SM=0x6BE00, USUM=0x6CC00)
  - 32 PC boxes instead of 31
  - No gym badges -- uses island trial stamps instead
  - Different block offsets for trainer/party/box data

Gen 7 trial system (Alola):
  - 7 trial captains + 4 island kahunas
  - Stamps stored as bitmask in Misc block

References:
  - PKHeX.Core SAV7.cs, SAV7SM.cs, SAV7USUM.cs
"""

from __future__ import annotations

import logging
import struct

from pokesave.detect import size_within_tolerance
from pokesave.crypto.gen6 import (
    decrypt_battle_stats,
    decrypt_pokemon_blocks,
    get_block_order,
    pokemon_checksum,
)
from pokesave.data.abilities import ABILITY_NAMES
from pokesave.data.items import GEN7_ITEMS
from pokesave.data.moves import MOVE_NAMES
from pokesave.data.natures import NATURE_NAMES
from pokesave.data.species import SPECIES_NAMES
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
from pokesave.parsers.base import BaseParser

logger = logging.getLogger(__name__)

SIZE_G7SM = 0x6BE00      # 441,856 bytes
SIZE_G7USUM = 0x6CC00    # 445,440 bytes

# Pokemon data sizes (PK7 -- same as PK6)

_STORED_SIZE = 0xE8        # 232 bytes
_PARTY_SIZE = 0x104        # 260 bytes
_BLOCK_DATA_SIZE = 224     # 4 x 56-byte blocks
_SINGLE_BLOCK_SIZE = 56
_BATTLE_STATS_SIZE = 28

_NUM_BOXES = 32
_POKEMON_PER_BOX = 30

# Block offsets -- Gen 7 uses block indices, not fixed offsets.
# These are the known absolute offsets from PKHeX SAV7.cs.

# SM offsets
_SM_ITEMS = 0x00000
_SM_TRAINER1 = 0x00E00     # Trainer situation/position
_SM_TRAINER_CARD = 0x01200  # MyStatus (TID, SID, name, gender)
_SM_PARTY = 0x01400
_SM_EVENT_CONST = 0x01C00
_SM_POKEDEX = 0x02A00
_SM_PC_LAYOUT = 0x04800
_SM_BOX = 0x04E00
_SM_MISC = 0x04000
_SM_PLAYTIME = 0x40C00

# USUM offsets (shifted from SM due to larger MyItem block +0x48 bytes,
# which cascades +0x200 alignment shifts through all subsequent blocks)
_USUM_ITEMS = 0x00000       # Block 00 (same start, but 0xE28 vs 0xDE0 length)
_USUM_TRAINER1 = 0x01000    # Block 01 (+0x200 from SM)
_USUM_TRAINER_CARD = 0x01400  # Block 03 (+0x200)
_USUM_PARTY = 0x01600       # Block 04 (+0x200)
_USUM_EVENT_CONST = 0x01E00  # Block 05 (+0x200)
_USUM_POKEDEX = 0x02C00     # Block 06 (+0x200)
_USUM_PC_LAYOUT = 0x04C00   # Block 13 (+0x400)
_USUM_BOX = 0x05200         # Block 14 (+0x400)
_USUM_MISC = 0x04400        # Block 09 (+0x400)
_USUM_PLAYTIME = 0x41000    # Block 16 (+0x400)

# Island stamp names (SM/USUM), stored in bits 4-18 of Misc+0x08.
# These are passport stamps, not per-trial flags. PKHeX Stamp7 enum:
_ISLAND_STAMPS = [
    "Official Pokemon Trainer",       # Stamp index 0 (bit 4)
    "Melemele Trial Completion",      # Stamp index 1 (bit 5)
    "Akala Trial Completion",         # Stamp index 2 (bit 6)
    "Ula'ula Trial Completion",       # Stamp index 3 (bit 7)
    "Poni Trial Completion",          # Stamp index 4 (bit 8)
    "Island Challenge Completion",    # Stamp index 5 (bit 9)
    "Melemele Pokedex Completion",    # Stamp index 6 (bit 10)
    "Akala Pokedex Completion",       # Stamp index 7 (bit 11)
    "Ula'ula Pokedex Completion",     # Stamp index 8 (bit 12)
    "Poni Pokedex Completion",        # Stamp index 9 (bit 13)
    "Alola Pokedex Completion",       # Stamp index 10 (bit 14)
    "50 Consecutive Single Battle Wins",  # Stamp index 11 (bit 15)
    "50 Consecutive Double Battle Wins",  # Stamp index 12 (bit 16)
    "50 Consecutive Multi Battle Wins",   # Stamp index 13 (bit 17)
    "Poke Finder Pro",                # Stamp index 14 (bit 18)
]

_BALL_NAMES: dict[int, str] = {
    1: "Master Ball", 2: "Ultra Ball", 3: "Great Ball", 4: "Poke Ball",
    5: "Safari Ball", 6: "Net Ball", 7: "Dive Ball", 8: "Nest Ball",
    9: "Repeat Ball", 10: "Timer Ball", 11: "Luxury Ball", 12: "Premier Ball",
    13: "Dusk Ball", 14: "Heal Ball", 15: "Quick Ball", 16: "Cherish Ball",
    17: "Park Ball", 18: "Dream Ball", 19: "Beast Ball",
}


def _safe_species_name(species_id: int) -> str:
    return SPECIES_NAMES.get(species_id, f"Pokemon #{species_id}")


def _safe_move_name(move_id: int) -> str:
    return MOVE_NAMES.get(move_id, f"Move #{move_id}")


def _safe_item_name(item_id: int) -> str:
    return GEN7_ITEMS.get(item_id, f"Item #{item_id}")


def _safe_nature_name(nature_id: int) -> str:
    return NATURE_NAMES.get(nature_id, f"Nature #{nature_id}")


def _safe_ability_name(ability_id: int) -> str:
    return ABILITY_NAMES.get(ability_id, f"Ability #{ability_id}")


def _decode_string_gen7(data: bytes) -> str:
    """Decode Gen 7 UTF-16-LE string terminated by 0x0000."""
    if not data:
        return ""
    usable = len(data) & ~1
    if usable == 0:
        return ""
    try:
        decoded = data[:usable].decode("utf-16-le", errors="replace")
    except (UnicodeDecodeError, ValueError):
        return ""
    idx = decoded.find("\x00")
    if idx != -1:
        return decoded[:idx]
    return decoded


class Gen7Parser(BaseParser):
    """Parser for Generation VII Pokemon save files (SM / USUM)."""

    def parse(self, data: bytes) -> SaveFile:
        """Parse a Gen 7 save file into a structured SaveFile model."""
        game = self.detect_version(data)

        trainer = self._parse_trainer(data, game)
        party = self._parse_party(data, game)
        boxes = self._parse_pc_boxes(data, game)
        bag: dict[str, list[Item]] = {}

        return SaveFile(
            generation=7,
            game=game,
            trainer=trainer,
            party=party,
            boxes=boxes,
            bag=bag,
        )

    def validate_checksum(self, data: bytes) -> bool:
        """Validate save file structure.

        BEEF footer may be absent depending on save extraction tool,
        so we validate by checking file size is within 5% tolerance.
        """
        return size_within_tolerance(len(data), SIZE_G7SM) or size_within_tolerance(len(data), SIZE_G7USUM)

    def detect_version(self, data: bytes) -> str:
        """Detect SM vs USUM from file size and game version byte."""
        length = len(data)

        # When both match (overlap zone), use closest expected size
        use_sm = (
            size_within_tolerance(length, SIZE_G7SM)
            and (not size_within_tolerance(length, SIZE_G7USUM) or abs(length - SIZE_G7SM) <= abs(length - SIZE_G7USUM))
        )
        if use_sm:
            # SM: TrainerCard at 0x01200
            tc_offset = _SM_TRAINER_CARD
            if tc_offset + 5 <= length:
                version_byte = data[tc_offset + 4]
            else:
                version_byte = 0
            if version_byte == 30:
                return "Pokemon Sun"
            elif version_byte == 31:
                return "Pokemon Moon"
            return "Pokemon Sun/Moon"

        if size_within_tolerance(length, SIZE_G7USUM):
            # USUM: TrainerCard at 0x01400 (different from SM)
            tc_offset = _USUM_TRAINER_CARD
            if tc_offset + 5 <= length:
                version_byte = data[tc_offset + 4]
            else:
                version_byte = 0
            if version_byte == 32:
                return "Pokemon Ultra Sun"
            elif version_byte == 33:
                return "Pokemon Ultra Moon"
            return "Pokemon Ultra Sun/Ultra Moon"

        return "Unknown Gen 7"

    def _is_usum(self, game: str) -> bool:
        return "Ultra" in game

    def _get_party_offset(self, game: str) -> int:
        return _USUM_PARTY if self._is_usum(game) else _SM_PARTY

    def _get_box_offset(self, game: str) -> int:
        return _USUM_BOX if self._is_usum(game) else _SM_BOX

    def _get_trainer_card_offset(self, game: str) -> int:
        return _USUM_TRAINER_CARD if self._is_usum(game) else _SM_TRAINER_CARD

    def _get_misc_offset(self, game: str) -> int:
        return _USUM_MISC if self._is_usum(game) else _SM_MISC

    def _get_playtime_offset(self, game: str) -> int:
        return _USUM_PLAYTIME if self._is_usum(game) else _SM_PLAYTIME

    def _parse_trainer(self, data: bytes, game: str) -> Trainer:
        """Parse trainer data from the save file."""
        tc_offset = self._get_trainer_card_offset(game)
        misc_offset = self._get_misc_offset(game)
        pt_offset = self._get_playtime_offset(game)

        # TID/SID at TrainerCard + 0x00
        tid = struct.unpack_from("<H", data, tc_offset)[0]
        sid = struct.unpack_from("<H", data, tc_offset + 2)[0]

        # Gender at TrainerCard + 0x05
        gender_byte = data[tc_offset + 5]
        gender = "Female" if gender_byte == 1 else "Male"

        # Trainer name at TrainerCard + 0x38 (26 bytes)
        # Gen 7 OT name offset is 0x38 within the TrainerCard block
        name = _decode_string_gen7(data[tc_offset + 0x38:tc_offset + 0x38 + 26])
        if not name:
            # Try alternate offset (0x10 for some versions)
            name = _decode_string_gen7(data[tc_offset + 0x10:tc_offset + 0x10 + 26])
        if not name:
            name = "Unknown"

        # Money at Misc + 0x04
        money = 0
        if misc_offset + 8 <= len(data):
            money = struct.unpack_from("<I", data, misc_offset + 0x04)[0]
            if money > 9999999:
                money = 0  # Sanity check

        # Trial stamps at Misc + 0x08 (u32 with 15 stamp bits)
        badges = self._parse_trial_stamps(data, game)

        hours = 0
        minutes = 0
        seconds = 0
        if pt_offset + 4 <= len(data):
            hours = struct.unpack_from("<H", data, pt_offset)[0]
            minutes = data[pt_offset + 2]
            seconds = data[pt_offset + 3]

        pokedex_owned, pokedex_seen = self._parse_pokedex(data, game)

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

    def _parse_trial_stamps(self, data: bytes, game: str) -> list[str]:
        """Parse island stamps from the Misc block.

        The u32 at Misc + 0x08 stores stamps in bits 4-18 (15 bits).
        Extract with: (raw >> 4) & 0x7FFF
        """
        misc_offset = self._get_misc_offset(game)
        stamp_offset = misc_offset + 0x08

        if stamp_offset + 4 > len(data):
            return []

        raw = struct.unpack_from("<I", data, stamp_offset)[0]
        stamp_bits = (raw >> 4) & 0x7FFF  # Extract bits 4-18

        stamps = []
        for i, name in enumerate(_ISLAND_STAMPS):
            if stamp_bits & (1 << i):
                stamps.append(name)
        return stamps

    def _parse_pokedex(self, data: bytes, game: str) -> tuple[int, int]:
        """Parse Pokedex owned/seen counts."""
        dex_offset = _USUM_POKEDEX if self._is_usum(game) else _SM_POKEDEX

        # Owned region at dex_offset + 0x80 (128 bytes = 1024 bits)
        owned_start = dex_offset + 0x80
        owned = 0
        if owned_start + 128 <= len(data):
            for byte_idx in range(128):
                owned += bin(data[owned_start + byte_idx]).count("1")

        # Seen regions at dex_offset + 0xE8 (4 blocks of 0x8C bytes)
        seen_set: set[int] = set()
        seen_start = dex_offset + 0xE8
        block_size = 0x8C
        for region in range(4):
            region_start = seen_start + region * block_size
            if region_start + block_size > len(data):
                break
            for byte_idx in range(block_size):
                byte_val = data[region_start + byte_idx]
                for bit in range(8):
                    if byte_val & (1 << bit):
                        species_num = byte_idx * 8 + bit + 1
                        seen_set.add(species_num)
        seen = len(seen_set)

        return (owned, seen)

    def _parse_party(self, data: bytes, game: str) -> list[Pokemon]:
        """Parse party Pokemon."""
        party_offset = self._get_party_offset(game)
        party: list[Pokemon] = []

        for i in range(6):
            offset = party_offset + i * _PARTY_SIZE
            if offset + _PARTY_SIZE > len(data):
                break

            pkmn_data = data[offset:offset + _PARTY_SIZE]
            try:
                pkmn = self._parse_pokemon(pkmn_data, is_party=True, location="party")
                if pkmn is not None:
                    party.append(pkmn)
            except Exception as e:
                logger.warning("Failed to parse party slot %d: %s", i, e)

        return party

    def _parse_pc_boxes(self, data: bytes, game: str) -> dict[str, list[Pokemon]]:
        """Parse PC box Pokemon. 32 boxes x 30 Pokemon x 232 bytes."""
        boxes: dict[str, list[Pokemon]] = {}
        box_offset = self._get_box_offset(game)

        for box_idx in range(_NUM_BOXES):
            box_name = f"Box {box_idx + 1}"
            box_pokemon: list[Pokemon] = []

            for slot in range(_POKEMON_PER_BOX):
                offset = box_offset + (box_idx * _POKEMON_PER_BOX + slot) * _STORED_SIZE

                if offset + _STORED_SIZE > len(data):
                    break

                pkmn_data = data[offset:offset + _STORED_SIZE]

                ec = struct.unpack_from("<I", pkmn_data, 0x00)[0]
                checksum = struct.unpack_from("<H", pkmn_data, 0x06)[0]
                if ec == 0 and checksum == 0:
                    continue

                try:
                    pkmn = self._parse_pokemon(
                        pkmn_data, is_party=False, location=box_name
                    )
                    if pkmn is not None:
                        box_pokemon.append(pkmn)
                except Exception as e:
                    logger.warning(
                        "Failed to parse box %d slot %d: %s", box_idx + 1, slot, e
                    )

            boxes[box_name] = box_pokemon

        return boxes

    def _parse_pokemon(
        self, pkmn_data: bytes, is_party: bool, location: str
    ) -> Pokemon | None:
        """Parse a single Gen 7 Pokemon (PK7 format).

        PK7 is structurally identical to PK6 (same offsets, same encryption).
        """
        expected_size = _PARTY_SIZE if is_party else _STORED_SIZE
        if len(pkmn_data) < expected_size:
            return None

        # Unencrypted 8-byte header.
        ec = struct.unpack_from("<I", pkmn_data, 0x00)[0]
        stored_checksum = struct.unpack_from("<H", pkmn_data, 0x06)[0]

        encrypted_blocks = pkmn_data[0x08:0xE8]
        try:
            decrypted_blocks = decrypt_pokemon_blocks(encrypted_blocks, ec)
        except Exception as e:
            logger.warning("Block decryption failed for EC=0x%08X: %s", ec, e)
            return None

        computed_checksum = pokemon_checksum(decrypted_blocks)
        if computed_checksum != stored_checksum:
            return None

        a_off, b_off, _, d_off = get_block_order(ec)

        block_a = decrypted_blocks[a_off:a_off + _SINGLE_BLOCK_SIZE]
        block_b = decrypted_blocks[b_off:b_off + _SINGLE_BLOCK_SIZE]
        block_d = decrypted_blocks[d_off:d_off + _SINGLE_BLOCK_SIZE]

        species_id = struct.unpack_from("<H", block_a, 0x00)[0]
        held_item_id = struct.unpack_from("<H", block_a, 0x02)[0]
        otid = struct.unpack_from("<I", block_a, 0x04)[0]
        experience = struct.unpack_from("<I", block_a, 0x08)[0]
        ability_id = block_a[0x0C]
        pid = struct.unpack_from("<I", block_a, 0x10)[0]
        nature_id = block_a[0x14]
        ev_hp = block_a[0x16]
        ev_atk = block_a[0x17]
        ev_def = block_a[0x18]
        ev_spe = block_a[0x19]
        ev_spa = block_a[0x1A]
        ev_spd = block_a[0x1B]
        pokerus_byte = block_a[0x23]

        if species_id == 0 or species_id > 900:
            return None

        tid = otid & 0xFFFF
        sid = (otid >> 16) & 0xFFFF

        nickname_raw = block_b[0x00:0x18]
        move_ids = [
            struct.unpack_from("<H", block_b, 0x1A + i * 2)[0] for i in range(4)
        ]
        move_pps = [block_b[0x22 + i] for i in range(4)]

        iv_bitfield = struct.unpack_from("<I", block_b, 0x34)[0]
        iv_hp = iv_bitfield & 0x1F
        iv_atk = (iv_bitfield >> 5) & 0x1F
        iv_def = (iv_bitfield >> 10) & 0x1F
        iv_spe = (iv_bitfield >> 15) & 0x1F
        iv_spa = (iv_bitfield >> 20) & 0x1F
        iv_spd = (iv_bitfield >> 25) & 0x1F
        is_egg = bool((iv_bitfield >> 30) & 0x1)
        is_nicknamed = bool((iv_bitfield >> 31) & 0x1)

        ot_name_raw = block_d[0x00:0x18]
        ot_friendship = block_d[0x1A]
        met_location_id = struct.unpack_from("<H", block_d, 0x2A)[0]
        ball_id = block_d[0x2C]
        met_level = block_d[0x2D] & 0x7F

        shiny_val = tid ^ sid ^ ((pid >> 16) & 0xFFFF) ^ (pid & 0xFFFF)
        is_shiny = shiny_val < 16

        has_pokerus = pokerus_byte != 0

        nickname = _decode_string_gen7(nickname_raw)
        ot_name = _decode_string_gen7(ot_name_raw)

        species_name = _safe_species_name(species_id)
        nature_name = _safe_nature_name(nature_id)

        moves: list[Move] = []
        for i in range(4):
            if move_ids[i] != 0:
                moves.append(Move(name=_safe_move_name(move_ids[i]), pp=move_pps[i]))

        held_item = _safe_item_name(held_item_id) if held_item_id != 0 else None
        pokeball = _BALL_NAMES.get(ball_id, f"Ball #{ball_id}")
        ability_name = _safe_ability_name(ability_id)

        hp = None
        max_hp = None
        stats = None

        if is_party:
            decrypted_stats = decrypt_battle_stats(
                pkmn_data[0xE8:0xE8 + _BATTLE_STATS_SIZE], ec
            )

            level = decrypted_stats[0x04]
            hp = struct.unpack_from("<H", decrypted_stats, 0x08)[0]
            max_hp = struct.unpack_from("<H", decrypted_stats, 0x0A)[0]
            stat_atk = struct.unpack_from("<H", decrypted_stats, 0x0C)[0]
            stat_def = struct.unpack_from("<H", decrypted_stats, 0x0E)[0]
            stat_spe = struct.unpack_from("<H", decrypted_stats, 0x10)[0]
            stat_spa = struct.unpack_from("<H", decrypted_stats, 0x12)[0]
            stat_spd = struct.unpack_from("<H", decrypted_stats, 0x14)[0]

            stats = Stats(
                hp=max_hp, attack=stat_atk, defense=stat_def,
                speed=stat_spe, sp_attack=stat_spa, sp_defense=stat_spd,
            )
        else:
            level = self._estimate_level(experience)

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
                hp=ev_hp, attack=ev_atk, defense=ev_def,
                speed=ev_spe, sp_attack=ev_spa, sp_defense=ev_spd,
            ),
            ivs=IVs(
                hp=iv_hp, attack=iv_atk, defense=iv_def,
                speed=iv_spe, sp_attack=iv_spa, sp_defense=iv_spd,
            ),
            held_item=held_item,
            ability=ability_name,
            nature=nature_name,
            friendship=ot_friendship,
            ot_name=ot_name,
            ot_id=tid,
            met_location=f"Location #{met_location_id}" if met_location_id else None,
            met_level=met_level,
            pokeball=pokeball,
            pokerus=has_pokerus,
            is_shiny=is_shiny,
            is_egg=is_egg,
            location=location,
        )

    def _estimate_level(self, experience: int) -> int:
        """Estimate Pokemon level from experience using medium-fast growth."""
        if experience <= 0:
            return 1
        level = int(round(experience ** (1.0 / 3.0)))
        return max(1, min(100, level))
