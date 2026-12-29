import enum
from sqlalchemy import Column, Integer, String, Text, Boolean, ARRAY, JSON, Enum, Date, UniqueConstraint
from sqlalchemy import ForeignKey, func
from sqlalchemy.orm import relationship
from sqlalchemy.sql.sqltypes import TIMESTAMP
from sqlalchemy.sql.expression import text
from sqlalchemy.ext.mutable import MutableDict, MutableList
from .database import Base

class Nature(enum.Enum):
    HARDY = "Hardy"
    LONELY = "Lonely"
    BRAVE = "Brave"
    ADAMANT = "Adamant"
    NAUGHTY = "Naughty"
    BOLD = "Bold"
    DOCILE = "Docile"
    RELAXED = "Relaxed"
    IMPISH = "Impish"
    LAX = "Lax"
    TIMID = "Timid"
    HASTY = "Hasty"
    SERIOUS = "Serious"
    JOLLY = "Jolly"
    NAIVE = "Naive"
    MODEST = "Modest"
    MILD = "Mild"
    QUIET = "Quiet"
    BASHFUL = "Bashful"
    RASH = "Rash"
    CALM = "Calm"
    GENTLE = "Gentle"
    SASSY = "Sassy"
    CAREFUL = "Careful"
    QUIRKY = "Quirky"    

class Status(enum.Enum):
    PARTY = "Party"
    STORED = "Stored"
    FAINTED = "Fainted"
    UNKNOWN = "Unknown"

class AllPokemon(Base):
    __tablename__ = "all_pokemon"

    id = Column(Integer, nullable=False, autoincrement=True)
    poke_id = Column(Integer, primary_key=True, nullable=False)
    name = Column(String, nullable=False)
    forms = Column(MutableList.as_mutable(JSON), nullable=True)
    types = Column(ARRAY(String), nullable=False)
    past_types = Column(MutableDict.as_mutable(JSON), nullable=True)
    abilities = Column(ARRAY(String), nullable=False)
    weight = Column(Integer, nullable=False)
    base_hp = Column(Integer, nullable=False)
    base_attack = Column(Integer, nullable=False)
    base_defense = Column(Integer, nullable=False)
    base_special_attack = Column(Integer, nullable=False)
    base_special_defense = Column(Integer, nullable=False)
    base_speed = Column(Integer, nullable=False)
    evolution_data = Column(ARRAY(JSON), nullable=True)
    past_base_stats = Column(MutableList.as_mutable(JSON), nullable=True)
    created_at = Column(TIMESTAMP(timezone=True), nullable=False, server_default=text('now()'))
    all_pokemon_forms = relationship("AllPokemonForms", back_populates="pokemon")


# loops through all existing
class AllPokemonForms(Base):
    __tablename__ = "all_pokemon_forms"

    id = Column(Integer, primary_key=True, nullable=False, autoincrement=True)
    form_name = Column(String)

    pokemon_id = Column(Integer, ForeignKey("all_pokemon.poke_id"))
    pokemon = relationship("AllPokemon", back_populates="all_pokemon_forms")



class OwnedPokemon(Base):
    __tablename__ = "owned_pokemon"

    id = Column(Integer, primary_key=True, nullable=False)
    game_file_id = Column(Integer, ForeignKey("game_files.id", ondelete="CASCADE"), nullable=False)

    poke_id = Column(Integer, ForeignKey("all_pokemon.poke_id", ondelete="SET NULL"), nullable=False)
    name = Column(String, nullable=False)
    nickname = Column(String, nullable=True)
    nature = Column(Enum(Nature), nullable=True)
    ability = Column(String, nullable=True)
    types = Column(ARRAY(String), nullable=False)
    level = Column(Integer, nullable=False)
    gender = Column(String, nullable=True)
    status = Column(Enum(Status), nullable=False)
    caught_on = Column(String, nullable=True)
    evolution_data = Column(ARRAY(JSON), nullable=True)
    ivs = Column(JSON, nullable=True)
    evs = Column(JSON, nullable=True)
    moves = Column(JSON, nullable=True)
    held_item = Column(String, nullable=True)
    # Save import: identity and origin, so re-imports match the same Pokémon
    # and catches map to routes. All null for Pokémon entered by hand.
    save_key = Column(String, nullable=True)          # PID/EC + OT, see api/save_identity.py
    met_location_id = Column(Integer, nullable=True)  # raw ID from the save
    egg_location_id = Column(Integer, nullable=True)
    origin_kind = Column(String, nullable=True)       # pokesave.origin.OriginKind value
    route_source = Column(String, nullable=True)      # "save" | "user": who set caught_on
    save_storage = Column(String, nullable=True)      # party | box | daycare | battle_box
    save_box = Column(Integer, nullable=True)
    save_slot = Column(Integer, nullable=True)
    created_at = Column(TIMESTAMP(timezone=True), nullable=False, server_default=text('now()'))
    updated_at = Column(
        TIMESTAMP(timezone=True),
        nullable=False,
        server_default=text('now()'),
        onupdate=text('now()'),
    )

    pokemon = relationship("AllPokemon")
    game_file = relationship("GameFiles", back_populates="owned_pokemon")

    @property
    def past_types(self):
        # Prefer the in-memory reference row: the relationship would lazy-load a
        # full AllPokemon row per owned pokemon on every list response.
        from .reference_cache import peek_pokemon

        base = peek_pokemon(self.poke_id)
        if base is None:
            base = self.pokemon
        return base.past_types if base else None


class User(Base):
    __tablename__ = "user"

    id = Column(Integer, primary_key=True, nullable=False)
    username = Column(String, nullable=False, unique=True)
    hashed_password = Column(String, nullable=True)  # Nullable for OAuth users
    email = Column(String, nullable=True, unique=True)  # For OAuth users
    oauth_provider = Column(String, nullable=True)  # "google" or "apple"
    oauth_provider_id = Column(String, nullable=True)  # OAuth provider's user ID
    is_guest = Column(Boolean, nullable=False, server_default="false")
    # Null for accounts older than the column: their signup date was never recorded.
    created_at = Column(TIMESTAMP(timezone=True), nullable=True, server_default=func.now())
    upgraded_at = Column(TIMESTAMP(timezone=True), nullable=True)  # when a guest registered

    # Encrypted (api/apple.py). Kept only so deleting the account can revoke it with Apple.
    apple_refresh_token = Column(Text, nullable=True)

    # A user can have many game files
    game_files = relationship("GameFiles", back_populates="user")

    @property
    def has_password(self) -> bool:
        return self.hashed_password is not None


class UserActivityDay(Base):
    """One row per user per UTC day they made a signed-in request (api/user_activity.py)."""
    __tablename__ = "user_activity_days"

    user_id = Column(Integer, ForeignKey("user.id", ondelete="CASCADE"), primary_key=True)
    day = Column(Date, primary_key=True)


class OAuthTemp(Base):
    """Stores OAuth state and short-lived auth codes. Replaces in-memory dicts for multi-worker/serverless."""
    __tablename__ = "oauth_temp"

    key = Column(String(64), primary_key=True, nullable=False)  # state or auth code
    kind = Column(String(16), nullable=False)  # "oauth_state" or "auth_code"
    payload = Column(JSON, nullable=False)  # JSON: state={mode}; auth_code={token, user}
    expires_at = Column(TIMESTAMP(timezone=True), nullable=True)  # None for state (uses 5min from created_at)
    created_at = Column(TIMESTAMP(timezone=True), nullable=False, server_default=text("now()"))


class GameFiles(Base):
    __tablename__ = "game_files"
    id = Column(Integer, primary_key=True, nullable=False)
    user_id = Column(Integer, ForeignKey("user.id", ondelete="CASCADE"), nullable=False)
    trainer_name = Column(String, nullable=False)
    game_name = Column(String, nullable=False)
    starter_selected = Column(String, nullable=True)
    romhack_variant = Column(String, nullable=True)  # complete | classic for Renegade Platinum
    notes = Column(Text, nullable=True)
    owned_pokemon = relationship("OwnedPokemon", back_populates="game_file", cascade="all, delete")
    gym_progress = Column(ARRAY(JSON), nullable=True)
    route_progress = Column(ARRAY(JSON), nullable=True)
    last_save_progress = Column(JSON, nullable=True)  # {badge_count, tid, sid} from the last save import
    last_accessed = Column(TIMESTAMP(timezone=True), nullable=True, server_default=text('now()'))
    # Null for files older than the column.
    created_at = Column(TIMESTAMP(timezone=True), nullable=True, server_default=func.now())
    updated_at = Column(
        TIMESTAMP(timezone=True),
        nullable=False,
        server_default=text('now()'),
        onupdate=text('now()'),
    )
    user = relationship("User", back_populates="game_files")

class Generation(Base):
    __tablename__ = "generation"

    generation_id = Column(Integer, primary_key=True, nullable=False, unique=True)

    pokemon = Column(ARRAY(String), nullable=False)

    region_id = Column(Integer, unique=True, nullable=False)
    region_name = Column(String, nullable=False)
    regional_cities = Column(ARRAY(String), nullable=False)

    version_groups = Column(ARRAY(String), nullable=False)
    version = relationship("Version", back_populates="generation")
    route = relationship("Route", back_populates="generation")





class Version(Base):
    __tablename__ = "version"

    generation_id = Column(Integer, ForeignKey("generation.generation_id"), nullable=False)
    version_id = Column(Integer, primary_key=True, unique=True, nullable=False)
    version_name = Column(String, nullable=False)
    region_name = Column(String, nullable=False)

    locations_ordered = Column(ARRAY(String), nullable=False)
    pokemon_pool = Column(ARRAY(String), nullable=True)

    generation = relationship("Generation", back_populates="version")
    route = relationship("Route", back_populates="version")

class Route(Base):
    __tablename__ = "route"

    id = Column(Integer, primary_key=True, autoincrement=True)
    name = Column(String, nullable=False)  # e.g. "Route 1"
    version_id = Column(Integer, ForeignKey("version.version_id"), nullable=False)
    region_id = Column(Integer, ForeignKey("generation.region_id"), nullable=False)
    derives_from = Column(String, nullable=True)
    data = Column(JSON, nullable=False)

    generation = relationship("Generation", back_populates="route")
    version = relationship("Version", back_populates="route")


# derived from trainer_data.json
class Gym(Base):
    __tablename__ = "gym"

    id = Column(Integer, primary_key=True, autoincrement=True)
    game_name = Column(String, nullable=False)
    gym_number = Column(Integer, nullable=True)
    gym_path = Column(String, nullable=True)
    badge_path = Column(String, nullable=True)
    location = Column(String, nullable=False)
    trainer_name = Column(String, nullable=True)
    trainer_image = Column(String, nullable=False)
    badge_name =  Column(String, nullable=True)
    badge_type = Column(String, nullable=True)
    pokemon = Column(JSON, nullable=False)
    gym_subtype = Column(String, nullable=True)
    difficulty = Column(String, nullable=True)
    trainer_id = Column(Integer, ForeignKey("trainer.id", ondelete="SET NULL"), nullable=True)

    trainer = relationship("Trainer", backref="gyms")


class Trainer(Base):
    __tablename__ = "trainer"

    id = Column(Integer, primary_key=True, autoincrement=True)
    generation = Column(Integer, nullable=False)
    game_names = Column(ARRAY(String), nullable=False)
    trainer_name = Column(String, nullable=False)
    trainer_image = Column(String, nullable=False)
    location = Column(String, nullable=False)
    route_id = Column(Integer, nullable=True)
    is_important = Column(Boolean, nullable=False, default=False)
    importance_reason = Column(String, nullable=True)
    starter_filter = Column(String, nullable=True)
    # The one version a fight happens in (e.g. "black" for Drayden); NULL when
    # it happens in every version the row lists. See trainer_versions.py.
    version_filter = Column(String, nullable=True)
    battle_order = Column(Integer, nullable=False)
    difficulty = Column(String, nullable=True)
    is_rematch = Column(Boolean, nullable=False, default=False)
    # A level-cap boss (Run & Bun's "[Boss]" fights). Independent of
    # importance_reason, which stays the specific role (gym_leader, rival, ...).
    is_boss = Column(Boolean, nullable=False, default=False, server_default=text("false"))
    pokemon = Column(JSON, nullable=False)
    # NULL for the ROM-extracted bulk of the table, which carries moves, nature,
    # IVs and abilities. Rows imported from the Bulbapedia walkthrough only have
    # species and level, so they are tagged here and callers can say so.
    data_source = Column(String, nullable=True)
    created_at = Column(TIMESTAMP(timezone=True), nullable=False, server_default=text('now()'))


class Type(Base):
    __tablename__ = "type"

    id = Column(Integer, primary_key=True)
    type_name = Column(String, nullable=False)
    generation_introduction = Column(Integer, nullable=False)
    current_damage_relations = Column(JSON, nullable=False)
    past_damage_relations = Column(JSON, nullable=True) # from generation_introduction to past_generation ex. (steel: gen 2 - 5 past damage relations, 6 - onwards current relations)


class Ability(Base):
    __tablename__ = "ability"

    id = Column(Integer, primary_key=True)             # PokeAPI ability ID
    name = Column(String, nullable=False, unique=True) # e.g. "flash-fire"
    description = Column(String, nullable=True)        # English short_effect text


class Item(Base):
    __tablename__ = "item"

    id = Column(Integer, primary_key=True)             # PokeAPI item ID
    name = Column(String, nullable=False, unique=True) # e.g. "choice-band"
    description = Column(String, nullable=True)        # English short_effect text
    sprite = Column(String, nullable=True)             # filename e.g. "choice-band.webp"


class Move(Base):
    __tablename__ = "move"

    id = Column(Integer, primary_key=True)            # PokeAPI move ID
    name = Column(String, nullable=False)              # e.g. "swords-dance"
    type_name = Column(String, nullable=False)         # e.g. "normal", "fire"
    power = Column(Integer, nullable=True)             # null for status moves
    pp = Column(Integer, nullable=True)
    accuracy = Column(Integer, nullable=True)          # null for self-targeting
    damage_class = Column(String, nullable=False)      # "physical"/"special"/"status"
    effect = Column(String, nullable=True)             # English short_effect text
    generation = Column(Integer, nullable=False)       # Gen introduced
    priority = Column(Integer, nullable=False, default=0)


class ProcessedOperation(Base):
    """Idempotency ledger: maps a client-generated operation key to the row it
    created, so replaying the same offline create returns the original row
    instead of duplicating it."""
    __tablename__ = "processed_operations"

    key = Column(String(64), primary_key=True, nullable=False)   # client op UUID
    resource_type = Column(String(32), nullable=False)           # e.g. "owned_pokemon"
    resource_id = Column(Integer, nullable=False)                # server PK created
    created_at = Column(TIMESTAMP(timezone=True), nullable=False, server_default=text('now()'))


class DataGameAccess(Base):
    """Which games a client loaded game data for, per UTC day (api/daily_game_cap.py).

    Shared by every API worker so the daily cap holds across processes. Clients
    are stored as a salted hash, never as an address; rows older than a couple
    of days are deleted as the API runs.
    """
    __tablename__ = "data_game_access"
    __table_args__ = (UniqueConstraint("client_hash", "day", "game", name="uq_data_game_access"),)

    # Insertion order decides which games are within the cap, so workers racing
    # to add a client's next game agree on the result.
    id = Column(Integer, primary_key=True, autoincrement=True)
    client_hash = Column(String(64), nullable=False)
    day = Column(Date, nullable=False)
    game = Column(String(64), nullable=False)
