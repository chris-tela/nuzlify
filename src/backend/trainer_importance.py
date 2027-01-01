import re
import statistics
from difflib import SequenceMatcher


RIVAL_KEYWORDS = ["rival"]

CHAMPION_KEYWORDS = ["champion"]

ELITE_FOUR_KEYWORDS = ["elite four", "elite 4"]

EVIL_TEAM_NAMES = [
    "rocket", "magma", "aqua", "galactic", "plasma",
    "flare", "skull", "team yell", "team star",
]

EVIL_ROLE_KEYWORDS = ["boss", "admin", "leader", "exec", "commander"]

ROMHACK_TEAM_PATTERNS = {
    "team shadow": ("team_shadow", True),
    "shadow grunt": ("team_shadow_grunt", False),
    "shadow scientist": ("team_shadow_grunt", False),
    "ex shadow": ("team_shadow", True),
    "team light": ("team_light", True),
    "light of ruin grunt": ("team_light_grunt", False),
    "black ferrothorn": ("team_shadow", True),
    "black ferrothon": ("team_shadow", True),
    "magma leader": ("evil_team_leader", True),
    "team magma leader": ("evil_team_leader", True),
    "aqua leader": ("evil_team_leader", True),
    "team aqua leader": ("evil_team_leader", True),
}

MEGA_TRAINER_KEYWORDS = ["mega trainer"]

# Prefixes stripped when extracting the base trainer name.
_TRAINER_PREFIXES = [
    "pkmn trainer", "pokemon trainer", "pokémon trainer",
    "gym leader", "leader", "elite four", "elite 4", "admin", "commander",
    "island kahuna", "captain",
    # In-game classes the Gen 5-7 data keeps in the name: "Team Plasma Ghetsis",
    # "Pokémon Professor Kukui", "Aether President Lusamine".
    "team plasma", "team flare", "team skull",
    "pokémon professor", "pokemon professor", "aether president",
]

# NOTABLE_TRAINERS: per-game hardcoded lookup for bosses, named rivals, and
# other important trainers that can't be reliably detected by pattern matching.
# Keys are tuples of game names (matching FILE_MAP values).
# Values map lowercased base name -> importance reason.
NOTABLE_TRAINERS: dict[tuple[str, ...], dict[str, str]] = {
    # Gen 1
    ("red", "blue"): {
        "giovanni": "evil_team_leader",
    },
    ("yellow",): {
        "giovanni": "evil_team_leader",
        "rocket j&j": "evil_team_admin",
        "j&j": "evil_team_admin",
    },
    # Gen 2
    ("gold", "silver"): {
        "rocket exec": "evil_team_admin",
    },
    ("crystal",): {
        "rocket exec": "evil_team_admin",
        "eusine": "rival",
    },
    # Gen 3
    ("ruby", "sapphire"): {
        "archie": "evil_team_leader", "maxie": "evil_team_leader",
        "wally": "rival",
        "matt": "evil_team_admin", "shelly": "evil_team_admin",
        "courtney": "evil_team_admin", "tabitha": "evil_team_admin",
    },
    ("firered", "leafgreen"): {
        "giovanni": "evil_team_leader",
    },
    ("emerald",): {
        "archie": "evil_team_leader", "maxie": "evil_team_leader",
        "wally": "rival",
        "matt": "evil_team_admin", "shelly": "evil_team_admin",
        "courtney": "evil_team_admin", "tabitha": "evil_team_admin",
    },
    # Rom hacks
    ("heart-and-soul",): {
        "giovanni": "evil_team_leader",
        "eusine": "rival",
        "red": "champion",
        "steven": "champion",
    },
    ("emerald-kaizo",): {
        "archie": "evil_team_leader", "maxie": "evil_team_leader",
        "wally": "rival", "may": "rival", "brendan": "rival", "red": "rival",
        "matt": "evil_team_admin", "shelly": "evil_team_admin",
        "courtney": "evil_team_admin", "tabitha": "evil_team_admin",
    },
    ("run-and-bun",): {
        "archie": "evil_team_leader", "maxie": "evil_team_leader",
        "wally": "rival",
        "matt": "evil_team_admin", "shelly": "evil_team_admin",
        "courtney": "evil_team_admin", "tabitha": "evil_team_admin",
    },
    ("renegade-platinum",): {
        "cyrus": "evil_team_leader",
        "mars": "evil_team_admin", "jupiter": "evil_team_admin",
        "saturn": "evil_team_admin",
        "barry": "rival", "dawn": "rival", "lucas": "rival",
        "cheryl": "companion", "mira": "companion", "riley": "companion",
        "marley": "companion", "buck": "companion", "darach": "companion",
        "aaron": "elite_four",
        "cynthia": "champion",
    },
    # Gen 4
    ("diamond", "pearl"): {
        "cyrus": "evil_team_leader",
        "mars": "evil_team_admin", "jupiter": "evil_team_admin",
        "saturn": "evil_team_admin",
        "barry": "rival",
    },
    ("platinum",): {
        "cyrus": "evil_team_leader",
        "mars": "evil_team_admin", "jupiter": "evil_team_admin",
        "saturn": "evil_team_admin",
        "barry": "rival",
    },
    ("heartgold", "soulsilver"): {
        "archer": "evil_team_admin", "ariana": "evil_team_admin",
        "proton": "evil_team_admin", "petrel": "evil_team_admin",
        "eusine": "rival",
        "red": "champion",
    },
    # Gen 5
    ("black", "white"): {
        "n": "evil_team_leader", "ghetsis": "evil_team_leader",
        "cheren": "rival", "bianca": "rival",
        "alder": "champion",
        "caitlin": "elite_four", "marshal": "elite_four",
        "chili": "gym_leader", "cress": "gym_leader",
    },
    ("black-2", "white-2"): {
        "ghetsis": "evil_team_leader",
        "colress": "evil_team_admin", "zinzolin": "evil_team_admin",
        "rood": "evil_team_admin",
        "hugh": "rival",
    },
    ("blaze-black-2-redux", "volt-white-2-redux"): {
        "ghetsis": "evil_team_leader",
        "colress": "evil_team_admin", "zinzolin": "evil_team_admin",
        "rood": "evil_team_admin",
        "hugh": "rival", "bianca": "rival", "nate": "rival", "rosa": "rival",
        "iris": "champion",
        "shauntal": "elite_four", "marshal": "elite_four",
        "grimsley": "elite_four", "caitlin": "elite_four",
        "n": "evil_team_leader",
        "brycen": "gym_leader", "lenora": "gym_leader", "roxanne": "gym_leader",
    },
    # Gen 6
    ("x", "y"): {
        "lysandre": "evil_team_leader",
        "calem": "rival",
        "serena": "rival",
    },
    ("omega-ruby", "alpha-sapphire"): {
        "archie": "evil_team_leader", "maxie": "evil_team_leader",
        "wally": "rival",
        "matt": "evil_team_admin", "shelly": "evil_team_admin",
        "courtney": "evil_team_admin", "tabitha": "evil_team_admin",
    },
    # Gen 7
    ("sun", "moon"): {
        "guzma": "evil_team_leader", "gladion": "rival",
        "hau": "rival", "kukui": "champion",
        "plumeria": "evil_team_admin",
    },
    ("ultra-sun", "ultra-moon"): {
        "guzma": "evil_team_leader", "gladion": "rival",
        "hau": "rival",
        "lusamine": "evil_team_leader",
        "lysandre": "evil_team_leader", "maxie": "evil_team_leader",
        "cyrus": "evil_team_leader", "ghetsis": "evil_team_leader",
    },
    # Gen 8
    ("sword", "shield"): {
        "leon": "champion",
    },
    ("brilliant-diamond", "shining-pearl"): {
        "cyrus": "evil_team_leader",
        "mars": "evil_team_admin", "jupiter": "evil_team_admin",
        "saturn": "evil_team_admin",
        "dawn": "rival", "lucas": "rival", "barry": "rival",
    },
    # Gen 9
    ("scarlet", "violet"): {
        "arven": "rival", "geeta": "champion",
    },
}


def _extract_base_name(trainer_name: str) -> str:
    """
    Extract the base name from a trainer name by stripping known prefixes
    and trailing numbers.

    Examples:
        "Cyrus 1"              -> "cyrus"
        "N 5"                  -> "n"
        "Leader Giovanni"      -> "giovanni"
        "PKMN Trainer Wally"   -> "wally"
        "Admin Plumeria 1"     -> "plumeria"
        "Commander Jupiter 1"  -> "jupiter"
    """
    name = trainer_name.strip().lower()
    # Strip context after pipe separator (e.g. "Cyrus 1 | TCHQ" -> "Cyrus 1").
    name = name.split("|")[0].strip()
    # Strip trailing number.
    name = re.sub(r"\s+\d+$", "", name)
    # Strip known prefixes.
    for prefix in _TRAINER_PREFIXES:
        if name.startswith(prefix + " "):
            name = name[len(prefix) + 1:]
            break
    return name.strip()


def _fuzzy_match_gym_leader(trainer_name: str, gym_leader_names: set[str]) -> bool:
    """
    Check whether trainer_name matches any gym leader name using fuzzy matching.

    Handles cases like:
        "Leader Bugsy" vs "Bugsy"
        "Surge" vs "Lt. Surge"
        "Tate&Liza" vs "Tate & Liza"
    """
    if not gym_leader_names:
        return False

    # Extract base name (strips "Leader " prefix and trailing numbers).
    base = _extract_base_name(trainer_name)

    # Exact match against gym leader names.
    if base in gym_leader_names:
        return True

    # Also try the full lowered name (without prefix stripping).
    name_lower = re.sub(r"\s+\d+$", "", trainer_name.strip().lower())
    if name_lower in gym_leader_names:
        return True

    # Fuzzy matching: check if any gym leader name is sufficiently similar.
    for gym_name in gym_leader_names:
        # Check if either contains the other (handles "Surge" in "Lt. Surge").
        if base in gym_name or gym_name in base:
            return True
        # Normalise punctuation for comparison (e.g. "tate&liza" vs "tate & liza").
        base_norm = re.sub(r"[^a-z]", "", base)
        gym_norm = re.sub(r"[^a-z]", "", gym_name)
        if base_norm == gym_norm:
            return True
        # SequenceMatcher for remaining edge cases.
        if SequenceMatcher(None, base, gym_name).ratio() >= 0.8:
            return True

    return False


def _lookup_notable_trainer(
    trainer_name: str,
    game_names: tuple[str, ...],
) -> str | None:
    """
    Look up the trainer in NOTABLE_TRAINERS for the given game.
    Returns the importance reason string, or None if not found.
    """
    notable = NOTABLE_TRAINERS.get(game_names)
    if not notable:
        return None

    base = _extract_base_name(trainer_name)

    # Direct base name lookup.
    reason = notable.get(base)
    if reason:
        return reason

    # Also try the full lowered name with just trailing numbers stripped,
    # to match entries like "rocket exec".
    name_stripped = re.sub(r"\s+\d+$", "", trainer_name.strip().lower())
    reason = notable.get(name_stripped)
    if reason:
        return reason

    return None


def classify_importance(
    trainer_name: str,
    location: str,
    gym_leader_names: set[str],
    game_names: tuple[str, ...] = (),
) -> tuple[str | None, bool]:
    """
    Classify a trainer's importance based on role.

    Args:
        trainer_name: The trainer's name from JSON
        location: The trainer's location from JSON
        gym_leader_names: Set of known gym leader names (lowercased) from Gym table
        game_names: Tuple of game names (e.g. ("diamond", "pearl")) for
                    notable trainer lookup

    Returns:
        (importance_reason, is_important) tuple
    """
    name_lower = trainer_name.lower()
    location_lower = location.lower()

    # 1. Rival keyword in name
    if any(kw in name_lower for kw in RIVAL_KEYWORDS):
        return ("rival", True)

    # 2. Champion keyword in name or location
    if any(kw in name_lower for kw in CHAMPION_KEYWORDS) or any(
        kw in location_lower for kw in CHAMPION_KEYWORDS
    ):
        return ("champion", True)

    # 3. Elite Four — check both name and location
    if any(kw in name_lower for kw in ELITE_FOUR_KEYWORDS) or any(
        kw in location_lower for kw in ELITE_FOUR_KEYWORDS
    ):
        return ("elite_four", True)

    # 4a. Island Kahuna (Gen 7)
    if name_lower.startswith("island kahuna"):
        return ("island_kahuna", True)

    # 4b. Mina's Trial gauntlet (USUM) — captains/totems fought at this location
    if "mina" in location_lower and "trial" in location_lower:
        return ("minas_trial", True)

    # 4c. Trial Captain (Gen 7). Other games have captains too (Odyssey's lead guilds).
    is_alola = not game_names or any(g.lower().endswith(("sun", "moon")) for g in game_names)
    if is_alola and name_lower.startswith("captain "):
        return ("trial_captain", True)

    # 4d. Totem/Trial Pokemon (Gen 7)
    if name_lower.startswith("totem ") or name_lower in ("totem", "trial"):
        return ("totem_pokemon", True)

    # 4e. Gym leader — by "Leader" prefix in name or gym location.
    #     This must come BEFORE notable trainer lookup so dual-role trainers
    #     like Giovanni are correctly classified as gym_leader when fought
    #     as "Leader Giovanni" or at a gym location.
    is_gym_location = "gym" in location_lower
    has_leader_prefix = (
        name_lower.startswith("leader ")
        or name_lower.startswith("gym leader ")
        or name_lower.startswith("gym leaders ")
    )
    # "Leader X" / "Gym Leader X" is an explicit gym leader designation in the trainer data.
    if has_leader_prefix:
        return ("gym_leader", True)
    # At a gym location + matches a known gym leader name → gym_leader.
    if is_gym_location and _fuzzy_match_gym_leader(trainer_name, gym_leader_names):
        return ("gym_leader", True)

    # 5. Romhack-specific teams (Team Shadow, Team Light, etc.)
    for pattern, (reason, important) in ROMHACK_TEAM_PATTERNS.items():
        if name_lower.startswith(pattern):
            return (reason, important)

    # 5a. Mega Trainer prefix
    if any(kw in name_lower for kw in MEGA_TRAINER_KEYWORDS):
        return ("mega_trainer", True)

    # 6. Evil team (pattern match). "star" must not match the Rising Star class.
    has_team_name = (
        not name_lower.startswith("rising star")
        and any(re.search(rf"(?<![a-z]){re.escape(team)}(?![a-z])", name_lower) for team in EVIL_TEAM_NAMES)
    )
    has_role = any(role in name_lower for role in EVIL_ROLE_KEYWORDS)
    # 6a. Team name + role keyword → important admin
    if has_team_name and has_role:
        return ("evil_team_admin", True)
    # 6b. Named bosses (Jessie & James, Giovanni, etc.) before generic grunt.
    if game_names:
        notable_reason = _lookup_notable_trainer(trainer_name, game_names)
        if notable_reason:
            return (notable_reason, True)
    # 6c. Team name only (grunts like "Rocket", "Galactic Grunt") → labeled but not important
    if has_team_name:
        return ("evil_team_grunt", False)

    return (None, False)


def detect_level_outliers(
    trainer_levels: list[dict],
    window: int = 3,
    threshold: float = 1.2,
) -> set[int]:
    """
    Detect trainers whose average pokemon level is an outlier
    compared to nearby trainers (+-window in battle_order).

    Args:
        trainer_levels: List of {"battle_order": int, "avg_level": float}
        window: Number of neighbors on each side to compare
        threshold: Multiplier — if avg_level > median * threshold, it's an outlier

    Returns:
        Set of battle_order values that are outliers
    """
    outliers = set()
    sorted_trainers = sorted(trainer_levels, key=lambda t: t["battle_order"])

    for i, trainer in enumerate(sorted_trainers):
        start = max(0, i - window)
        end = min(len(sorted_trainers), i + window + 1)
        neighbors = [
            sorted_trainers[j]["avg_level"]
            for j in range(start, end)
            if j != i
        ]
        if not neighbors:
            continue
        median_level = statistics.median(neighbors)
        if median_level > 0 and trainer["avg_level"] > median_level * threshold:
            outliers.add(trainer["battle_order"])

    return outliers
