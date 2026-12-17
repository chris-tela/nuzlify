"""Pydantic data models for Pokemon save file structures."""

from __future__ import annotations

from datetime import date

from pydantic import BaseModel, Field


class Move(BaseModel):
    """A single move known by a Pokemon."""

    name: str
    pp: int
    pp_max: int | None = None


class Stats(BaseModel):
    """Computed battle stats (party Pokemon only)."""

    hp: int
    attack: int
    defense: int
    speed: int
    sp_attack: int
    sp_defense: int


class EVs(BaseModel):
    """Effort Values (or Stat Experience for Gen 1-2).

    Gen 1-2: values range 0-65535 (16-bit "stat experience").
    Gen 3+:  values range 0-255 (8-bit EVs), 510 total cap.
    """

    hp: int
    attack: int
    defense: int
    speed: int
    sp_attack: int
    sp_defense: int


class IVs(BaseModel):
    """Individual Values (or Determinant Values for Gen 1-2).

    Gen 1-2: values range 0-15 (4-bit DVs). HP is derived from other DVs.
    Gen 3+:  values range 0-31 (5-bit IVs packed into a u32).
    """

    hp: int
    attack: int
    defense: int
    speed: int
    sp_attack: int
    sp_defense: int


class Playtime(BaseModel):
    """In-game playtime counter."""

    hours: int
    minutes: int
    seconds: int


class Item(BaseModel):
    """An item in the bag or held by a Pokemon."""

    name: str
    quantity: int


class Pokemon(BaseModel):
    """A single Pokemon, either in the party or a PC box.

    Fields that do not exist in older generations are set to None.
    For example, held_item is None in Gen 1, ability is None in Gen 1-2, etc.
    """

    species: str
    species_id: int
    nickname: str | None = None
    level: int
    moves: list[Move]
    hp: int | None = None
    max_hp: int | None = None
    stats: Stats | None = None
    evs: EVs
    ivs: IVs
    held_item: str | None = None
    ability: str | None = None
    nature: str | None = None
    friendship: int | None = None
    ot_name: str
    ot_id: int
    met_location: str | None = None
    met_level: int | None = None
    pokeball: str | None = None
    pokerus: bool = False
    is_shiny: bool = False
    is_egg: bool = False
    location: str = "party"

    # Raw origin data, for identity matching and route mapping. None where
    # the generation doesn't store it.
    pid: int | None = None  # Gen 3+
    encryption_constant: int | None = None  # Gen 6 (PK6 0x00)
    ot_sid: int | None = None  # Gen 3+
    met_location_id: int | None = None  # Crystal landmark, or the Gen 3+ location ID
    egg_location_id: int | None = None  # Gen 4+
    met_date: date | None = None  # Gen 4+
    origin_game_id: int | None = None  # Gen 3+
    box: int | None = None  # 0-based box index; None in the party
    slot: int = 0  # 0-based slot (Gen 1/2 boxes are packed lists, so list index)


class Trainer(BaseModel):
    """Trainer profile data extracted from the save file."""

    name: str
    id: int
    secret_id: int | None = None
    gender: str | None = None
    money: int
    badges: list[str]
    playtime: Playtime
    pokedex_owned: int
    pokedex_seen: int


class SaveFile(BaseModel):
    """Top-level model representing an entire parsed save file."""

    generation: int
    game: str
    trainer: Trainer
    party: list[Pokemon]
    boxes: dict[str, list[Pokemon]]
    bag: dict[str, list[Item]]
    # Owned Pokémon outside the party and boxes. They're alive and part of the
    # run, so they import like boxed Pokémon; `location` says where they are.
    daycare: list[Pokemon] = []
    battle_box: list[Pokemon] = []
    # The name the player gave each box, by 0-based box index, as the game
    # shows it. Gen 1 has no box names, so it gets "Box N".
    box_names: dict[int, str] = {}
    # The raw event-flag array (bit n = byte n >> 3, bit n & 7), for route
    # progress (pokesave.progress). Never sent to the client. None when the
    # game's layout isn't known (Gen 5, Japanese Gen 1/2).
    event_flags: bytes | None = Field(default=None, exclude=True)
