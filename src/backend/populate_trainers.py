"""
Populate the Trainer table from Gen JSON data files.

Reads each JSON file, computes true stats for every trainer pokemon,
fuzzy-matches locations to routes, classifies importance, detects
level outliers, and inserts Trainer rows.

Usage:
    python populate_trainers.py
"""

import json
import re
import sys
from pathlib import Path

from sqlalchemy import func, or_
from sqlalchemy.orm import Session

from calc import _calculate_stat, _nature_multiplier, STAT_KEYS, resolve_base_stats_for_generation
from romhack_species import resolve_types
from route_matching import fuzzy_match_route
from trainer_importance import classify_importance, detect_level_outliers
from trainer_versions import version_filter_for
from db.models import Trainer, AllPokemon, Route, Gym, Version
from db.database import SessionLocal

# FILE_MAP: JSON path (relative to src/data/) -> (game_names, generation)
FILE_MAP = {
    "Gen1/RedBlue.json": (["red", "blue"], 1),
    "Gen1/Yellow.json": (["yellow"], 1),
    "Gen2/GS.json": (["gold", "silver"], 2),
    "Gen2/Crystal.json": (["crystal"], 2),
    "Gen3/RS.json": (["ruby", "sapphire"], 3),
    "Gen3/FRLG.json": (["firered", "leafgreen"], 3),
    "Gen3/Emerald.json": (["emerald"], 3),
    "Gen4/DP.json": (["diamond", "pearl"], 4),
    "Gen4/Plat.json": (["platinum"], 4),
    "Gen4/HGSS.json": (["heartgold", "soulsilver"], 4),
    "Gen5/BW.json": (["black", "white"], 5),
    "Gen5/B2W2.json": (["black-2", "white-2"], 5),
    "Gen6/XY.json": (["x", "y"], 6),
    "Gen6/ORAS.json": (["omega-ruby", "alpha-sapphire"], 6),
    "Gen7/SM.json": (["sun", "moon"], 7),
    "Gen7/USUM.json": (["ultra-sun", "ultra-moon"], 7),
    "Gen8/SS.json": (["sword", "shield"], 8),
    "Gen8/BDSP.json": (["brilliant-diamond", "shining-pearl"], 8),
    "Gen9/SV.json": (["scarlet", "violet"], 9),
}

# Resolve project paths relative to this script's location.
BACKEND_DIR = Path(__file__).resolve().parent          # src/backend
DATA_DIR = BACKEND_DIR.parent / "data"                 # src/data
SPRITES_DIR = DATA_DIR / "sprites"                     # src/data/sprites

# Sprite resolution: map trainer names to sprite image paths

# Map FILE_MAP keys to the sprite filename prefix used in src/data/sprites/.
SPRITE_PREFIX_MAP = {
    "Gen1/RedBlue.json": "rg",
    "Gen1/Yellow.json": "y",
    "Gen2/GS.json": "gs",
    "Gen2/Crystal.json": "gs",
    "Gen3/RS.json": "rs",
    "Gen3/FRLG.json": "frlg",
    "Gen3/Emerald.json": "rs",
    "Gen4/DP.json": "dp",
    "Gen4/Plat.json": "dp",
    "Gen4/HGSS.json": "hgss",
    "Gen5/BW.json": "bw",
    "Gen5/B2W2.json": "b2w2",
    "Gen6/XY.json": "xy",
    "Gen6/ORAS.json": "oras",
    "Gen7/SM.json": "sm",
    "Gen7/USUM.json": "usum",
    "Gen8/SS.json": "ss",
    "Gen8/BDSP.json": "bdsp",
}

# Per-game aliases for trainer names that don't follow the standard
# normalisation rules.  Keys are (sprite_prefix, normalised_name).
_SPRITE_ALIASES: dict[tuple[str, str], str] = {
    # Gen 1 Red/Blue
    ("rg", "rival"):        "blue_1",
    ("rg", "rival_champ"):  "blue_1",
    ("rg", "champion"):     "blue_1",
    ("rg", "surge"):        "lt_surge",
    ("rg", "pokemaniac"):   "pok_maniac",
    ("rg", "cooltrainer"):  "cooltrainer_m",
    ("rg", "jr_trainer"):   "jr_trainer_m",
    ("rg", "jr_traimer"):   "jr_trainer_m",
    ("rg", "swimmer"):      "swimmer_m",
    ("rg", "black_belt"):   "blackbelt",
    # Gen 1 Yellow
    ("y", "rival"):         "blue_1",
    ("y", "rival_champ"):   "blue_1",
    ("y", "champion"):      "blue_1",
    ("y", "surge"):         "lt_surge",
    ("y", "pokemaniac"):    "pok_maniac",
    ("y", "cooltrainer"):   "cooltrainer_m",
    ("y", "jr_trainer"):    "jr_trainer_m",
    ("y", "jr_traimer"):    "jr_trainer_m",
    ("y", "swimmer"):       "swimmer_m",
    ("y", "black_belt"):    "blackbelt",
    # Gen 2 GS / Crystal
    ("gs", "rival"):        "silver_1",
    ("gs", "pkmn_trainer_red"): "red",
    ("gs", "pokefan"):      "pok_fan_m",
    ("gs", "pokéfan"):      "pok_fan_m",
    ("gs", "pokemaniac"):   "pok_maniac",
    ("gs", "cooltrainer"):  "cooltrainer_m",
    ("gs", "cool_trainer"):  "cooltrainer_m",
    ("gs", "swimmer"):      "swimmer_m",
    ("gs", "swimmer_f"):    "swimmer_m",
    ("gs", "schoolboy"):    "school_kid_m",
    ("gs", "school_kid"):   "school_kid_m",
    ("gs", "rocket_grunt"): "rocket_grunt_m",
    ("gs", "team_rocket_grunt"): "rocket_grunt_m",
    ("gs", "grunt"):        "rocket_grunt_m",
    ("gs", "blackbelt"):    "black_belt",
    ("gs", "fire_breather"): "firebreather",
    ("gs", "firebreather"): "firebreather",
    ("gs", "burgular"):     "burglar",
    ("gs", "border"):       "boarder",
    ("gs", "birdkeeper"):   "bird_keeper",
    ("gs", "picknicker"):   "picnicker",
    ("gs", "surge"):        "lt_surge",
    ("gs", "poke_maniac"):  "pok_maniac",
    ("gs", "pshycic"):      "psychic",
    ("gs", "rocket_exec"):  "rocket_grunt_m",
    ("gs", "rocket_executive"): "rocket_grunt_m",
    ("gs", "twins"):        "twins",
    ("gs", "fisher"):       "fisherman",
    ("gs", "amy"):          "twins",
    ("gs", "jo"):           "twins",
    ("gs", "meg"):          "twins",
    # Gen 3 RS / Emerald
    ("rs", "rival"):        "wally",
    ("rs", "aqua_grunt"):   "team_aqua_grunt_m",
    ("rs", "magma_grunt"):  "team_magma_grunt_m",
    ("rs", "team_aqua_grunt"): "team_aqua_grunt_m",
    ("rs", "team_magma_grunt"): "team_magma_grunt_m",
    ("rs", "aqua_admin"):   "team_aqua_grunt_m",
    ("rs", "magma_admin"):  "team_magma_grunt_m",
    ("rs", "grunt"):        "team_aqua_grunt_m",
    ("rs", "grunt_weather_ins"): "team_magma_grunt_m",
    ("rs", "cooltrainer"):  "cooltrainer_m",
    ("rs", "swimmer"):      "swimmer_m",
    ("rs", "pokefan"):      "pok_fan_m",
    ("rs", "pokéfan"):      "pok_fan_m",
    ("rs", "pokemaniac"):   "pok_maniac",
    ("rs", "tate&liza"):    "tate_and_liza",
    ("rs", "tate"):         "tate_and_liza",
    ("rs", "liza"):         "tate_and_liza",
    ("rs", "pokemon_breeder"): "pok_mon_breeder_m",
    ("rs", "pokémon_breeder"): "pok_mon_breeder_m",
    ("rs", "pokemon_ranger"): "pok_mon_ranger_m",
    ("rs", "pokémon_ranger"): "pok_mon_ranger_m",
    ("rs", "pkmn_trainer"): "wally",
    ("rs", "gentlman"):     "gentleman",
    ("rs", "batle_girl"):   "battle_girl",
    ("rs", "old_couple"):   "old_couple",
    ("rs", "sr_and_jr"):    "sr_and_jr",
    ("rs", "interviewer"):  "interviewer",
    ("rs", "pokémaniac"):   "pok_maniac",
    ("rs", "swimmer_f"):    "swimmer_m",
    ("rs", "picknicker"):   "picnicker",
    ("rs", "gatekeeper"):   "gentleman",
    ("rs", "triathlete"):   "triathlete_runner_m",
    ("rs", "traithlete"):   "triathlete_runner_m",
    ("rs", "trialthete"):   "triathlete_runner_m",
    ("rs", "winstrate"):    "lady",
    ("rs", "team_magma_straggler"): "team_magma_grunt_m",
    ("rs", "youg_couple"):  "young_couple",
    ("rs", "sis_&_bro"):    "sis_and_bro",
    ("rs", "sis_and_bro"):  "sis_and_bro",
    ("rs", "sr_&_jr"):      "sr_and_jr",
    ("rs", "twins"):        "twins",
    ("rs", "young_couple"): "young_couple",
    ("rs", "pokemon_trainer_wally"): "wally",
    ("rs", "pokemon_trainer_steven"): "steven",
    # Gen 3 FRLG
    ("frlg", "rival"):       "cooltrainer_m",
    ("frlg", "rival_champ"): "cooltrainer_m",
    ("frlg", "champion_blue"): "cooltrainer_m",
    ("frlg", "blue"):        "cooltrainer_m",
    ("frlg", "surge"):       "lt_surge",
    ("frlg", "pokemaniac"):  "pok_maniac",
    ("frlg", "cooltrainer"): "cooltrainer_m",
    ("frlg", "cool_couple"): "cool_couple",
    ("frlg", "crush_kin"):   "crush_kin",
    ("frlg", "swimmer"):     "swimmer_m",
    ("frlg", "rocket_grunt"): "team_rocket_grunt_m",
    ("frlg", "grunt"):       "team_rocket_grunt_m",
    ("frlg", "gentlman"):    "gentleman",
    ("frlg", "pokefan"):     "pok_fan_m",
    ("frlg", "pokéfan"):     "pok_fan_m",
    ("frlg", "sis_and_bro"): "sis_and_bro",
    ("frlg", "picknicker"):  "picnicker",
    ("frlg", "swimmer_f"):   "swimmer_m",
    ("frlg", "saillor"):    "sailor",
    # Gen 4 DP / Plat
    ("dp", "rival"):        "barry",
    ("dp", "wake"):         "crasher_wake",
    ("dp", "surge"):        "lt_surge",
    ("dp", "cooltrainer"):  "ace_trainer_m",
    ("dp", "swimmer"):      "swimmer_m",
    ("dp", "grunt"):        "galactic_grunt_m",
    ("dp", "galactic_grunt"): "galactic_grunt_m",
    ("dp", "twins"):        "twins",
    ("dp", "young_couple"): "young_couple",
    ("dp", "rancher"):      "rancher",
    ("dp", "cowgirl"):      "cowgirl",
    ("dp", "jogger"):       "jogger",
    ("dp", "veteran"):      "veteran",
    ("dp", "worker"):       "worker",
    ("dp", "cyclist"):      "cyclist_m",
    ("dp", "pokefan"):      "pok_fan_m",
    ("dp", "pokéfan"):      "pok_fan_m",
    ("dp", "poke_kid"):     "pok__kid",
    ("dp", "pokemon_breeder"): "pok_mon_breeder_m",
    ("dp", "pokemon_ranger"): "pok_mon_ranger_m",
    ("dp", "pokémon_breeder"): "pok_mon_breeder_m",
    ("dp", "pokémon_ranger"): "pok_mon_ranger_m",
    ("dp", "pokemon_trainer"): "ace_trainer_m",
    ("dp", "breeder"):      "pok_mon_breeder_m",
    ("dp", "mars_&_jupiter"): "mars",
    ("dp", "double_team"):  "double_team",
    ("dp", "belle_&_pa"):   "double_team",
    ("dp", "belle"):        "double_team",
    ("dp", "fisherma"):     "fisherman",
    ("dp", "picknicker"):   "picnicker",
    ("dp", "swimmer_f"):    "swimmer_m",
    ("dp", "policeman"):    "officer",
    ("dp", "al"):           "double_team",
    ("dp", "ava"):          "young_couple",
    ("dp", "beth"):         "young_couple",
    ("dp", "emma"):         "young_couple",
    ("dp", "jo"):           "twins",
    ("dp", "mike"):         "young_couple",
    ("dp", "teri"):         "twins",
    ("dp", "ranger"):       "pok_mon_ranger_m",
    ("dp", "rancho"):       "rancher",
    ("dp", "sceintist"):    "scientist",
    # Gen 4 HGSS
    ("hgss", "rival"):       "silver",
    ("hgss", "pkmn_trainer_red"): "red",
    ("hgss", "surge"):       "lt_surge",
    ("hgss", "pokemaniac"):  "pok_maniac",
    ("hgss", "pokefan"):     "pok_fan_m",
    ("hgss", "pokéfan"):     "pok_fan_m",
    ("hgss", "cooltrainer"): "ace_trainer_m",
    ("hgss", "cool_trainer"): "ace_trainer_m",
    ("hgss", "swimmer"):     "swimmer_m",
    ("hgss", "rocket_grunt"): "rocket_grunt_m",
    ("hgss", "grunt"):       "rocket_grunt_m",
    ("hgss", "schoolboy"):   "school_kid_m",
    ("hgss", "school_kid"):  "school_kid_m",
    ("hgss", "blackbelt"):   "black_belt",
    ("hgss", "fire_breather"): "firebreather",
    ("hgss", "firebreather"): "firebreather",
    ("hgss", "burgular"):    "burglar",
    ("hgss", "border"):      "boarder",
    ("hgss", "younger"):     "youngster",
    ("hgss", "younster"):    "youngster",
    ("hgss", "team_rocket_grunt"): "rocket_grunt_m",
    ("hgss", "twins"):       "twins",
    ("hgss", "young_couple"): "young_couple",
    ("hgss", "double_team"): "double_team",
    ("hgss", "executive"):   "rocket_exec",
    ("hgss", "birdkeeper"):  "bird_keeper",
    ("hgss", "archer"):      "rocket_grunt_m",
    ("hgss", "ariana"):      "rocket_grunt_m",
    ("hgss", "proton"):      "rocket_grunt_m",
    ("hgss", "petrel"):      "petrel",
    ("hgss", "picknicker"):  "picnicker",
    ("hgss", "amy"):         "twins",
    ("hgss", "clea"):        "twins",
    ("hgss", "day"):         "twins",
    ("hgss", "duff"):        "twins",
    ("hgss", "elan"):        "twins",
    ("hgss", "jo"):          "twins",
    ("hgss", "meg"):         "twins",
    ("hgss", "kay"):         "twins",
    ("hgss", "moe"):         "twins",
    ("hgss", "poke_maniac"): "pok_maniac",
    ("hgss", "pshycic"):    "psychic",
    ("hgss", "schhool_kid"): "school_kid_m",
    ("hgss", "pokemon_trainer"): "ace_trainer_m",
    ("hgss", "policeman"):  "officer",
    ("hgss", "swimmer_f"):   "swimmer_m",
    ("hgss", "fisher"):      "fisherman",
    ("hgss", "elder"):       "sage",
    # Gen 5 BW
    ("bw", "rival"):        "cheren",
    ("bw", "grunt"):        "plasma_grunt_m",
    ("bw", "pokéfan"):      "pok_fan_m",
    ("bw", "pokefan"):      "pok_fan_m",
    ("bw", "pokémon_breeder"): "pok_mon_breeder_m",
    ("bw", "pokémon_ranger"): "pok_mon_ranger_m",
    ("bw", "pokemon_breeder"): "pok_mon_breeder_m",
    ("bw", "pokemon_ranger"): "pok_mon_ranger_m",
    ("bw", "swimmer"):      "swimmer_m",
    ("bw", "swimmer_f"):    "swimmer_m",
    ("bw", "clerk"):        "clerk_m",
    ("bw", "backpacker"):   "backpacker_m",
    ("bw", "school_kid"):   "school_kid_m",
    ("bw", "cyclist"):      "cyclist_m",
    ("bw", "pok_fan"):      "pok_fan_m",
    ("bw", "breeder"):      "pok_mon_breeder_m",
    ("bw", "picknicker"):   "picnicker",
    ("bw", "houghneck"):    "roughneck",
    ("bw", "team_plasma"):  "hooligans",
    ("bw", "veteran"):      "ace_trainer_m",
    ("bw", "ranger"):       "pok_mon_ranger_m",
    ("bw", "psychic"):      "psychic",
    # Gen 5 B2W2
    ("b2w2", "rival"):       "hugh",
    ("b2w2", "grunt"):       "plasma_grunt_m",
    ("b2w2", "plasma_shadow"): "plasma_grunt_m",
    ("b2w2", "plasma_double"): "plasma_grunt_m",
    ("b2w2", "team_plasma"): "plasma_grunt_m",
    ("b2w2", "pokéfan"):     "pok_fan_m",
    ("b2w2", "pokefan"):     "pok_fan_m",
    ("b2w2", "pokémon_breeder"): "pok_mon_breeder_m",
    ("b2w2", "pokémon_ranger"): "pok_mon_ranger_m",
    ("b2w2", "pokemon_breeder"): "pok_mon_breeder_m",
    ("b2w2", "pokemon_ranger"): "pok_mon_ranger_m",
    ("b2w2", "swimmer"):     "swimmer_m",
    ("b2w2", "swimmer_f"):  "swimmer_m",
    ("b2w2", "clerk"):      "clerk_m",
    ("b2w2", "backpacker"): "backpacker_m",
    ("b2w2", "school_kid"): "school_kid_m",
    ("b2w2", "cyclist"):    "cyclist_m",
    ("b2w2", "pok_fan"):    "pok_fan_m",
    ("b2w2", "breeder"):    "pok_mon_breeder_m",
    ("b2w2", "picknicker"):  "picnicker",
    ("b2w2", "ranger"):      "pok_mon_ranger_m",
    ("b2w2", "pkmn_ranger"): "pok_mon_ranger_m",
    ("b2w2", "policeman"):   "officer",
    ("b2w2", "preeschooler"): "preschooler_m",
    ("b2w2", "parsol_lady"): "parasol_lady",
    ("b2w2", "motorcyclist"): "biker",
    ("b2w2", "gf"):          "gentleman",
    ("b2w2", "ghetsis"):     "plasma_grunt_m",
    ("b2w2", "guitarist"):   "guitarist",
    ("b2w2", "dancer"):      "dancer",
    ("b2w2", "ava"):         "twins",
    ("b2w2", "claude"):      "twins",
    ("b2w2", "rob"):         "twins",
    ("b2w2", "sola"):        "twins",
    ("b2w2", "stu"):         "twins",
    # Gen 6 XY
    ("xy", "rival"):            "calem",
    ("xy", "grunt"):            "team_flare_grunt_m",
    ("xy", "flare_admin"):      "team_flare_admin_m",
    ("xy", "pokefan"):          "poke_fan_m",
    ("xy", "pokéfan"):          "poke_fan_m",
    ("xy", "poke_fan"):         "poke_fan_m",
    ("xy", "pokémon_breeder"):  "pokemon_breeder_m",
    ("xy", "pokemon_breeder"):  "pokemon_breeder_m",
    ("xy", "pokémon_ranger"):   "pokemon_ranger_m",
    ("xy", "pokemon_ranger"):   "pokemon_ranger_m",
    ("xy", "pokémon_trainer"):  "az",
    ("xy", "pokemon_trainer"):  "az",
    ("xy", "swimmer"):          "swimmer_f",
    ("xy", "furisode_girl"):    "furisode_girl_1",
    ("xy", "twins"):            "mysterious_sisters",
    ("xy", "worker"):           "worker_a",
    ("xy", "brains_&_brawn"):   "brains_and_brawn",
    ("xy", "brains_and_brawn"): "brains_and_brawn",
    ("xy", "brains"):           "brains_and_brawn",
    ("xy", "successor"):        "korrina",
    ("xy", "successor_korrina"): "korrina",
    ("xy", "professor_sycamore"): "sycamore",
    ("xy", "sycamore"):         "sycamore",
    ("xy", "lumiose_gang_member"): "punk_guy",
    ("xy", "bryoyn"):           "bryony",
    ("xy", "garçon"):           "garcon",
    ("xy", "celosia_&_bryony"): "celosia",
    ("xy", "tierno_and_trev"):  "tierno",
    ("xy", "hex_maniac"):       "hex_maniac",
    ("xy", "fairy_tale_girl"):  "furisode_girl_1",
    ("xy", "black_belt"):       "black_belt",
    ("xy", "backpacker"):       "backpacker",
    ("xy", "champion"):         "diantha",
    ("xy", "elite_four"):       "malva",
    ("xy", "leader"):           "grant",
    # Gen 6 ORAS
    ("oras", "rival"):           "wally",
    ("oras", "aqua_grunt"):      "team_aqua_grunt_m",
    ("oras", "magma_grunt"):     "team_magma_grunt_m",
    ("oras", "a_grunt"):         "team_aqua_grunt_m",
    ("oras", "m_grunt"):         "team_magma_grunt_m",
    ("oras", "grunt"):           "team_aqua_grunt_m",
    ("oras", "pokefan"):         "poke_fan_m",
    ("oras", "pokéfan"):         "poke_fan_m",
    ("oras", "poke_fan"):        "poke_fan_m",
    ("oras", "poke_maniac"):     "poke_maniac",
    ("oras", "pokémon_breeder"): "pokemon_breeder_m",
    ("oras", "pokemon_breeder"): "pokemon_breeder_m",
    ("oras", "pokémon_ranger"):  "pokemon_ranger_m",
    ("oras", "pokemon_ranger"):  "pokemon_ranger_m",
    ("oras", "liza_and_tate"):   "liza_and_tate",
    ("oras", "liza"):            "liza_and_tate",
    ("oras", "tate"):            "liza_and_tate",
    ("oras", "leaders_tate"):    "liza_and_tate",
    ("oras", "champion"):        "steven",
    ("oras", "e4"):              "sidney",
    ("oras", "leader"):          "roxanne",
    ("oras", "watson"):          "wattson",
    ("oras", "schoolkid"):       "schoolkid_m",
    ("oras", "hideki"):          "ace_trainer_m",
    ("oras", "swimmer"):         "swimmer_m",
    # Gen 7 SM
    ("sm", "grunt"):             "team_skull_grunt_m",
    ("sm", "grunt_double"):      "team_skull_grunt_m",
    ("sm", "swimmer"):           "swimmer_m",
    ("sm", "pokemon_breeder"):   "pokemon_breeder_m",
    ("sm", "pokémon_breeder"):   "pokemon_breeder_m",
    ("sm", "pokemon_ranger"):    "pokemon_breeder_m",
    ("sm", "captain"):           "ilima",
    ("sm", "island_kahuna"):     "hala",
    ("sm", "elite_four"):        "acerola",
    ("sm", "rival"):             "hau",
    ("sm", "pokefan"):           "gentleman",
    ("sm", "poke_fan"):          "gentleman",
    ("sm", "backpacker"):        "backpacker_f",
    ("sm", "swimmers"):          "swimmers",
    ("sm", "youth_athlete"):     "youth_athlete_m",
    ("sm", "office_worker"):     "office_worker_m",
    ("sm", "rising_star"):       "rising_star_m",
    ("sm", "veteran"):           "veteran_m",
    ("sm", "trial_guide"):       "trial_guide_m",
    ("sm", "tourist_couple"):    "tourist_couple_1",
    ("sm", "aether_foundation_employee"): "aether_foundation_employee_m",
    ("sm", "aether_foundation"): "aether_foundation_m",
    ("sm", "employee"):          "aether_foundation_employee_m",
    ("sm", "faba"):              "faba",
    ("sm", "teacher"):           "pokemon_breeder_m",
    ("sm", "principal"):         "gentleman",
    # Gen 7 USUM
    ("usum", "grunt"):           "team_skull_grunt_m",
    ("usum", "grunt_double"):    "team_skull_grunt_m",
    ("usum", "swimmer"):         "swimmer_m",
    ("usum", "pokemon_breeder"): "pokemon_breeder_m",
    ("usum", "pokémon_breeder"): "pokemon_breeder_m",
    ("usum", "captain"):         "ilima",
    ("usum", "island_kahuna"):   "hala",
    ("usum", "elite_four"):      "acerola",
    ("usum", "rival"):           "hau",
    ("usum", "kantonian_gym_leader"): "blue",
    ("usum", "backpacker"):      "backpacker_f",
    ("usum", "swimmers"):        "swimmers",
    ("usum", "veteran"):         "veteran_m",
    ("usum", "aether_foundation_employee"): "aether_foundation_employee_m",
    ("usum", "aether_foundation"): "aether_foundation_m",
    ("usum", "employee"):          "aether_foundation_employee_m",
    ("usum", "faba"):              "faba",
    ("usum", "teacher"):           "pokemon_breeder_m",
    ("usum", "principal"):         "gentleman",
    ("usum", "reporter"):          "sightseer_m",
    ("usum", "actor"):             "dancer",
    # Gen 8 SS (Sword/Shield) - many sprites have _swsh suffix
    ("ss", "grunt"):             "team_yell_grunt_m",
    ("ss", "grunt_double"):      "team_yell_grunt_m",
    ("ss", "champion"):          "leon",
    ("ss", "gym_leader"):        "milo",
    ("ss", "swimmer"):           "swimmer_m",
    ("ss", "artist"):            "artist_swsh",
    ("ss", "backpacker"):        "backpacker_swsh",
    ("ss", "beauty"):            "beauty_swsh",
    ("ss", "black_belt"):        "black_belt_swsh",
    ("ss", "cook"):              "cook_swsh",
    ("ss", "dancer"):            "dancer_swsh",
    ("ss", "fisher"):            "fisher_swsh",
    ("ss", "fisherman"):         "fisher_swsh",
    ("ss", "gentleman"):         "gentleman_swsh",
    ("ss", "hiker"):             "hiker_swsh",
    ("ss", "interviewers"):      "interviewers_swsh",
    ("ss", "madame"):            "madame_swsh",
    ("ss", "office_worker"):     "office_worker_m_swsh",
    ("ss", "poke_kid"):          "poke_kid_m_swsh",
    ("ss", "pokemon_breeder"):   "pokemon_breeder_m_swsh",
    ("ss", "pokémon_breeder"):   "pokemon_breeder_m_swsh",
    ("ss", "police_officer"):    "police_officer_swsh",
    ("ss", "schoolboy"):         "schoolboy_swsh",
    ("ss", "schoolgirl"):        "schoolgirl_swsh",
    ("ss", "youngster"):         "youngster_swsh",
    ("ss", "doctor"):            "doctor_m",
    ("ss", "gym_trainer"):       "gym_trainer_water_f",
    ("ss", "gym_challenger"):    "gym_challenger_cher",
    ("ss", "macro_cosmos"):      "macro_cosmos_s_m",
    ("ss", "league_staff"):      "league_staff_m",
    # Gen 8 BDSP
    ("bdsp", "rival"):           "barry",
    ("bdsp", "partner_rival"):   "barry",
    ("bdsp", "postgame_rival"):  "barry",
    ("bdsp", "grunt"):           "team_galactic_grunt_m",
    ("bdsp", "grunt_double"):    "team_galactic_grunt_m",
    ("bdsp", "team_galactic_grunt"): "team_galactic_grunt_m",
    ("bdsp", "champion"):        "cynthia",
    ("bdsp", "elite_four"):      "aaron",
    ("bdsp", "gym_leader"):      "roark",
    ("bdsp", "wake"):            "crasher_wake",
    ("bdsp", "swimmer"):         "swimmer_m",
    ("bdsp", "pokemon_breeder"): "pokemon_breeder_m",
    ("bdsp", "pokémon_breeder"): "pokemon_breeder_m",
    ("bdsp", "pokemon_ranger"):  "pokemon_ranger_m",
    ("bdsp", "pokémon_ranger"):  "pokemon_ranger_m",
    ("bdsp", "pokefan"):         "poke_fan_m",
    ("bdsp", "poke_fan"):        "poke_fan_m",
    ("bdsp", "poke_kid"):        "poke_kid",
    ("bdsp", "school_kid"):      "school_kid_m",
    ("bdsp", "cyclist"):         "cyclist_m",
    ("bdsp", "double_team"):     "double_team",
    ("bdsp", "policeman"):       "police_officer",
    ("bdsp", "skier"):           "skier_m",
    ("bdsp", "psychic"):         "psychic_m",
    ("bdsp", "tuber"):           "tuber_m",
    ("bdsp", "commander"):       "team_galactic_grunt_m",
    ("bdsp", "commander_mars"):  "team_galactic_grunt_m",
    ("bdsp", "commander_jupiter"): "team_galactic_grunt_m",
    ("bdsp", "commander_saturn"): "team_galactic_grunt_m",
    ("bdsp", "commander_mars_&_jupiter"): "team_galactic_grunt_m",
    ("bdsp", "pokemon_trainer"):  "youngster",
    ("bdsp", "dawn"):            "lass",
    ("bdsp", "lucas"):           "youngster",
    ("bdsp", "game_freaks"):     "gentleman",
    ("bdsp", "game_freaks_morimoto"): "gentleman",
    ("bdsp", "grunt_hq"):        "team_galactic_grunt_m",
    ("bdsp", "grunt_iron_islands"): "team_galactic_grunt_m",
    ("bdsp", "grunt_v_lakefront"): "team_galactic_grunt_m",
    ("bdsp", "grunt_iron"):      "team_galactic_grunt_m",
}


def _build_available_sprites() -> set[str]:
    """Return a set of all sprite filenames (e.g. 'rg_brock.webp')."""
    if not SPRITES_DIR.exists():
        return set()
    return {f.name for f in SPRITES_DIR.iterdir() if f.suffix == ".webp"}


def _normalize_name(name: str) -> str:
    """Lowercase, strip trailing numbers/direction suffixes, normalise to underscore."""
    # Strip context after pipe separator (e.g. "Cyrus 1 | TCHQ" -> "Cyrus 1").
    name = name.split("|")[0].strip()
    # Strip trailing number (e.g. "Bug Catcher 1" → "Bug Catcher")
    name = re.sub(r"\s+\d+$", "", name.strip())
    # Strip trailing "Double" suffix (e.g. "Grunt Double" → "Grunt")
    name = re.sub(r"\s+Double$", "", name)
    # Strip trailing (Double) suffix (e.g. "Ace Trainer Cora (Double)")
    name = re.sub(r"\s*\(Double\)$", "", name)
    # Strip trailing directional suffixes (e.g. "Channeler NW" → "Channeler")
    name = re.sub(r"\s+(?:N|S|E|W|NE|NW|SE|SW)$", "", name)
    # Strip "Space Tag" suffix (Emerald-specific)
    name = re.sub(r"\s+Space Tag$", "", name)
    # Strip gender symbols (standard Unicode AND private-use-area variants)
    name = name.replace("\u2640", "").replace("\u2642", "").strip()
    # Replace accented and PUA characters with ASCII equivalents
    name = name.replace("\u00e9", "e")  # é → e (Poké → Poke)
    name = name.replace("\u00e7", "c")  # ç → c (Garçon → Garcon)
    name = name.replace("\ue08e", "").replace("\ue08f", "")  # PUA ♂/♀ variants
    name = name.replace("‘", "'").replace("’", "'")  # smart quotes
    name = name.replace("'s", "s")  # possessive
    name = name.strip()
    # Lowercase, replace spaces/periods/dashes with underscore
    name = name.lower().replace(" ", "_").replace(".", "").replace("-", "_")
    # Collapse double underscores from stripping
    name = re.sub(r"_+", "_", name).strip("_")
    return name


def _resolve_trainer_sprite(
    trainer_name: str,
    sprite_prefix: str,
    available: set[str],
) -> str:
    """
    Return the sprite path (relative to src/) for a trainer, or "" if none found.

    Tries multiple strategies in order:
    1. Full normalised name
    2. Full normalised name + _m (male variant)
    3. Last word only (handles "Leader Bugsy" → bugsy, "Elite Four Will" → will)
    4. All words except last (handles "Ace Trainer Allen" → ace_trainer)
    5. All words except last + _m
    6. Alias map
    """
    # For pair trainers like "Ace Trainer Jenn & Irene", use only the left half.
    if " & " in trainer_name:
        trainer_name = trainer_name.split(" & ")[0]
    elif " and " in trainer_name.lower():
        # Handle "Old Couple John and Jay" → "Old Couple John"
        trainer_name = re.split(r"\s+and\s+", trainer_name, flags=re.IGNORECASE)[0]

    norm = _normalize_name(trainer_name)

    # Check alias map first (highest priority for known edge cases).
    alias = _SPRITE_ALIASES.get((sprite_prefix, norm))
    if alias:
        candidate = f"{sprite_prefix}_{alias}.webp"
        if candidate in available:
            return f"data/sprites/{candidate}"

    # Strategy 1: exact normalised name.
    candidate = f"{sprite_prefix}_{norm}.webp"
    if candidate in available:
        return f"data/sprites/{candidate}"

    # Strategy 2: with _m suffix.
    candidate = f"{sprite_prefix}_{norm}_m.webp"
    if candidate in available:
        return f"data/sprites/{candidate}"

    # For multi-word names, try splitting.
    parts = norm.split("_")
    if len(parts) >= 2:
        # Strategy 3: last word only (for "Leader Bugsy" → "bugsy").
        last = parts[-1]
        # Check alias for just the last word too.
        alias = _SPRITE_ALIASES.get((sprite_prefix, last))
        if alias:
            candidate = f"{sprite_prefix}_{alias}.webp"
            if candidate in available:
                return f"data/sprites/{candidate}"

        candidate = f"{sprite_prefix}_{last}.webp"
        if candidate in available:
            return f"data/sprites/{candidate}"

        # Strategy 4: everything except last word (for "Ace Trainer Allen" → "ace_trainer").
        class_name = "_".join(parts[:-1])
        alias = _SPRITE_ALIASES.get((sprite_prefix, class_name))
        if alias:
            candidate = f"{sprite_prefix}_{alias}.webp"
            if candidate in available:
                return f"data/sprites/{candidate}"

        candidate = f"{sprite_prefix}_{class_name}.webp"
        if candidate in available:
            return f"data/sprites/{candidate}"

        # Strategy 5: class name + _m.
        candidate = f"{sprite_prefix}_{class_name}_m.webp"
        if candidate in available:
            return f"data/sprites/{candidate}"

    return ""


# IV / DV normalisation helpers
# The JSON files use two different formats:
#   Gen 1-2 (DVs):  {"hp": 8, "at": 9, "df": 8, "sl": 8, "sd": 8, "sp": 8}
#   Gen 3+  (IVs):  {"hp": 31, "at": 31, "df": 31, "sa": 31, "sd": 31, "sp": 31}
#
# calc._normalize_ivs mis-detects the Gen 3+ format because "at"/"df"/"sd"/"sp"
# overlap with DV_ALIASES keys.  We handle both formats explicitly here.

_DV_KEY_MAP = {
    "hp": "hp",
    "at": "attack",
    "df": "defense",
    "sl": "special_attack",
    "sd": "special_defense",
    "sp": "speed",
}

_IV_KEY_MAP = {
    "hp": "hp",
    "at": "attack",
    "df": "defense",
    "sa": "special_attack",
    "sd": "special_defense",
    "sp": "speed",
}


def _normalize_trainer_ivs(raw: dict, is_dv: bool) -> dict[str, int]:
    """
    Convert a raw DV/IV dict from the JSON into the normalised
    {stat_key: 0-31 IV value} dict expected by _calculate_stat.

    For DVs the value is clamped 0-15 then doubled (as calc.py does).
    For IVs the value is clamped 0-31.
    """
    key_map = _DV_KEY_MAP if is_dv else _IV_KEY_MAP
    normalised: dict[str, int] = {s: 0 for s in STAT_KEYS}

    for raw_key, value in raw.items():
        stat_key = key_map.get(raw_key)
        if stat_key is None:
            continue
        try:
            v = int(value)
        except (TypeError, ValueError):
            continue
        if is_dv:
            v = max(0, min(15, v)) * 2
        else:
            v = max(0, min(31, v))
        normalised[stat_key] = v

    return normalised


# DB helper queries

def _build_pokemon_map(db: Session) -> dict[str, AllPokemon]:
    """Return a lowercase lookup-name -> AllPokemon model map.

    Indexes every entry in each Pokemon's ``forms`` array so that both
    canonical names (e.g. "wishiwashi-school") and base species names
    (e.g. "wishiwashi") resolve correctly.  When a name appears in
    multiple Pokemon's forms, the one where ``forms[0]`` matches wins
    (the canonical/base form) — matching the disambiguation rule used
    everywhere else in the codebase.
    """
    all_pokemon = db.query(AllPokemon).all()
    pokemon_map: dict[str, AllPokemon] = {}

    for p in all_pokemon:
        # Always index by the row's own name
        pokemon_map.setdefault(p.name.lower(), p)

        for form_name in (p.forms or []):
            key = form_name.lower()
            if key not in pokemon_map:
                pokemon_map[key] = p
            else:
                # Disambiguation: forms[0] match wins
                current_forms = p.forms or []
                if current_forms and current_forms[0].lower() == key:
                    pokemon_map[key] = p
                # else: keep existing (either it's already the forms[0] match, or first-seen)

    return pokemon_map


_POKEMON_NAME_ALIASES: dict[str, str] = {
    "mr. mime": "mr-mime",
    "mr.mime": "mr-mime",
    "mime jr.": "mime-jr",
    "mimejr.": "mime-jr",
    "mime jr": "mime-jr",
    "farfetch'd": "farfetchd",
    "sirfetch'd": "sirfetchd",
    "flabébé": "flabebe",
    "type: null": "type-null",
    "type:null": "type-null",
    "ho-oh": "ho-oh",
    "kommo-o": "kommo-o",
    "hakamo-o": "hakamo-o",
    "jangmo-o": "jangmo-o",
    "tapu koko": "tapu-koko",
    "tapu lele": "tapu-lele",
    "tapu bulu": "tapu-bulu",
    "tapu fini": "tapu-fini",
}


def _normalize_pokemon_lookup_name(name: str) -> str:
    """Normalise trainer JSON pokemon names for DB lookups."""
    normalized = name.strip().lower()
    return _POKEMON_NAME_ALIASES.get(normalized, normalized)


def _get_version_ids(db: Session, game_names: list[str]) -> list[int]:
    """Return version_ids for the given game names."""
    versions = (
        db.query(Version.version_id)
        .filter(func.lower(Version.version_name).in_([g.lower() for g in game_names]))
        .all()
    )
    return [v.version_id for v in versions]


def _get_route_candidates(db: Session, version_ids: list[int]) -> list[tuple[str, int]]:
    """Return (route_name, route_id) pairs for the given version_ids."""
    if not version_ids:
        return []
    routes = (
        db.query(Route.name, Route.id)
        .filter(Route.version_id.in_(version_ids))
        .all()
    )
    return [(r.name, r.id) for r in routes]


def _get_gym_leader_names(db: Session, game_names: list[str]) -> set[str]:
    """Return a set of lowercased gym leader names for the given game names."""
    gyms = (
        db.query(Gym.trainer_name)
        .filter(func.lower(Gym.game_name).in_([g.lower() for g in game_names]))
        .all()
    )
    return {g.trainer_name.lower() for g in gyms if g.trainer_name}



def _compute_pokemon_stats(
    poke_entry: dict,
    pokemon_map: dict[str, AllPokemon],
    is_dv: bool,
    generation: int | None = None,
    use_evs: bool = False,
) -> dict | None:
    """
    Given a single pokemon entry from the JSON, look up base stats and compute
    true stats.  Returns a dict ready for the Trainer.pokemon JSON column, or
    None if the pokemon is not found in the AllPokemon table.

    ``generation`` is the game's mechanics generation: types come from the
    species' past_types and base stats from its past_base_stats, so a Gen 2
    Clefairy is Normal and a Gen 3 Pikachu has its pre-Gen 6 Defense. Gen 1's
    single Special fills both special stats. Without it, the species' current
    data is used (hacks built on modern species data, such as Heart & Soul).

    ``use_evs`` counts the entry's EVs in the stats; without it they are only
    passed through.
    """
    name = poke_entry["name"]
    level = poke_entry["level"]
    lookup_name = _normalize_pokemon_lookup_name(name)
    base = pokemon_map.get(lookup_name)

    extra_fields = {
        "index": poke_entry.get("index"),
        "ability": poke_entry.get("ability"),
        "item": poke_entry.get("item"),
        "nature": poke_entry.get("nature"),
        "ivs": poke_entry.get("ivs"),
        "dvs": poke_entry.get("dvs"),
        "evs": poke_entry.get("evs"),
    }
    moves = [m for m in (poke_entry.get("moves") or []) if isinstance(m, str) and m.strip()]

    if base is None:
        print(f"  [WARN] Pokemon '{name}' not found in AllPokemon table — skipping stat calc")
        return {
            "name": name,
            "poke_id": None,
            "level": level,
            "types": poke_entry.get("types", []),
            "moves": moves,
            "stats": None,
            **extra_fields,
        }

    # Get the raw DV/IV dict from whichever key is present.
    raw_ivs = poke_entry.get("dvs") or poke_entry.get("ivs") or {}
    normalised_ivs = _normalize_trainer_ivs(raw_ivs, is_dv=is_dv)
    evs = {_IV_KEY_MAP.get(k): int(v) for k, v in (poke_entry.get("evs") or {}).items()} if use_evs else {}

    if generation is None:
        types = list(base.types or [])
        base_stats = {
            "hp": base.base_hp,
            "attack": base.base_attack,
            "defense": base.base_defense,
            "special_attack": base.base_special_attack,
            "special_defense": base.base_special_defense,
            "speed": base.base_speed,
        }
    else:
        types = resolve_types(base, None, None, generation)
        base_stats = resolve_base_stats_for_generation(base, generation)
        if "special" in base_stats:
            special = base_stats.pop("special")
            base_stats["special_attack"] = base_stats["special_defense"] = special

    nature = poke_entry.get("nature")
    stats: dict[str, int] = {}
    for stat_key in STAT_KEYS:
        stats[stat_key] = _calculate_stat(
            base_stats[stat_key],
            normalised_ivs[stat_key],
            level,
            nature_modifier=_nature_multiplier(nature, stat_key),
            is_hp=(stat_key == "hp"),
            ev=evs.get(stat_key, 0),
        )

    return {
        "name": name,
        "poke_id": base.poke_id,
        "level": level,
        "types": types,
        "moves": moves,
        "stats": stats,
        **extra_fields,
    }


_GAME_SPLIT_RE = re.compile(r"^(.+?)\s*\((\d+)\)$")

_TRIAL_NAME_RE = re.compile(r".+['\u2019]s Trial$", re.IGNORECASE)
_GAME_BASE_RE = re.compile(r"^(US|UM|SM|Sun|Moon|USUM)\b")

_TRIAL_CAPTAIN_MAP = {
    "ilima's trial": "Ilima",
    "lana's trial": "Lana",
    "kiawe's trial": "Kiawe",
    "mallow's trial": "Mallow",
    "sophocle's trial": "Sophocles",
    "acerola's trial": "Acerola",
    "mina's trial": "Mina",
    "kommo-o's trial": "Kommo-o",
}


def _preprocess_gen7_trials(entries: list[dict]) -> list[dict]:
    """
    Fix Gen 7 trial data before insertion:
    - Skip entries where trainer name IS a trial name (wrong Pokemon)
    - Skip "Trial" entries (pre-boss wild encounters)
    - Group "Totem" entries by trial location + version into proper teams
    - Rename grouped entries to "Totem {captain_name}" for searchability
    """
    result = []
    totem_groups: dict[tuple[str, str], list[dict]] = {}

    for entry in entries:
        trainer = entry.get("trainer", "")
        trainer_lower = trainer.lower()

        if _TRIAL_NAME_RE.match(trainer):
            continue

        if trainer_lower == "trial":
            continue

        if trainer_lower == "totem":
            location = entry.get("location", "")
            if location and _TRIAL_NAME_RE.match(location):
                game = entry.get("game", "")
                vm = _GAME_BASE_RE.match(game)
                version_base = vm.group(1) if vm else game
                key = (location.lower(), version_base)
                totem_groups.setdefault(key, []).append(entry)
                continue

        result.append(entry)

    for (location_lower, version_base), group in totem_groups.items():
        captain = _TRIAL_CAPTAIN_MAP.get(
            location_lower,
            location_lower.replace("\u2019s trial", "").replace("'s trial", ""),
        )

        combined_pokemon = []
        for entry in sorted(group, key=lambda e: "(Ally)" in e.get("game", "")):
            for poke in entry.get("pokemon", []):
                if len(combined_pokemon) < 6:
                    combined_pokemon.append(poke)

        base = dict(group[0])
        base["trainer"] = f"Totem {captain}"
        base["pokemon"] = combined_pokemon
        base["game"] = version_base
        result.append(base)

    return result


def _merge_split_trainers(entries: list[dict]) -> list[dict]:
    """
    Merge consecutive entries that represent the same trainer split across
    multiple rows.  The source data uses a "(N)" suffix on the game field
    (e.g. "HGSS (1)", "HGSS (2)") with one Pokemon per entry.

    Returns a new list with split entries consolidated.
    """
    if not entries:
        return entries

    merged: list[dict] = []
    i = 0

    while i < len(entries):
        entry = entries[i]
        m = _GAME_SPLIT_RE.match(entry.get("game", ""))

        if not m:
            # Not a split entry — pass through as-is.
            merged.append(entry)
            i += 1
            continue

        base_game = m.group(1)
        trainer_name = entry.get("trainer", "")
        location = entry.get("location")

        # Start a merge group from this entry.
        combined = dict(entry)
        combined["game"] = base_game
        combined["pokemon"] = list(entry.get("pokemon", []))

        j = i + 1
        while j < len(entries):
            next_entry = entries[j]
            nm = _GAME_SPLIT_RE.match(next_entry.get("game", ""))
            if (
                nm
                and nm.group(1) == base_game
                and next_entry.get("trainer", "") == trainer_name
                and next_entry.get("location") == location
            ):
                # Same trainer, same location, same base game — merge pokemon.
                for poke in next_entry.get("pokemon", []):
                    if len(combined["pokemon"]) < 6:
                        combined["pokemon"].append(poke)
                j += 1
            else:
                break

        merged.append(combined)
        i = j

    return merged


def populate(db: Session) -> None:
    pokemon_map = _build_pokemon_map(db)
    if not pokemon_map:
        print("[ERROR] AllPokemon table is empty — run pokemon population first.")
        return

    print(f"Loaded {len(pokemon_map)} pokemon from AllPokemon table.")

    # Wipe existing Trainer rows for re-runs, but only for the games this
    # script reloads. ROM hacks have their own populate_*.py scripts, and a
    # blanket delete here silently removed their trainers.
    managed_games = sorted({g for games, _ in FILE_MAP.values() for g in games})
    deleted = db.query(Trainer).filter(
        or_(*[Trainer.game_names.any(g) for g in managed_games])
    ).delete(synchronize_session=False)
    db.commit()
    print(f"Cleared {deleted} existing Trainer rows for {len(managed_games)} mainline games.")

    global_battle_order = 0  # running counter across *all* files
    available_sprites = _build_available_sprites()
    print(f"Found {len(available_sprites)} sprite files on disk.")

    for rel_path, (game_names, generation) in FILE_MAP.items():
        json_path = DATA_DIR / rel_path
        if not json_path.exists():
            print(f"[SKIP] {rel_path} — file not found at {json_path}")
            continue

        print(f"\n--- Processing {rel_path} (games={game_names}, gen={generation}) ---")

        with open(json_path, "r", encoding="utf-8") as f:
            entries = json.load(f)

        # Merge split trainers (e.g. "HGSS (1)", "HGSS (2)" -> single entry).
        before = len(entries)
        entries = _merge_split_trainers(entries)
        after = len(entries)
        if before != after:
            print(f"  Merged split trainers: {before} -> {after} entries ({before - after} consolidated)")

        if generation == 7:
            before_g7 = len(entries)
            entries = _preprocess_gen7_trials(entries)
            after_g7 = len(entries)
            print(f"  Gen 7 trial preprocessing: {before_g7} -> {after_g7} entries")

        # Determine whether this gen uses DVs (Gen 1-2) or IVs (Gen 3+).
        is_dv = generation <= 2

        # Look up sprite prefix for this file (empty for Gen 6+).
        sprite_prefix = SPRITE_PREFIX_MAP.get(rel_path, "")

        # Fetch route candidates and gym leader names for this set of games.
        version_ids = _get_version_ids(db, game_names)
        route_candidates = _get_route_candidates(db, version_ids)
        gym_leader_names = _get_gym_leader_names(db, game_names)

        print(f"  version_ids={version_ids}, routes={len(route_candidates)}, gym_leaders={gym_leader_names}")

        # Phase 1: Build trainer records.
        trainer_records: list[dict] = []
        sprite_hits = 0
        sprite_misses = 0

        for entry in entries:
            global_battle_order += 1

            trainer_name = entry.get("trainer", "Unknown")
            # Strip location prefix from rival names (e.g. "Lilycove Rival 1" → "Rival 1")
            if re.search(r"\brival\b", trainer_name, re.IGNORECASE):
                trainer_name = re.sub(
                    r"^.+?\b(Rival)\b", r"\1", trainer_name
                )
            location = entry.get("location") or ""
            starter = entry.get("starter")  # may be None

            # Resolve sprite from trainer name + game prefix.
            if sprite_prefix:
                sprite = _resolve_trainer_sprite(trainer_name, sprite_prefix, available_sprites)
                if sprite:
                    sprite_hits += 1
                else:
                    sprite_misses += 1
                    print(f"  [MISS] No sprite for: {trainer_name}")
            else:
                sprite = ""

            # Compute pokemon entries with true stats.
            pokemon_out: list[dict] = []
            levels: list[int] = []

            for poke in entry.get("pokemon", []):
                poke_data = _compute_pokemon_stats(poke, pokemon_map, is_dv, generation=generation)
                if poke_data is not None:
                    pokemon_out.append(poke_data)
                    levels.append(poke["level"])

            avg_level = sum(levels) / len(levels) if levels else 0.0

            # Fuzzy-match location to a route.
            route_id = None
            if location and route_candidates:
                route_id = fuzzy_match_route(location, route_candidates)

            # Classify importance.
            importance_reason, is_important = classify_importance(
                trainer_name, location, gym_leader_names,
                game_names=tuple(game_names),
            )

            trainer_records.append({
                "generation": generation,
                "game_names": game_names,
                "trainer_name": trainer_name,
                "trainer_image": sprite,
                "location": location,
                "route_id": route_id,
                "is_important": is_important,
                "importance_reason": importance_reason,
                "starter_filter": starter,
                "version_filter": version_filter_for(
                    game_names, trainer_name, location,
                    [p.get("name", "") for p in pokemon_out],
                ),
                "battle_order": global_battle_order,
                "pokemon": pokemon_out,
                "avg_level": avg_level,
            })

        if sprite_prefix:
            total = sprite_hits + sprite_misses
            pct = (sprite_hits / total * 100) if total else 0
            print(f"  Sprites: {sprite_hits}/{total} matched ({pct:.0f}%)")

        # Phase 2: Detect level outliers among non-important trainers.
        non_important = [
            {"battle_order": r["battle_order"], "avg_level": r["avg_level"]}
            for r in trainer_records
            if not r["is_important"]
        ]
        outlier_orders = detect_level_outliers(non_important)

        for rec in trainer_records:
            if rec["battle_order"] in outlier_orders and not rec["is_important"]:
                rec["is_important"] = True
                rec["importance_reason"] = "level_outlier"

        # Phase 3: Insert Trainer rows.
        inserted = 0
        for rec in trainer_records:
            trainer = Trainer(
                generation=rec["generation"],
                game_names=rec["game_names"],
                trainer_name=rec["trainer_name"],
                trainer_image=rec["trainer_image"],
                location=rec["location"],
                route_id=rec["route_id"],
                is_important=rec["is_important"],
                importance_reason=rec["importance_reason"],
                starter_filter=rec["starter_filter"],
                version_filter=rec["version_filter"],
                battle_order=rec["battle_order"],
                pokemon=rec["pokemon"],
            )
            db.add(trainer)
            inserted += 1

        db.commit()
        print(f"  Inserted {inserted} trainers ({sum(1 for r in trainer_records if r['is_important'])} important).")

    # Re-resolve gym-trainer links since we just rebuilt the Trainer table.
    print("\nRe-resolving gym -> trainer links...")
    try:
        from gym_trainer_resolver import resolve_all_gym_trainers
    except ImportError:
        from .gym_trainer_resolver import resolve_all_gym_trainers
    updated = resolve_all_gym_trainers(db)
    print(f"Resolved trainer_id for {updated} gym(s).")

    print("\nDone.")



if __name__ == "__main__":
    db = SessionLocal()
    try:
        populate(db)
    except Exception as e:
        db.rollback()
        print(f"\n[FATAL] {e}", file=sys.stderr)
        raise
    finally:
        db.close()
