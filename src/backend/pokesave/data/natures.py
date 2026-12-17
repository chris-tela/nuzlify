"""Pokemon nature lookup tables.

Natures were introduced in Generation III. Each Pokemon has one of 25 natures
which affects stat growth: one stat gets +10% and another gets -10%.
5 natures are neutral (same stat boosted and hindered).

Nature is determined by PID % 25 in Gen 3-4, or stored explicitly in Gen 5.
"""

NATURE_NAMES: dict[int, str] = {
    0: "Hardy",
    1: "Lonely",
    2: "Brave",
    3: "Adamant",
    4: "Naughty",
    5: "Bold",
    6: "Docile",
    7: "Relaxed",
    8: "Impish",
    9: "Lax",
    10: "Timid",
    11: "Hasty",
    12: "Serious",
    13: "Jolly",
    14: "Naive",
    15: "Modest",
    16: "Mild",
    17: "Quiet",
    18: "Bashful",
    19: "Rash",
    20: "Calm",
    21: "Gentle",
    22: "Sassy",
    23: "Careful",
    24: "Quirky",
}

# Nature stat modifiers: (increased_stat, decreased_stat) or None for neutral natures.
# Neutral natures (Hardy, Docile, Serious, Bashful, Quirky) have the same stat
# boosted and hindered, resulting in no net change.
NATURE_MODIFIERS: dict[int, tuple[str, str] | None] = {
    0: None,                            # Hardy    - neutral
    1: ("attack", "defense"),           # Lonely
    2: ("attack", "speed"),             # Brave
    3: ("attack", "sp_attack"),         # Adamant
    4: ("attack", "sp_defense"),        # Naughty
    5: ("defense", "attack"),           # Bold
    6: None,                            # Docile   - neutral
    7: ("defense", "speed"),            # Relaxed
    8: ("defense", "sp_attack"),        # Impish
    9: ("defense", "sp_defense"),       # Lax
    10: ("speed", "attack"),            # Timid
    11: ("speed", "defense"),           # Hasty
    12: None,                           # Serious  - neutral
    13: ("speed", "sp_attack"),         # Jolly
    14: ("speed", "sp_defense"),        # Naive
    15: ("sp_attack", "attack"),        # Modest
    16: ("sp_attack", "defense"),       # Mild
    17: ("sp_attack", "speed"),         # Quiet
    18: None,                           # Bashful  - neutral
    19: ("sp_attack", "sp_defense"),    # Rash
    20: ("sp_defense", "attack"),       # Calm
    21: ("sp_defense", "defense"),      # Gentle
    22: ("sp_defense", "speed"),        # Sassy
    23: ("sp_defense", "sp_attack"),    # Careful
    24: None,                           # Quirky   - neutral
}
