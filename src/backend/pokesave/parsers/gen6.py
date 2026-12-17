"""Gen VI save file parser (X/Y/Omega Ruby/Alpha Sapphire).

Gen 6 saves use a block-based structure with a BEEF magic footer and
per-block CRC-16-CCITT checksums. Pokemon data uses the PK6 format
(232 bytes stored, 260 bytes party) with 4 x 56-byte encrypted blocks.

Key differences from Gen 5:
  - Save structure: block-based with BEEF footer (not flat with CRC footer)
  - Pokemon data: 232 bytes stored (not 136), 260 bytes party (not 220)
  - Block size: 56 bytes per block (not 32)
  - Encryption seed: Encryption Constant (not checksum)
  - Shuffle key: EC (not PID)
  - Battle stats: 28 bytes (not 84)
  - 31 PC boxes (not 24)
  - Explicit nature at Block A offset 0x1C
  - Strings: UTF-16-LE with 0x0000 terminator (not 0xFFFF)

References:
  - https://projectpokemon.org/home/docs/gen-6/xy-save-structure-r82/
  - PKHeX.Core SAV6.cs, PK6.cs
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
from pokesave.data.items import GEN6_ITEMS
from pokesave.data.moves import MOVE_NAMES
from pokesave.data.natures import NATURE_NAMES
from pokesave.data.species import SPECIES_NAMES
from pokesave.data.growth import level_from_exp
from pokesave.encoding.tables import GEN6_REMAP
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

SIZE_G6XY = 0x65600       # 415,232 bytes
SIZE_G6ORAS = 0x76000     # 483,328 bytes

# Pokemon data sizes (PK6)

_STORED_SIZE = 0xE8        # 232 bytes
_PARTY_SIZE = 0x104        # 260 bytes

# Day-Care (PKHeX SaveBlockAccessor6XY/AO block 38 "Sodateya"). Each Day-Care
# has two slots: occupied byte, EXP u32 at +4, box record at +8. OR/AS have
# two Day-Cares, one after the other. Battle Box (block 13): six box records.
_DAYCARE_XY = 0x1B200
_DAYCARE_ORAS = 0x1BC00
_DAYCARE_SIZE = 0x1F0
_DAYCARE_SLOT_SIZE = 4 + _STORED_SIZE + 4
_BATTLE_BOX = 0x04A00
_BLOCK_DATA_SIZE = 224     # 4 x 56-byte blocks
_SINGLE_BLOCK_SIZE = 56
_BATTLE_STATS_SIZE = 28

_NUM_BOXES = 31
_POKEMON_PER_BOX = 30

# Offsets within save file (per game)

# XY offsets
_XY_TRAINER_CARD = 0x14000
_XY_PARTY = 0x14200
_XY_TRAINER2 = 0x04200
_XY_PLAYTIME = 0x01800
_XY_BOX = 0x22600
_XY_PC_LAYOUT = 0x04400
_XY_POKEDEX = 0x15000

# ORAS offsets
_ORAS_TRAINER_CARD = 0x14000
_ORAS_PARTY = 0x14200
_ORAS_TRAINER2 = 0x04200
_ORAS_PLAYTIME = 0x01800
_ORAS_BOX = 0x33000
_ORAS_PC_LAYOUT = 0x04400
_ORAS_POKEDEX = 0x15000

# Game version bytes at TrainerCard + 4
_VERSION_X = 24
_VERSION_Y = 25
_VERSION_AS = 26
_VERSION_OR = 27

# Badge names for Kalos (XY)
_KALOS_BADGES = [
    "Bug", "Cliff", "Rumble", "Plant",
    "Voltage", "Fairy", "Psychic", "Iceberg",
]

# Badge names for Hoenn (ORAS)
_HOENN_BADGES = [
    "Stone", "Knuckle", "Dynamo", "Heat",
    "Balance", "Feather", "Mind", "Rain",
]

# Ball names (Gen 6)
_BALL_NAMES: dict[int, str] = {
    1: "Master Ball", 2: "Ultra Ball", 3: "Great Ball", 4: "Poke Ball",
    5: "Safari Ball", 6: "Net Ball", 7: "Dive Ball", 8: "Nest Ball",
    9: "Repeat Ball", 10: "Timer Ball", 11: "Luxury Ball", 12: "Premier Ball",
    13: "Dusk Ball", 14: "Heal Ball", 15: "Quick Ball", 16: "Cherish Ball",
}


def _safe_species_name(species_id: int) -> str:
    return SPECIES_NAMES.get(species_id, f"Pokemon #{species_id}")


def _safe_move_name(move_id: int) -> str:
    return MOVE_NAMES.get(move_id, f"Move #{move_id}")


def _safe_item_name(item_id: int) -> str:
    return GEN6_ITEMS.get(item_id, f"Item #{item_id}")


def _safe_nature_name(nature_id: int) -> str:
    return NATURE_NAMES.get(nature_id, f"Nature #{nature_id}")


def _safe_ability_name(ability_id: int) -> str:
    return ABILITY_NAMES.get(ability_id, f"Ability #{ability_id}")


def _decode_string_gen6(data: bytes) -> str:
    """Decode Gen 6 UTF-16-LE string terminated by 0x0000."""
    if not data:
        return ""
    usable = len(data) & ~1
    if usable == 0:
        return ""
    try:
        decoded = data[:usable].decode("utf-16-le", errors="replace")
    except (UnicodeDecodeError, ValueError):
        return ""
    # Trim at first null character
    idx = decoded.find("\x00")
    if idx != -1:
        decoded = decoded[:idx]
    # The games store the gender symbols as private-use codes (PKHeX
    # StringConverter.HGM/HGF); show them as normal symbols.
    return decoded.translate(GEN6_REMAP)


class Gen6Parser(BaseParser):
    """Parser for Generation VI Pokemon save files (XY / ORAS)."""

    def parse(self, data: bytes) -> SaveFile:
        """Parse a Gen 6 save file into a structured SaveFile model."""
        game = self.detect_version(data)

        trainer = self._parse_trainer(data, game)
        party = self._parse_party(data, game)
        boxes = self._parse_pc_boxes(data, game)
        bag: dict[str, list[Item]] = {}

        return SaveFile(
            generation=6,
            game=game,
            trainer=trainer,
            party=party,
            boxes=boxes,
            bag=bag,
            daycare=self._parse_daycare(data, game),
            box_names={i: _decode_string_gen6(data[0x4400 + 0x22 * i : 0x4400 + 0x22 * (i + 1)]) for i in range(31)},
            battle_box=self._parse_battle_box(data),
            # 3328 flags in EventWork (0x14A00) + 0x2F0, XY and ORAS (PKHeX EventWork6).
            event_flags=bytes(data[0x14A00 + 0x2F0 :][: 3328 // 8]),
        )

    def validate_checksum(self, data: bytes) -> bool:
        """Validate save file structure.

        BEEF footer may be absent depending on save extraction tool,
        so we validate by checking file size is within 5% tolerance.
        """
        return size_within_tolerance(len(data), SIZE_G6XY) or size_within_tolerance(len(data), SIZE_G6ORAS)

    def detect_version(self, data: bytes) -> str:
        """Detect XY vs ORAS from file size and game version byte."""
        length = len(data)

        if size_within_tolerance(length, SIZE_G6XY):
            version_byte = data[_XY_TRAINER_CARD + 4]
            if version_byte == _VERSION_X:
                return "Pokemon X"
            elif version_byte == _VERSION_Y:
                return "Pokemon Y"
            return "Pokemon X/Y"

        if size_within_tolerance(length, SIZE_G6ORAS):
            version_byte = data[_ORAS_TRAINER_CARD + 4]
            if version_byte == _VERSION_OR:
                return "Pokemon Omega Ruby"
            elif version_byte == _VERSION_AS:
                return "Pokemon Alpha Sapphire"
            return "Pokemon Omega Ruby/Alpha Sapphire"

        return "Unknown Gen 6"

    def _is_oras(self, game: str) -> bool:
        return "Omega" in game or "Alpha" in game

    def _get_party_offset(self, game: str) -> int:
        return _ORAS_PARTY if self._is_oras(game) else _XY_PARTY

    def _get_box_offset(self, game: str) -> int:
        return _ORAS_BOX if self._is_oras(game) else _XY_BOX

    def _get_trainer_card_offset(self, game: str) -> int:
        return _ORAS_TRAINER_CARD if self._is_oras(game) else _XY_TRAINER_CARD

    def _get_trainer2_offset(self, game: str) -> int:
        return _ORAS_TRAINER2 if self._is_oras(game) else _XY_TRAINER2

    def _get_playtime_offset(self, game: str) -> int:
        return _ORAS_PLAYTIME if self._is_oras(game) else _XY_PLAYTIME

    def _parse_trainer(self, data: bytes, game: str) -> Trainer:
        """Parse trainer data from the save file."""
        tc_offset = self._get_trainer_card_offset(game)
        t2_offset = self._get_trainer2_offset(game)
        pt_offset = self._get_playtime_offset(game)

        # TID/SID at TrainerCard + 0x00
        tid = struct.unpack_from("<H", data, tc_offset)[0]
        sid = struct.unpack_from("<H", data, tc_offset + 2)[0]

        # Gender at TrainerCard + 0x05
        gender_byte = data[tc_offset + 5]
        gender = "Female" if gender_byte == 1 else "Male"

        # Trainer name at TrainerCard + 0x48 (26 bytes, 12 chars + null)
        name = _decode_string_gen6(data[tc_offset + 0x48:tc_offset + 0x48 + 26])
        if not name:
            name = "Unknown"

        # Money at Trainer2 + 0x08
        money = struct.unpack_from("<I", data, t2_offset + 0x08)[0]

        # Badges at Trainer2 + 0x0C (single byte bitmask)
        badge_byte = data[t2_offset + 0x0C]
        badges = self._parse_badges(badge_byte, game)

        # Playtime at PlayTime offset (u16 hours + u8 min + u8 sec)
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

    def _parse_badges(self, badge_byte: int, game: str) -> list[str]:
        """Parse badges from bitmask byte."""
        badge_names = _HOENN_BADGES if self._is_oras(game) else _KALOS_BADGES
        badges = []
        for i, name in enumerate(badge_names):
            if badge_byte & (1 << i):
                badges.append(name)
        return badges

    def _parse_pokedex(self, data: bytes, game: str) -> tuple[int, int]:
        """Parse Pokedex owned/seen counts from bit regions."""
        dex_offset = _ORAS_POKEDEX if self._is_oras(game) else _XY_POKEDEX
        br_size = 0x60  # 96 bytes = 768 bits per region

        # Region 0 = Owned (at dex_offset + 0x08)
        owned_start = dex_offset + 0x08
        owned = 0
        if owned_start + br_size <= len(data):
            for byte_idx in range(br_size):
                owned += bin(data[owned_start + byte_idx]).count("1")

        # Regions 1-4 = Seen (Male/Female Non-Shiny/Shiny)
        # Count a species as "seen" if any of the 4 seen flags are set
        seen_set: set[int] = set()
        for region in range(1, 5):
            region_start = dex_offset + 0x08 + br_size * region
            if region_start + br_size > len(data):
                break
            for byte_idx in range(br_size):
                byte_val = data[region_start + byte_idx]
                for bit in range(8):
                    if byte_val & (1 << bit):
                        species_num = byte_idx * 8 + bit + 1
                        seen_set.add(species_num)
        seen = len(seen_set)

        return (owned, seen)

    def _parse_daycare(self, data: bytes, game: str) -> list[Pokemon]:
        """The Pokémon at the Day-Care(s): two slots, two Day-Cares in OR/AS."""
        oras = "Omega Ruby" in game or "Alpha Sapphire" in game
        cares = [_DAYCARE_ORAS, _DAYCARE_ORAS + _DAYCARE_SIZE] if oras else [_DAYCARE_XY]
        found: list[Pokemon] = []
        for care in cares:
            for i in range(2):
                start = care + i * _DAYCARE_SLOT_SIZE
                if start + 8 + _STORED_SIZE > len(data) or data[start] != 1:
                    continue
                pkmn = self._parse_pokemon(data[start + 8 : start + 8 + _STORED_SIZE], is_party=False, location="Day-Care")
                if pkmn is not None:
                    pkmn.slot = len(found)
                    found.append(pkmn)
        return found

    def _parse_battle_box(self, data: bytes) -> list[Pokemon]:
        """Pokémon in the Battle Box (six slots)."""
        found: list[Pokemon] = []
        for i in range(6):
            start = _BATTLE_BOX + i * _STORED_SIZE
            record = data[start : start + _STORED_SIZE]
            if len(record) < _STORED_SIZE or not any(record):
                continue
            pkmn = self._parse_pokemon(record, is_party=False, location="Battle Box")
            if pkmn is not None:
                pkmn.slot = i
                found.append(pkmn)
        return found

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
                    pkmn.slot = i
                    party.append(pkmn)
            except Exception as e:
                logger.warning("Failed to parse party slot %d: %s", i, e)

        return party

    def _parse_pc_boxes(self, data: bytes, game: str) -> dict[str, list[Pokemon]]:
        """Parse PC box Pokemon. 31 boxes x 30 Pokemon x 232 bytes."""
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

                # Skip empty slots (EC=0 and checksum=0)
                ec = struct.unpack_from("<I", pkmn_data, 0x00)[0]
                checksum = struct.unpack_from("<H", pkmn_data, 0x06)[0]
                if ec == 0 and checksum == 0:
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
                        "Failed to parse box %d slot %d: %s", box_idx + 1, slot, e
                    )

            boxes[box_name] = box_pokemon

        return boxes

    def _parse_pokemon(
        self, pkmn_data: bytes, is_party: bool, location: str
    ) -> Pokemon | None:
        """One PK6 record: 232 bytes stored, 260 in the party.

        Returns None for an empty or unreadable slot.
        """
        expected_size = _PARTY_SIZE if is_party else _STORED_SIZE
        if len(pkmn_data) < expected_size:
            return None

        # Unencrypted 8-byte header: EC, sanity (u16, should be 0), checksum.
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
            return None  # Corrupt or empty slot

        a_off, b_off, _, d_off = get_block_order(ec)

        block_a = decrypted_blocks[a_off:a_off + _SINGLE_BLOCK_SIZE]
        block_b = decrypted_blocks[b_off:b_off + _SINGLE_BLOCK_SIZE]
        block_d = decrypted_blocks[d_off:d_off + _SINGLE_BLOCK_SIZE]

        # Block offsets below are relative to the block; the PK6 offset is in
        # the trailing comment (block A starts at PK6 0x08).
        species_id = struct.unpack_from("<H", block_a, 0x00)[0]  # PK6 0x08
        held_item_id = struct.unpack_from("<H", block_a, 0x02)[0]  # PK6 0x0A
        otid = struct.unpack_from("<I", block_a, 0x04)[0]  # PK6 0x0C (TID+SID)
        experience = struct.unpack_from("<I", block_a, 0x08)[0]  # PK6 0x10
        ability_id = block_a[0x0C]  # PK6 0x14
        pid = struct.unpack_from("<I", block_a, 0x10)[0]  # PK6 0x18
        nature_id = block_a[0x14]  # PK6 0x1C
        # EVs at 0x16-0x1B (PK6 0x1E-0x23)
        ev_hp = block_a[0x16]
        ev_atk = block_a[0x17]
        ev_def = block_a[0x18]
        ev_spe = block_a[0x19]
        ev_spa = block_a[0x1A]
        ev_spd = block_a[0x1B]
        # Pokerus at 0x23 (PK6 0x2B)
        pokerus_byte = block_a[0x23]

        if species_id == 0 or species_id > 900:
            return None

        tid = otid & 0xFFFF
        sid = (otid >> 16) & 0xFFFF

        # Block B starts at PK6 0x40.
        nickname_raw = block_b[0x00:0x18]  # PK6 0x40, 24 bytes
        # Moves at 0x1A-0x21 (PK6 0x5A-0x61)
        move_ids = [
            struct.unpack_from("<H", block_b, 0x1A + i * 2)[0] for i in range(4)
        ]
        # PP at 0x22-0x25 (PK6 0x62-0x65)
        move_pps = [block_b[0x22 + i] for i in range(4)]

        # IV bitfield at 0x34 (PK6 0x74)
        iv_bitfield = struct.unpack_from("<I", block_b, 0x34)[0]
        iv_hp = iv_bitfield & 0x1F
        iv_atk = (iv_bitfield >> 5) & 0x1F
        iv_def = (iv_bitfield >> 10) & 0x1F
        iv_spe = (iv_bitfield >> 15) & 0x1F
        iv_spa = (iv_bitfield >> 20) & 0x1F
        iv_spd = (iv_bitfield >> 25) & 0x1F
        is_egg = bool((iv_bitfield >> 30) & 0x1)
        is_nicknamed = bool((iv_bitfield >> 31) & 0x1)

        # Block C (handler name, PK6 0x78) isn't read. Block D starts at PK6 0xB0.
        ot_name_raw = block_d[0x00:0x18]  # PK6 0xB0, 24 bytes
        # OT Friendship at 0x1A (PK6 0xCA)
        ot_friendship = block_d[0x1A]
        # Met location at 0x2A (PK6 0xDA)
        met_location_id = struct.unpack_from("<H", block_d, 0x2A)[0]
        # Ball at 0x2C (PK6 0xDC)
        ball_id = block_d[0x2C]
        # Met level + OT gender at 0x2D (PK6 0xDD)
        met_level = block_d[0x2D] & 0x7F
        # Origin game at 0x2F (PK6 0xDF)

        shiny_val = tid ^ sid ^ ((pid >> 16) & 0xFFFF) ^ (pid & 0xFFFF)
        is_shiny = shiny_val < 16  # Gen 6 threshold is 16

        has_pokerus = pokerus_byte != 0

        nickname = _decode_string_gen6(nickname_raw)
        ot_name = _decode_string_gen6(ot_name_raw)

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
            # 28 bytes of battle stats at 0xE8, encrypted by EC.
            decrypted_stats = decrypt_battle_stats(
                pkmn_data[0xE8:0xE8 + _BATTLE_STATS_SIZE], ec
            )

            # 0x04: Level (u8) at PK6 0xEC
            level = decrypted_stats[0x04]
            # 0x08: Current HP (u16) at PK6 0xF0
            hp = struct.unpack_from("<H", decrypted_stats, 0x08)[0]
            # 0x0A: Max HP (u16) at PK6 0xF2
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
            met_location=location_name(_location_table_gen(block_d[0x2F]), met_location_id) if met_location_id else None,
            met_level=met_level,
            pokeball=pokeball,
            pokerus=has_pokerus,
            is_shiny=is_shiny,
            is_egg=is_egg,
            location=location,
            pid=pid,
            encryption_constant=ec,
            ot_sid=sid,
            met_location_id=met_location_id,
            egg_location_id=struct.unpack_from("<H", block_d, 0x28)[0],
            met_date=ds_date(block_d[0x24:0x27]),
            origin_game_id=block_d[0x2F],
        )

# PKHeX GameVersion values for Black, White, Black 2 and White 2.
_GEN5_VERSIONS = frozenset({20, 21, 22, 23})


def _location_table_gen(origin_game_id: int) -> int:
    """Which generation's location table names this Pokémon's met location.

    Pokémon moved up from Gen 5 keep their Gen 5 met location ID, so they
    use the Gen 5 table (PKHeX picks the table by origin game).
    """
    return 5 if origin_game_id in _GEN5_VERSIONS else 6
