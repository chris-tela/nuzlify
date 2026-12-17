"""Gen III save file parser (Ruby/Sapphire/Emerald/FireRed/LeafGreen).

Gen 3 saves are 128 KiB (0x20000 bytes) with two save blocks of 14 sections
each. Each section is 4096 bytes with a footer containing section ID, checksum,
and save index. Sections are physically shuffled (rotated) on each save.

Pokemon data uses XOR encryption with PID^OTID and 24 substructure permutations.

References:
  - https://bulbapedia.bulbagarden.net/wiki/Save_data_structure_(Generation_III)
  - https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9mon_data_substructures_(Generation_III)
"""

from __future__ import annotations

import logging
import struct

from pokesave.detect import size_within_tolerance
from pokesave.crypto.gen3 import (
    decrypt_pokemon_data,
    get_substructure_order,
    pokemon_checksum,
    section_checksum,
)
from pokesave.data.items import GEN3_ITEMS
from pokesave.data.moves import MOVE_NAMES
from pokesave.data.natures import NATURE_NAMES
from pokesave.data.species import SPECIES_NAMES, gen3_species_to_national
from pokesave.encoding.gen3 import decode_string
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
from pokesave.parsers.base import BaseParser

logger = logging.getLogger(__name__)

_SECTOR_SIZE = 0x1000  # 4096 bytes per sector
_NUM_SECTORS = 14
_BLOCK_SIZE = _SECTOR_SIZE * _NUM_SECTORS  # 0xE000

_DATA_SIZE = 3968  # usable data payload per section (0x000-0xF7F)

# Footer offsets within a sector (relative to sector start)
_FOOTER_SECTION_ID = 0xFF4
_FOOTER_CHECKSUM = 0xFF6
_FOOTER_SIGNATURE = 0xFF8  # always 0x08012025
_FOOTER_SAVE_COUNTER = 0xFFC

_BOX_POKEMON_SIZE = 80
_PARTY_POKEMON_SIZE = 100
_ENCRYPTED_SIZE = 48
_HEADER_SIZE = 32
_SUBSTRUCTURE_SIZE = 12

# Day-Care: two slots in SaveBlock1, each starting with an 80-byte box record
# (PKHeX SaveBlock3Large*: DaycareOffset, DaycareSlotSize). R/S keep mail
# elsewhere, so their slots are just the record.
_DAYCARE = {
    "Emerald": (0x3030, _BOX_POKEMON_SIZE + 0x3C),
    "FireRed/LeafGreen": (0x2F80, _BOX_POKEMON_SIZE + 0x3C),
    "Ruby/Sapphire": (0x2F9C, _BOX_POKEMON_SIZE),
}
_SAVEBLOCK1_SECTIONS = ((1, 3968), (2, 3968), (3, 3968), (4, 3848))

_NUM_BOXES = 14
_POKEMON_PER_BOX = 30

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
}

# Bytes of payload covered by each section's checksum, by section ID.
_SECTION_SIZES: dict[int, int] = {
    0: 3884,
    1: 3968,
    2: 3968,
    3: 3968,
    4: 3848,
    5: 3968,
    6: 3968,
    7: 3968,
    8: 3968,
    9: 3968,
    10: 3968,
    11: 3968,
    12: 3968,
    13: 2000,
}


def _safe_species_name(species_id: int) -> str:
    return SPECIES_NAMES.get(species_id, f"Pokemon #{species_id}")


def _safe_move_name(move_id: int) -> str:
    return MOVE_NAMES.get(move_id, f"Move #{move_id}")


def _safe_item_name(item_id: int) -> str:
    return GEN3_ITEMS.get(item_id, f"Item #{item_id}")


def _safe_nature_name(nature_id: int) -> str:
    return NATURE_NAMES.get(nature_id, f"Nature #{nature_id}")


class Gen3Parser(BaseParser):
    """Parser for Generation III Pokemon save files."""

    def parse(self, data: bytes) -> SaveFile:
        """Parse a Gen 3 save file into a structured SaveFile model."""
        # Trim emulator footers (RTC, DeSmuME, etc.) to reach a known size
        if not size_within_tolerance(len(data), 0x20000) and not size_within_tolerance(len(data), 0x10000):
            from pokesave.detect import _trim_emulator_footer
            data = _trim_emulator_footer(data)
        if not size_within_tolerance(len(data), 0x20000) and not size_within_tolerance(len(data), 0x10000):
            raise ValueError(
                f"Gen 3 save file must be 131072 (128 KiB) or 65536 (64 KiB) bytes ±5%, got {len(data)}"
            )
        if len(data) > 0x20000 and size_within_tolerance(len(data), 0x20000):
            data = data[:0x20000]
        elif len(data) > 0x10000 and size_within_tolerance(len(data), 0x10000):
            data = data[:0x10000]

        game = self.detect_version(data)
        active_offset = self._get_active_block_offset(data)
        section_map = self._build_section_map(data, active_offset)

        return SaveFile(
            generation=3,
            game=game,
            trainer=self._parse_trainer(data, section_map, game),
            party=self._parse_party(data, section_map, game),
            boxes=self._parse_pc_boxes(data, section_map, game),
            bag=self._parse_bag(data, section_map, game),
            daycare=self._parse_daycare(data, section_map, game),
            box_names=self._parse_box_names(data, section_map),
            event_flags=self._event_flags(data, section_map, game),
        )

    def validate_checksum(self, data: bytes) -> bool:
        """Validate checksums for all 14 sections in both save blocks."""
        block_offsets = [0x0000]
        if len(data) >= _BLOCK_SIZE * 2:
            block_offsets.append(_BLOCK_SIZE)
        for block_offset in block_offsets:
            for i in range(_NUM_SECTORS):
                sector_start = block_offset + i * _SECTOR_SIZE
                section_id = struct.unpack_from(
                    "<H", data, sector_start + _FOOTER_SECTION_ID
                )[0]
                stored_checksum = struct.unpack_from(
                    "<H", data, sector_start + _FOOTER_CHECKSUM
                )[0]

                if section_id > 13:
                    continue

                payload_size = _SECTION_SIZES.get(section_id, _DATA_SIZE)
                payload = data[sector_start : sector_start + payload_size]
                computed = section_checksum(payload)

                if computed != stored_checksum:
                    logger.warning(
                        "Section %d at offset 0x%X: checksum mismatch "
                        "(stored=0x%04X, computed=0x%04X)",
                        section_id,
                        sector_start,
                        stored_checksum,
                        computed,
                    )
                    return False

        return True

    def detect_version(self, data: bytes) -> str:
        """Detect the specific Gen 3 game version.

        Uses the uint32 at Section 0 offset 0xAC and the Emerald data range.
        """
        active_offset = self._get_active_block_offset(data)
        section_map = self._build_section_map(data, active_offset)

        if 0 not in section_map:
            return "Unknown Gen 3"

        section0_offset = section_map[0]
        version_offset = section0_offset + 0xAC

        if version_offset + 4 > len(data):
            return "Unknown Gen 3"

        version_val = struct.unpack_from("<I", data, version_offset)[0]

        if version_val == 1:
            return "FireRed/LeafGreen"
        # R/S leave this range of section 0 empty; Emerald stores data there.
        start = section0_offset + 0x890
        end = min(section0_offset + 0xF2C, section0_offset + _DATA_SIZE)
        if any(data[i] != 0 for i in range(start, min(end, len(data)))):
            return "Emerald"
        return "Ruby/Sapphire"

    def _get_active_block_offset(self, data: bytes) -> int:
        """Pick the save slot the game would load.

        Each slot is 14 sectors with a footer: section ID (0xFF4), checksum
        (0xFF6), signature 0x08012025 (0xFF8) and save counter (0xFFC). A slot
        is usable when all 14 sections are present and every checksum holds;
        the game loads the usable slot with the higher counter and falls back
        to the other one when the newest is damaged.

        Half-size saves (64 KiB) only have slot A.
        """
        slots = [0x0000] if len(data) < _BLOCK_SIZE * 2 else [0x0000, _BLOCK_SIZE]
        usable = [(self._slot_counter(data, b), b) for b in slots if self._slot_is_usable(data, b)]
        if not usable:
            raise ValueError(
                "Both copies of this save are corrupt (checksums don't match); "
                "the game itself couldn't load it."
            )
        if len(usable) == 1:
            return usable[0][1]
        (count_a, a), (count_b, b) = usable
        return b if _counter_newer(count_b, count_a) else a

    def _slot_is_usable(self, data: bytes, block_offset: int) -> bool:
        seen: set[int] = set()
        for i in range(_NUM_SECTORS):
            start = block_offset + i * _SECTOR_SIZE
            section_id = struct.unpack_from("<H", data, start + _FOOTER_SECTION_ID)[0]
            if section_id > 13 or section_id in seen:
                return False
            seen.add(section_id)
            payload = data[start : start + _SECTION_SIZES.get(section_id, _DATA_SIZE)]
            stored = struct.unpack_from("<H", data, start + _FOOTER_CHECKSUM)[0]
            if section_checksum(payload) != stored:
                return False
        return len(seen) == _NUM_SECTORS

    def _slot_counter(self, data: bytes, block_offset: int) -> int:
        return struct.unpack_from("<I", data, block_offset + _FOOTER_SAVE_COUNTER)[0]

    # Event flags: offset inside save block 1 (sections 1-4 joined) and the
    # flag count, per PKHeX SAV3E / SAV3RS / SAV3FRLG.
    _EVENT_FLAGS = {"Emerald": (0x1270, 2400), "Ruby/Sapphire": (0x1220, 2304),
                    "FireRed/LeafGreen": (0xEE0, 2304)}

    def _event_flags(self, data: bytes, section_map: dict[int, int], game: str) -> bytes | None:
        layout = self._EVENT_FLAGS.get(game)
        if layout is None or any(s not in section_map for s in (1, 2, 3, 4)):
            return None
        # FRLG's flags cross from section 1 into section 2, so join the block.
        block1 = b"".join(data[section_map[s] : section_map[s] + _DATA_SIZE] for s in (1, 2, 3, 4))
        offset, count = layout
        return bytes(block1[offset : offset + count // 8])

    def _build_section_map(
        self, data: bytes, block_offset: int
    ) -> dict[int, int]:
        """Build a mapping of section_id -> physical offset within a save block."""
        section_map: dict[int, int] = {}
        for i in range(_NUM_SECTORS):
            sector_start = block_offset + i * _SECTOR_SIZE
            section_id = struct.unpack_from(
                "<H", data, sector_start + _FOOTER_SECTION_ID
            )[0]
            if section_id <= 13:
                section_map[section_id] = sector_start
        return section_map

    def _parse_trainer(
        self, data: bytes, section_map: dict[int, int], game: str
    ) -> Trainer:
        """Parse trainer info from Section 0."""
        if 0 not in section_map:
            raise ValueError("Section 0 (Trainer Info) not found in save data")

        base = section_map[0]

        # Name: 7 bytes + terminator.
        name = decode_string(data[base : base + 8], japanese=_save_is_japanese(data, base))
        gender = "Female" if data[base + 0x008] == 1 else "Male"

        # Lower 16 bits are the TID, upper 16 the SID.
        tid_sid = struct.unpack_from("<I", data, base + 0x00A)[0]
        tid = tid_sid & 0xFFFF
        sid = (tid_sid >> 16) & 0xFFFF

        hours = struct.unpack_from("<H", data, base + 0x00E)[0]
        minutes = data[base + 0x010]
        seconds = data[base + 0x011]

        # Money is in section 1 (0x490, or 0x290 on FRLG). Emerald and FRLG
        # XOR it with the security key; on R/S the key is 0.
        money = 0
        security_key = self._get_security_key(data, section_map, game)
        if 1 in section_map:
            sec1 = section_map[1]
            if "FireRed" in game or "LeafGreen" in game:
                money_offset = sec1 + 0x0290
            else:
                money_offset = sec1 + 0x0490
            if money_offset + 4 <= len(data):
                raw_money = struct.unpack_from("<I", data, money_offset)[0]
                money = (raw_money ^ security_key) & 0xFFFFFFFF

        badges = self._parse_badges(data, section_map, game)
        pokedex_owned, pokedex_seen = self._parse_pokedex(data, section_map, game)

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
        self, data: bytes, section_map: dict[int, int], game: str
    ) -> list[str]:
        """Parse gym badges from SaveBlock1 event flags (PKHeX LargeBlock)."""
        hoenn_badges = [
            "Stone", "Knuckle", "Dynamo", "Heat",
            "Balance", "Feather", "Mind", "Rain",
        ]
        if "FireRed" in game or "LeafGreen" in game:
            badge_names = [
                "Boulder", "Cascade", "Thunder", "Rainbow",
                "Soul", "Marsh", "Volcano", "Earth",
            ]
            flags_offset, badge_flag_start = 0x0EE0, 0x820
        elif "Emerald" in game:
            badge_names = hoenn_badges
            flags_offset, badge_flag_start = 0x1270, 0x867
        else:
            badge_names = hoenn_badges
            flags_offset, badge_flag_start = 0x1220, 0x807

        badges = []
        for i, name in enumerate(badge_names):
            if self._get_saveblock1_flag(
                data, section_map, flags_offset, badge_flag_start + i
            ):
                badges.append(name)
        return badges

    def _parse_box_names(self, data: bytes, section_map: dict[int, int]) -> dict[int, str]:
        """Box names: 9 bytes each, right after the 14 boxes in the PC buffer."""
        pc = bytearray()
        for sec_id in range(5, 14):
            if sec_id not in section_map:
                return {}
            pc += data[section_map[sec_id] : section_map[sec_id] + _DATA_SIZE]
        base = 4 + _NUM_BOXES * _POKEMON_PER_BOX * _BOX_POKEMON_SIZE
        jp = 0 in section_map and _save_is_japanese(data, section_map[0])
        return {
            i: decode_string(bytes(pc[base + i * 9 : base + (i + 1) * 9]), japanese=jp)
            for i in range(_NUM_BOXES)
        }

    def _saveblock1(self, data: bytes, section_map: dict[int, int]) -> bytes:
        """SaveBlock1 as one buffer (sections 1-4 joined)."""
        out = bytearray()
        for section_id, size in _SAVEBLOCK1_SECTIONS:
            if section_id not in section_map:
                return bytes(out)
            start = section_map[section_id]
            out += data[start : start + size]
        return bytes(out)

    def _parse_daycare(self, data: bytes, section_map: dict[int, int], game: str) -> list[Pokemon]:
        """The Pokémon at the Day-Care (two slots)."""
        if game not in _DAYCARE:
            return []
        offset, slot_size = _DAYCARE[game]
        block = self._saveblock1(data, section_map)
        found: list[Pokemon] = []
        for i in range(2):
            record = block[offset + i * slot_size : offset + i * slot_size + _BOX_POKEMON_SIZE]
            if len(record) < _BOX_POKEMON_SIZE or not any(record):
                continue
            pkmn = self._parse_pokemon(record, is_party=False, location="Day-Care")
            if pkmn is not None:
                pkmn.slot = len(found)
                found.append(pkmn)
        return found

    def _get_saveblock1_flag(
        self,
        data: bytes,
        section_map: dict[int, int],
        flags_offset: int,
        flag_number: int,
    ) -> bool:
        """Read one event flag from the concatenated SaveBlock1 (sections 1-4)."""
        remaining = flags_offset + (flag_number >> 3)
        for section_id, payload in _SAVEBLOCK1_SECTIONS:
            if section_id not in section_map:
                return False
            if remaining < payload:
                addr = section_map[section_id] + remaining
                if addr >= len(data):
                    return False
                return bool(data[addr] & (1 << (flag_number & 7)))
            remaining -= payload
        return False

    def _parse_pokedex(
        self, data: bytes, section_map: dict[int, int], game: str
    ) -> tuple[int, int]:
        """Pokedex owned/seen counts from section 0."""
        if 0 not in section_map:
            return (0, 0)

        base = section_map[0]
        # 49-byte bitfields (386 species plus padding).
        owned = self._count_bits(data, base + 0x28, 49)
        seen = self._count_bits(data, base + 0x5C, 49)
        return (owned, seen)

    def _count_bits(self, data: bytes, offset: int, num_bytes: int) -> int:
        count = 0
        end = min(offset + num_bytes, len(data))
        for i in range(offset, end):
            count += bin(data[i]).count("1")
        return count

    def _get_security_key(
        self, data: bytes, section_map: dict[int, int], game: str
    ) -> int:
        """The security key used to XOR money and bag quantities.

        Ruby/Sapphire: no encryption (key = 0).
        Emerald: key is at Section 0, offset 0xAC (4 bytes).
        FireRed/LeafGreen: key is at Section 0, offset 0xAF8 (4 bytes).
        """
        if "Ruby" in game or "Sapphire" in game:
            return 0

        if 0 not in section_map:
            return 0

        base = section_map[0]

        if "Emerald" in game:
            key_offset = base + 0xAC
        elif "FireRed" in game or "LeafGreen" in game:
            key_offset = base + 0xAF8
        else:
            return 0

        if key_offset + 4 > len(data):
            return 0

        return struct.unpack_from("<I", data, key_offset)[0]

    def _parse_party(
        self, data: bytes, section_map: dict[int, int], game: str
    ) -> list[Pokemon]:
        """Parse party Pokemon from Section 1."""
        if 1 not in section_map:
            return []

        base = section_map[1]
        if "FireRed" in game or "LeafGreen" in game:
            party_offset = base + 0x0034
        else:
            party_offset = base + 0x0234

        if party_offset + 4 > len(data):
            return []

        party_count = min(struct.unpack_from("<I", data, party_offset)[0], 6)

        pokemon_start = party_offset + 4
        party = []

        for i in range(party_count):
            offset = pokemon_start + i * _PARTY_POKEMON_SIZE
            if offset + _PARTY_POKEMON_SIZE > len(data):
                break

            pkmn_data = data[offset : offset + _PARTY_POKEMON_SIZE]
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
        self, data: bytes, section_map: dict[int, int], game: str
    ) -> dict[str, list[Pokemon]]:
        """PC boxes: sections 5-13 joined hold 14 boxes x 30 Pokemon x 80 bytes."""
        pc_buffer = bytearray()
        for sec_id in range(5, 14):
            if sec_id not in section_map:
                pc_buffer.extend(b"\x00" * _DATA_SIZE)
                continue
            sec_offset = section_map[sec_id]
            pc_buffer.extend(data[sec_offset : sec_offset + _DATA_SIZE])

        boxes: dict[str, list[Pokemon]] = {}

        # The buffer starts with the current box number (u32).
        pc_data_start = 4

        for box_idx in range(_NUM_BOXES):
            box_name = f"Box {box_idx + 1}"
            box_pokemon: list[Pokemon] = []

            for slot in range(_POKEMON_PER_BOX):
                offset = pc_data_start + (box_idx * _POKEMON_PER_BOX + slot) * _BOX_POKEMON_SIZE
                if offset + _BOX_POKEMON_SIZE > len(pc_buffer):
                    break

                pkmn_data = bytes(pc_buffer[offset : offset + _BOX_POKEMON_SIZE])

                # An empty slot is all zeros. PID 0 alone is a valid Pokémon;
                # leftover junk fails the record checksum in _parse_pokemon.
                if not any(pkmn_data):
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
        """One Pokemon record: 80 bytes in a box, 100 in the party.

        Returns None for an empty or unreadable slot.
        """
        expected_size = _PARTY_POKEMON_SIZE if is_party else _BOX_POKEMON_SIZE
        if len(pkmn_data) < expected_size:
            return None
        if not any(pkmn_data):
            return None

        # Unencrypted 32-byte header.
        pid = struct.unpack_from("<I", pkmn_data, 0x00)[0]
        otid = struct.unpack_from("<I", pkmn_data, 0x04)[0]
        nickname_raw = pkmn_data[0x08:0x12]
        language = struct.unpack_from("<H", pkmn_data, 0x12)[0]
        ot_name_raw = pkmn_data[0x14:0x1B]
        stored_checksum = struct.unpack_from("<H", pkmn_data, 0x1C)[0]

        # 48 bytes of encrypted substructures follow.
        encrypted = pkmn_data[0x20:0x50]
        try:
            decrypted = decrypt_pokemon_data(encrypted, pid, otid)
        except Exception as e:
            logger.warning("Decryption failed for Pokemon PID=0x%08X: %s", pid, e)
            return None

        computed_checksum = pokemon_checksum(decrypted)
        if computed_checksum != stored_checksum:
            logger.warning(
                "Pokemon PID=0x%08X checksum mismatch "
                "(stored=0x%04X, computed=0x%04X); skipping the slot.",
                pid,
                stored_checksum,
                computed_checksum,
            )
            # The game shows a record like this as a "Bad Egg", and PKHeX reads
            # it as empty; don't import garbage as a real Pokémon.
            return None

        g_off, a_off, e_off, m_off = get_substructure_order(pid)

        growth = decrypted[g_off : g_off + _SUBSTRUCTURE_SIZE]
        attacks = decrypted[a_off : a_off + _SUBSTRUCTURE_SIZE]
        evs_data = decrypted[e_off : e_off + _SUBSTRUCTURE_SIZE]
        misc = decrypted[m_off : m_off + _SUBSTRUCTURE_SIZE]

        species_id_raw = struct.unpack_from("<H", growth, 0x00)[0]
        held_item_id = struct.unpack_from("<H", growth, 0x02)[0]
        experience = struct.unpack_from("<I", growth, 0x04)[0]
        friendship = growth[0x09]

        if species_id_raw == 0:
            return None

        species_id = gen3_species_to_national(species_id_raw)
        if species_id == 0:
            logger.warning(
                "Unknown Gen 3 species internal ID %d for PID=0x%08X",
                species_id_raw,
                pid,
            )
            return None

        move_ids = [
            struct.unpack_from("<H", attacks, i * 2)[0] for i in range(4)
        ]
        move_pps = [attacks[0x08 + i] for i in range(4)]

        ev_hp = evs_data[0x00]
        ev_atk = evs_data[0x01]
        ev_def = evs_data[0x02]
        ev_spd = evs_data[0x03]
        ev_spa = evs_data[0x04]
        ev_spd_def = evs_data[0x05]

        pokerus_byte = misc[0x00]
        met_location = misc[0x01]
        origins_info = struct.unpack_from("<H", misc, 0x02)[0]
        iv_bitfield = struct.unpack_from("<I", misc, 0x04)[0]

        met_level = origins_info & 0x7F
        game_origin = (origins_info >> 7) & 0xF
        ball_index = (origins_info >> 11) & 0xF

        iv_hp = iv_bitfield & 0x1F
        iv_atk = (iv_bitfield >> 5) & 0x1F
        iv_def = (iv_bitfield >> 10) & 0x1F
        iv_spd = (iv_bitfield >> 15) & 0x1F
        iv_spa = (iv_bitfield >> 20) & 0x1F
        iv_spd_def = (iv_bitfield >> 25) & 0x1F
        is_egg = bool((iv_bitfield >> 30) & 0x1)
        ability_bit = (iv_bitfield >> 31) & 0x1

        tid = otid & 0xFFFF
        sid = (otid >> 16) & 0xFFFF
        nature_id = pid % 25
        shiny_val = tid ^ sid ^ ((pid >> 16) & 0xFFFF) ^ (pid & 0xFFFF)
        is_shiny = shiny_val < 8
        # Non-zero means infected or cured.
        has_pokerus = pokerus_byte != 0

        # Language 1 is Japanese, whose names use the Japanese table.
        japanese = (language & 0xFF) == 1
        nickname = decode_string(nickname_raw, japanese=japanese)
        ot_name = decode_string(ot_name_raw, japanese=japanese)

        species_name = _safe_species_name(species_id)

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
        pokeball = _BALL_NAMES.get(ball_index, f"Ball #{ball_index}")
        met_loc_name = location_name(3, met_location)
        nature_name = _safe_nature_name(nature_id)

        # The bit picks one of the species' two abilities; without a
        # species->ability table only the slot is known.
        ability_name = f"Ability slot {ability_bit + 1}"

        hp = None
        max_hp = None
        stats = None

        if is_party:
            # Party-only battle stats from 0x50:
            # 0x50: Status condition (u32)
            # 0x54: Level (u8)
            # 0x55: Pokerus remaining (u8)
            # 0x56: Current HP (u16)
            # 0x58: Max HP (u16)
            # 0x5A: Atk (u16), 0x5C: Def (u16), 0x5E: Spd (u16)
            # 0x60: SpA (u16), 0x62: SpD (u16)
            level = pkmn_data[0x54]
            hp = struct.unpack_from("<H", pkmn_data, 0x56)[0]
            max_hp = struct.unpack_from("<H", pkmn_data, 0x58)[0]
            stat_atk = struct.unpack_from("<H", pkmn_data, 0x5A)[0]
            stat_def = struct.unpack_from("<H", pkmn_data, 0x5C)[0]
            stat_spd = struct.unpack_from("<H", pkmn_data, 0x5E)[0]
            stat_spa = struct.unpack_from("<H", pkmn_data, 0x60)[0]
            stat_spd_def = struct.unpack_from("<H", pkmn_data, 0x62)[0]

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
            nickname=nickname if nickname != species_name else None,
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
            met_location_id=met_location,
            origin_game_id=game_origin,
        )

    def _parse_bag(
        self, data: bytes, section_map: dict[int, int], game: str
    ) -> dict[str, list[Item]]:
        """Bag pockets from section 1.

        Each entry is item_id (u16) + quantity (u16).
        In Emerald and FRLG, the quantity is XOR-encrypted with the lower
        16 bits of the Security Key.
        """
        bag: dict[str, list[Item]] = {
            name: [] for name in ("Items", "Key Items", "Poke Balls", "TMs/HMs", "Berries")
        }

        if 1 not in section_map:
            return bag

        base = section_map[1]
        security_key = self._get_security_key(data, section_map, game)
        qty_key = security_key & 0xFFFF

        # (pocket, offset in section 1, slots)
        if "Emerald" in game:
            pockets = [
                ("Items",      0x0560, 30),
                ("Key Items",  0x05D8, 30),
                ("Poke Balls", 0x0650, 16),
                ("TMs/HMs",    0x0690, 64),
                ("Berries",    0x0790, 46),
            ]
        elif "FireRed" in game or "LeafGreen" in game:
            pockets = [
                ("Items",      0x0310, 42),
                ("Key Items",  0x03B8, 30),
                ("Poke Balls", 0x0430, 13),
                ("TMs/HMs",    0x0464, 58),
                ("Berries",    0x054C, 43),
            ]
        else:
            # Ruby/Sapphire
            pockets = [
                ("Items",      0x0560, 20),
                ("Key Items",  0x05B0, 20),
                ("Poke Balls", 0x0600, 16),
                ("TMs/HMs",    0x0640, 64),
                ("Berries",    0x0740, 46),
            ]

        for pocket_name, pocket_offset, max_items in pockets:
            items: list[Item] = []
            for i in range(max_items):
                entry_offset = base + pocket_offset + i * 4
                if entry_offset + 4 > len(data):
                    break

                item_id = struct.unpack_from("<H", data, entry_offset)[0]
                raw_qty = struct.unpack_from("<H", data, entry_offset + 2)[0]

                if item_id == 0:
                    continue

                quantity = (raw_qty ^ qty_key) & 0xFFFF
                items.append(Item(name=_safe_item_name(item_id), quantity=quantity))

            bag[pocket_name] = items

        return bag


def _counter_newer(a: int, b: int) -> bool:
    """True when save counter ``a`` is newer than ``b`` (u32, may wrap)."""
    if a == b:
        return False
    if a == 0xFFFFFFFF and b != 0xFFFFFFFE:
        return False  # erased flash, never written
    if b == 0xFFFFFFFF and a != 0xFFFFFFFE:
        return True
    return a > b


def _save_is_japanese(data: bytes, section0: int) -> bool:
    """Whether the save comes from a Japanese game.

    Japanese games allow 5-character trainer names and never write the last
    two bytes of the 8-byte name field, which stay zero (PKHeX SAV3).
    """
    return struct.unpack_from("<H", data, section0 + 6)[0] == 0
