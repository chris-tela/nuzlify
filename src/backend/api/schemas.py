"""
Pydantic schemas for request/response validation.
These replace input() calls from CLI and provide JSON serialization.
"""
from datetime import datetime
from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field, field_validator, EmailStr
from ..db.models import Nature, Status

# User Schemas
class UserBase(BaseModel):
    username: str
    email: Optional[EmailStr] = None
    oauth_provider: Optional[str] = None  # e.g., "google"
    oauth_provider_id: Optional[str] = None  # Provider's user ID
    is_guest: bool = False

class UserCreate(UserBase):
    pass

class UserResponse(UserBase):
    id: int
    created_at: Optional[datetime] = None
    has_password: bool = False

    class Config:
        from_attributes = True

class UserUpdate(BaseModel):
    """Schema for updating user profile. All fields are optional for partial updates."""
    username: Optional[str] = Field(None, min_length=3, max_length=50)
    email: Optional[EmailStr] = None

# Game File Schemas
class GameFileBase(BaseModel):
    trainer_name: str
    game_name: str
    starter_pokemon: Optional[str] = None
    romhack_variant: Optional[str] = None

class GameFileCreate(GameFileBase):
    # Optional on create: a blank name is filled in with a default server-side,
    # so players can start a run without naming their trainer first.
    trainer_name: Optional[str] = None

class GameFileUpdate(BaseModel):
    """Schema for partial update of a game file."""
    trainer_name: Optional[str] = None
    game_name: Optional[str] = None
    starter_pokemon: Optional[str] = None
    romhack_variant: Optional[str] = None
    notes: Optional[str] = Field(None, max_length=4000)

class GameFileResponse(GameFileBase):
    id: int
    user_id: int
    starter_selected: Optional[str] = None
    starter_pokemon: Optional[str] = None
    notes: Optional[str] = None
    gym_progress: Optional[List[Dict[str, Any]]] = None
    route_progress: Optional[List[str]] = None
    created_at: Optional[datetime] = None
    last_accessed: Optional[datetime] = None

    class Config:
        from_attributes = True

# Pokemon Schemas
class PokemonBase(BaseModel):
    id: int
    game_file_id: int
    poke_id: int
    name: str
    nickname: Optional[str] = None
    nature: Optional[Nature] = None
    ability: Optional[str] = None
    types: List[str]
    level: int = Field(ge=1, le=100)
    gender: Optional[str] = None
    status: Status
    caught_on: Optional[str] = None
    evolution_data: Optional[List[Dict[str, Any]]] = None
    ivs: Optional[Dict[str, Any]] = None
    evs: Optional[Dict[str, Any]] = None
    moves: Optional[List[str]] = None
    held_item: Optional[str] = None
    past_types: Optional[Dict[str, Any]] = None
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class PokemonCreate(BaseModel):
    poke_id: int
    nickname: Optional[str] = Field(None, max_length=15)
    nature: Optional[Nature] = None
    ability: Optional[str] = None
    level: int = Field(ge=1, le=100)
    gender: Optional[str] = None
    status: Status = Status.UNKNOWN
    caught_on: Optional[str] = None
    
    @field_validator('nature', mode='before')
    @classmethod
    def validate_nature(cls, v):
        """Default invalid nature values to None instead of raising validation error."""
        if v is None:
            return None
        # Try to convert string to Nature enum
        if isinstance(v, str):
            try:
                return Nature(v)
            except (ValueError, KeyError):
                return None
        # If it's already a Nature enum, return it
        if isinstance(v, Nature):
            return v
        # For any other invalid type, default to None
        return None
    
    @field_validator('status', mode='before')
    @classmethod
    def validate_status(cls, v):
        """Default invalid status values to UNKNOWN instead of raising validation error."""
        if v is None:
            return Status.UNKNOWN
        # Try to convert string to Status enum
        if isinstance(v, str):
            try:
                return Status(v)
            except (ValueError, KeyError):
                return Status.UNKNOWN
        # If it's already a Status enum, return it
        if isinstance(v, Status):
            return v
        # For any other invalid type, default to UNKNOWN
        return Status.UNKNOWN

class PokemonUpdate(BaseModel):
    level: Optional[int] = Field(None, ge=1, le=100)
    nickname: Optional[str] = Field(None, max_length=15)
    status: Optional[Status] = None
    nature: Optional[Nature] = None
    ability: Optional[str] = None
    moves: Optional[List[str]] = None
    held_item: Optional[str] = None

    @field_validator('moves', mode='before')
    @classmethod
    def validate_moves(cls, v):
        """Validate moves list: max 4 moves, each a non-empty string."""
        if v is None:
            return None
        if not isinstance(v, list):
            return None
        if len(v) > 4:
            raise ValueError("Maximum 4 moves allowed")
        return [str(m).strip() for m in v if m]

class PokemonResponse(PokemonBase):
    # Set when the rom hack changes this species' base stats; the damage
    # calculator has only the official ones.
    base_stats: Optional[Dict[str, int]] = None

# IV/DV Calculator Schemas
class IVRangeValue(BaseModel):
    min: Optional[int] = None
    max: Optional[int] = None
    pinned: Optional[int] = None

class IVCalculateRequest(BaseModel):
    observed_stats: Dict[str, int]
    evs: Dict[str, int]

class IVCalculateResponse(BaseModel):
    system: str
    values: Dict[str, IVRangeValue]

class IVSaveRequest(BaseModel):
    values: Dict[str, IVRangeValue]
    evs: Optional[Dict[str, int]] = None

# EV Calculator Schemas
class EVCalculateRequest(BaseModel):
    observed_stats: Dict[str, int]
    ivs: Dict[str, int]

class EVCalculateResponse(BaseModel):
    system: str  # "ev" or "stat_exp"
    values: Dict[str, int]

class EVSaveRequest(BaseModel):
    system: str  # "ev" or "stat_exp"
    values: Dict[str, int]

# Computed Stat Schemas
class StatSpreadValue(BaseModel):
    base: int
    iv_min: int
    iv_max: int
    ev: int
    total_min: int
    total_max: int
    nature_effect: Optional[str] = None  # "up", "down" or None

class PokemonStatsResponse(BaseModel):
    system: str  # "iv" or "dv"
    level: int
    nature: Optional[str] = None
    values: Dict[str, StatSpreadValue]

# Route Schemas
class RouteProgressUpdate(BaseModel):
    location_name: str

class RouteProgressResponse(BaseModel):
    route_progress: List[str]
    upcoming_routes: List[str]

# Gym Schemas
class GymProgressUpdate(BaseModel):
    gym_number: str
    location: str
    badge_name: str

class GymProgressResponse(BaseModel):
    gym_progress: List[Dict[str, Any]]
    upcoming_gyms: List[Dict[str, Any]]

# Team Synergy Schemas
class TeamSynergyEntry(BaseModel):
    type: str
    multiplier: float
    contributors: List[str]


class TeamSynergySection(BaseModel):
    strengths: List[TeamSynergyEntry]
    weaknesses: List[TeamSynergyEntry]
    immunities: List[TeamSynergyEntry]


class TeamSynergySummary(BaseModel):
    generation: int
    team_types: List[str]
    offense: TeamSynergySection
    defense: TeamSynergySection

# Trainer Schemas
class TrainerPokemonStats(BaseModel):
    hp: int
    attack: int
    defense: int
    special_attack: int
    special_defense: int
    speed: int

class TrainerPokemon(BaseModel):
    name: str
    poke_id: Optional[int] = None
    index: Optional[str] = None
    level: int
    types: List[str] = []
    ability: Optional[str] = None
    item: Optional[str] = None
    nature: Optional[str] = None
    ivs: Optional[Dict[str, int]] = None
    dvs: Optional[Dict[str, int]] = None
    evs: Optional[Dict[str, int]] = None
    moves: List[str] = []
    stats: Optional[TrainerPokemonStats] = None
    base_stats: Optional[Dict[str, int]] = None  # the hack's own, when it changes them

    @field_validator("moves", mode="before")
    @classmethod
    def _drop_null_moves(cls, value: Any) -> List[str]:
        if not value:
            return []
        return [move for move in value if isinstance(move, str) and move.strip()]

    @field_validator("types", mode="before")
    @classmethod
    def _coerce_types(cls, value: Any) -> List[str]:
        if not value:
            return []
        return [t for t in value if isinstance(t, str)]

class TrainerMatchupResponse(BaseModel):
    score_percent: int

class TrainerMoveDetailRequest(BaseModel):
    names: List[str]

class MoveSearchResult(BaseModel):
    """Move row `name` from DB (slug form, e.g. vice-grip)."""
    name: str
    type_name: str = "normal"

class TrainerMoveDetailResponse(BaseModel):
    requested_name: str
    name: Optional[str] = None
    type_name: Optional[str] = None
    pp: Optional[int] = None
    power: Optional[int] = None
    damage_class: Optional[str] = None
    effect: Optional[str] = None

class TrainerResponse(BaseModel):
    id: int
    generation: int
    game_names: List[str]
    trainer_name: str
    trainer_image: str
    location: str
    route_id: Optional[int] = None
    is_important: bool
    importance_reason: Optional[str] = None
    is_boss: bool = False
    starter_filter: Optional[str] = None
    version_filter: Optional[str] = None
    battle_order: int
    difficulty: Optional[str] = None
    pokemon: List[TrainerPokemon]

    class Config:
        from_attributes = True

# Authentication Schemas
class UserRegister(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    password: str = Field(..., min_length=8, max_length=128)

class UserLogin(BaseModel):
    username: str = Field(..., min_length=1, max_length=50)
    password: str = Field(..., min_length=1, max_length=128)

class PasswordChange(BaseModel):
    new_password: str = Field(..., min_length=8, max_length=128)
    current_password: Optional[str] = Field(None, max_length=128)  # needed once the account has one

class AppleLogin(BaseModel):
    identity_token: str = Field(..., max_length=8192)
    authorization_code: str = Field(..., max_length=2048)
    nonce: str = Field(..., min_length=16, max_length=256)  # the original; Apple was given its SHA-256
    name: Optional[str] = Field(None, max_length=100)  # Apple only shares it the first time

class ExchangeCode(BaseModel):
    code: str = Field(..., min_length=1, max_length=128)
    code_verifier: Optional[str] = Field(None, max_length=128)  # mobile sign-ins only

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
    # Runs on the guest account the caller was using, when signing in switched them to
    # another existing account instead. The app warns before accepting the switch.
    left_guest_runs: int = 0

class TokenData(BaseModel):
    user_id: Optional[int] = None
    username: Optional[str] = None

# Save File Import Schemas
class ParsedPokemonPreview(BaseModel):
    poke_id: int
    name: str
    nickname: Optional[str] = None
    nature: Optional[str] = None
    ability: Optional[str] = None
    level: int = Field(ge=1, le=100)
    status: str  # "Party" or "Stored"
    caught_on: Optional[str] = None
    ivs: Optional[Dict[str, Any]] = None
    evs: Optional[Dict[str, Any]] = None
    moves: Optional[List[str]] = None
    held_item: Optional[str] = None
    # Save identity and origin (save-import route mapping).
    save_key: Optional[str] = None
    met_location_id: Optional[int] = None
    met_location_name: Optional[str] = None
    egg_location_id: Optional[int] = None
    origin_kind: str = "unknown"
    route_suggestion: Optional["RouteSuggestion"] = None
    save_storage: Optional[str] = None  # "party", "box", "daycare", "battle_box"
    save_box: Optional[int] = None
    save_slot: int = 0
    # A party member at 0 HP: possibly fainted, for the user to confirm.
    party_fainted: bool = False
    # The save's own trainer caught it (OT name and ID match), not a trade.
    ot_is_player: Optional[bool] = None

class RouteSuggestion(BaseModel):
    """Where the save says a Pokémon was caught, as app route slugs.

    kind: exact / many_to_one / one_to_many / non_route / unmapped, or
    candidates (no catch location in the save: routes where the Pokémon's
    family appears, for the user to pick from).
    chosen: the suggested slug (None when the user must pick or there's none).
    """
    kind: str
    slugs: List[str] = []
    chosen: Optional[str] = None
    gift_label: Optional[str] = None

class RouteSummary(BaseModel):
    mapped: int = 0
    ambiguous: int = 0
    unmapped_ids: List[int] = []
    untracked_ids: List[int] = []  # no app route on purpose (postgame)
    non_route: int = 0
    unknown: int = 0

class SaveProgress(BaseModel):
    badge_count: int = 0
    tid: int = 0
    sid: Optional[int] = None

ParsedPokemonPreview.model_rebuild()

class RouteTimelineEntry(BaseModel):
    """One route on the import screen's timeline (spec 2026-11-12, layout v2)."""
    slug: str
    status: str  # caught | gym | trainers | done | attention
    keys: List[Optional[str]] = []  # save keys of Pokémon caught there
    label: Optional[str] = None  # gym: "<Badge> from <leader>"
    badge_type: Optional[str] = None  # gym: its specialty type, for its colour
    # attention: no Pokémon the player owns could have come from here.
    no_match: bool = False

class ParsedSavePreview(BaseModel):
    generation: int
    game: str
    compatible_versions: List[str]
    trainer_name: str
    badges: List[str] = []
    pokemon: List[ParsedPokemonPreview]
    route_summary: RouteSummary = Field(default_factory=RouteSummary)
    progress: SaveProgress = Field(default_factory=SaveProgress)
    box_names: Dict[str, str] = {}
    inferred_routes: List["InferredRouteOut"] = []
    seen_candidates: List[str] = []  # routes passed with nothing in the save
    route_timeline: List["RouteTimelineEntry"] = []  # routes up to the furthest reached, story order

class InferredRouteOut(BaseModel):
    """A route reached according to the save's beaten trainers."""
    slug: str
    defeated: int
    total: int
    cleared: bool
    partial: bool = False

ParsedSavePreview.model_rebuild()

class SaveImportChoices(BaseModel):
    """What the user confirmed on the import screen.

    confirmed_routes: save_key -> picked sub-area for a location covering
        several routes. Keys left out keep the preview's suggestion. An old
        client's None still rejects one.
    death_boxes: save box indexes whose Pokémon are dead, for this import
        only (not stored).
    fainted_keys: save_keys the user marked Fainted.
    confirmed_inferred: old clients only. None (the new screen) applies every
        inferred route.
    seen_routes: routes the user marked seen (from seen_candidates).
    """
    confirmed_routes: Optional[Dict[str, Optional[str]]] = None
    death_boxes: Optional[List[int]] = None
    confirmed_inferred: Optional[List[str]] = None
    seen_routes: Optional[List[str]] = None
    fainted_keys: List[str] = []

class CreateFromSaveRequest(SaveImportChoices):
    parsed_preview: ParsedSavePreview
    game_name: str

class UpdateFromSaveRequest(SaveImportChoices):
    parsed_preview: ParsedSavePreview
    # Row ids of uncertain matches the user says are a different Pokémon.
    rejected_matches: List[int] = []

class MergeRowRef(BaseModel):
    id: int
    name: str
    nickname: Optional[str] = None
    level: Optional[int] = None
    caught_on: Optional[str] = None

class UncertainMatch(BaseModel):
    """An existing row paired with a save Pokémon without a sure ID match."""
    row: MergeRowRef
    save_key: Optional[str] = None
    incoming_name: str
    incoming_nickname: Optional[str] = None
    incoming_level: int

class MergePreviewResponse(BaseModel):
    """What updating a game file from this save would do. Nothing is written."""
    blocked_reason: Optional[str] = None
    update_count: int = 0
    create_count: int = 0
    possibly_gone: List[MergeRowRef] = []
    uncertain_matches: List[UncertainMatch] = []
    moved_out_of_death_box: List[MergeRowRef] = []
    death_boxes: List[int] = []
    route_progress: List[str] = []

class UpdateFromSaveResponse(GameFileResponse):
    # Rows the save no longer has. Kept; the user decides what happened.
    possibly_gone: List[int] = []
    moved_out_of_death_box: List[int] = []

