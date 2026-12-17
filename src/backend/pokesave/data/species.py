"""Pokemon species lookup tables.

Gen 1 uses an arbitrary internal index that must be mapped to National Dex numbers.
Gen 3 also uses internal indices (277-411) for Hoenn Pokemon that differ from National Dex.
Gen 2, Gen 4, and Gen 5 use National Dex numbers directly.

References:
  - https://bulbapedia.bulbagarden.net/wiki/List_of_Pok%C3%A9mon_by_index_number_(Generation_I)
  - https://bulbapedia.bulbagarden.net/wiki/List_of_Pok%C3%A9mon_by_index_number_(Generation_III)
  - https://bulbapedia.bulbagarden.net/wiki/List_of_Pok%C3%A9mon_by_National_Pok%C3%A9dex_number
  - https://github.com/pret/pokeemerald/blob/master/include/constants/species.h
"""

# ---------------------------------------------------------------------------
# Gen 1 internal index -> National Dex number mapping
# ---------------------------------------------------------------------------
# Gen 1 uses arbitrary internal indices for species. For example, Rhydon is 0x01
# (the first Pokemon programmed), not National Dex #112.
# Index 0x00 is unused. Indices not listed here are MissingNo. (glitch Pokemon).
# 151 real Pokemon are spread across indices 0x01-0xBE with 39 gaps.
#
# Source: Bulbapedia "List of Pokemon by index number (Generation I)"
# Verified against PKHeX PersonalTable and the game ROM's species table.

GEN1_INTERNAL_TO_NATIONAL: dict[int, int] = {
    0x01: 112,  # Rhydon
    0x02: 115,  # Kangaskhan
    0x03: 32,   # Nidoran M
    0x04: 35,   # Clefairy
    0x05: 21,   # Spearow
    0x06: 100,  # Voltorb
    0x07: 34,   # Nidoking
    0x08: 80,   # Slowbro
    0x09: 2,    # Ivysaur
    0x0A: 103,  # Exeggutor
    0x0B: 108,  # Lickitung
    0x0C: 102,  # Exeggcute
    0x0D: 88,   # Grimer
    0x0E: 94,   # Gengar
    0x0F: 29,   # Nidoran F
    0x10: 31,   # Nidoqueen
    0x11: 104,  # Cubone
    0x12: 111,  # Rhyhorn
    0x13: 131,  # Lapras
    0x14: 59,   # Arcanine
    0x15: 151,  # Mew
    0x16: 130,  # Gyarados
    0x17: 90,   # Shellder
    0x18: 72,   # Tentacool
    0x19: 92,   # Gastly
    0x1A: 123,  # Scyther
    0x1B: 120,  # Staryu
    0x1C: 9,    # Blastoise
    0x1D: 127,  # Pinsir
    0x1E: 114,  # Tangela
    # 0x1F: MissingNo.
    # 0x20: MissingNo.
    0x21: 58,   # Growlithe
    0x22: 95,   # Onix
    0x23: 22,   # Fearow
    0x24: 16,   # Pidgey
    0x25: 79,   # Slowpoke
    0x26: 64,   # Kadabra
    0x27: 75,   # Graveler
    0x28: 113,  # Chansey
    0x29: 67,   # Machoke
    0x2A: 122,  # Mr. Mime
    0x2B: 106,  # Hitmonlee
    0x2C: 107,  # Hitmonchan
    0x2D: 24,   # Arbok
    0x2E: 47,   # Parasect
    0x2F: 54,   # Psyduck
    0x30: 96,   # Drowzee
    0x31: 76,   # Golem
    # 0x32: MissingNo.
    0x33: 126,  # Magmar
    # 0x34: MissingNo.
    0x35: 125,  # Electabuzz
    0x36: 82,   # Magneton
    0x37: 109,  # Koffing
    # 0x38: MissingNo.
    0x39: 56,   # Mankey
    0x3A: 86,   # Seel
    0x3B: 50,   # Diglett
    0x3C: 128,  # Tauros
    # 0x3D: MissingNo.
    # 0x3E: MissingNo.
    # 0x3F: MissingNo.
    0x40: 83,   # Farfetch'd
    0x41: 48,   # Venonat
    0x42: 149,  # Dragonite
    # 0x43: MissingNo.
    # 0x44: MissingNo.
    # 0x45: MissingNo.
    0x46: 84,   # Doduo
    0x47: 60,   # Poliwag
    0x48: 124,  # Jynx
    0x49: 146,  # Moltres
    0x4A: 144,  # Articuno
    0x4B: 145,  # Zapdos
    0x4C: 132,  # Ditto
    0x4D: 52,   # Meowth
    0x4E: 98,   # Krabby
    # 0x4F: MissingNo.
    # 0x50: MissingNo.
    # 0x51: MissingNo.
    0x52: 37,   # Vulpix
    0x53: 38,   # Ninetales
    0x54: 25,   # Pikachu
    0x55: 26,   # Raichu
    # 0x56: MissingNo.
    # 0x57: MissingNo.
    0x58: 147,  # Dratini
    0x59: 148,  # Dragonair
    0x5A: 140,  # Kabuto
    0x5B: 141,  # Kabutops
    0x5C: 116,  # Horsea
    0x5D: 117,  # Seadra
    # 0x5E: MissingNo.
    # 0x5F: MissingNo.
    0x60: 27,   # Sandshrew
    0x61: 28,   # Sandslash
    0x62: 138,  # Omanyte
    0x63: 139,  # Omastar
    0x64: 39,   # Jigglypuff
    0x65: 40,   # Wigglytuff
    0x66: 133,  # Eevee
    0x67: 136,  # Flareon
    0x68: 135,  # Jolteon
    0x69: 134,  # Vaporeon
    0x6A: 66,   # Machop
    0x6B: 41,   # Zubat
    0x6C: 23,   # Ekans
    0x6D: 46,   # Paras
    0x6E: 61,   # Poliwhirl
    0x6F: 62,   # Poliwrath
    0x70: 13,   # Weedle
    0x71: 14,   # Kakuna
    0x72: 15,   # Beedrill
    # 0x73: MissingNo.
    0x74: 85,   # Dodrio
    0x75: 57,   # Primeape
    0x76: 51,   # Dugtrio
    0x77: 49,   # Venomoth
    0x78: 87,   # Dewgong
    # 0x79: MissingNo.
    # 0x7A: MissingNo.
    0x7B: 10,   # Caterpie
    0x7C: 11,   # Metapod
    0x7D: 12,   # Butterfree
    0x7E: 68,   # Machamp
    # 0x7F: MissingNo.
    0x80: 55,   # Golduck
    0x81: 97,   # Hypno
    0x82: 42,   # Golbat
    0x83: 150,  # Mewtwo
    0x84: 143,  # Snorlax
    0x85: 129,  # Magikarp
    # 0x86: MissingNo.
    # 0x87: MissingNo.
    0x88: 89,   # Muk
    # 0x89: MissingNo.
    0x8A: 99,   # Kingler
    0x8B: 91,   # Cloyster
    # 0x8C: MissingNo.
    0x8D: 101,  # Electrode
    0x8E: 36,   # Clefable
    0x8F: 110,  # Weezing
    0x90: 53,   # Persian
    0x91: 105,  # Marowak
    # 0x92: MissingNo.
    0x93: 93,   # Haunter
    0x94: 63,   # Abra
    0x95: 65,   # Alakazam
    0x96: 17,   # Pidgeotto
    0x97: 18,   # Pidgeot
    0x98: 121,  # Starmie
    0x99: 1,    # Bulbasaur
    0x9A: 3,    # Venusaur
    0x9B: 73,   # Tentacruel
    # 0x9C: MissingNo.
    0x9D: 118,  # Goldeen
    0x9E: 119,  # Seaking
    # 0x9F: MissingNo.
    # 0xA0: MissingNo.
    # 0xA1: MissingNo.
    # 0xA2: MissingNo.
    0xA3: 77,   # Ponyta
    0xA4: 78,   # Rapidash
    0xA5: 19,   # Rattata
    0xA6: 20,   # Raticate
    0xA7: 33,   # Nidorino
    0xA8: 30,   # Nidorina
    0xA9: 74,   # Geodude
    0xAA: 137,  # Porygon
    0xAB: 142,  # Aerodactyl
    # 0xAC: MissingNo.
    0xAD: 81,   # Magnemite
    # 0xAE: MissingNo.
    # 0xAF: MissingNo.
    0xB0: 4,    # Charmander
    0xB1: 7,    # Squirtle
    0xB2: 5,    # Charmeleon
    0xB3: 8,    # Wartortle
    0xB4: 6,    # Charizard
    # 0xB5: MissingNo.
    # 0xB6: MissingNo.
    # 0xB7: MissingNo.
    # 0xB8: MissingNo.
    0xB9: 43,   # Oddish
    0xBA: 44,   # Gloom
    0xBB: 45,   # Vileplume
    0xBC: 69,   # Bellsprout
    0xBD: 70,   # Weepinbell
    0xBE: 71,   # Victreebel
}

# ---------------------------------------------------------------------------
# Gen 3 internal index -> National Dex number mapping
# ---------------------------------------------------------------------------
# Gen 3 uses National Dex numbers for Pokemon 1-251 (Gen 1-2), but Hoenn
# Pokemon (National 252-386) are stored using internal indices 277-411.
# Indices 252-276 are unused. The internal order roughly follows the
# Hoenn Regional Pokedex / development order.
#
# Source: pret/pokeemerald include/constants/species.h
# Verified against Bulbapedia "List of Pokemon by index number (Generation III)"

GEN3_INTERNAL_TO_NATIONAL: dict[int, int] = {
    277: 252,  # Treecko
    278: 253,  # Grovyle
    279: 254,  # Sceptile
    280: 255,  # Torchic
    281: 256,  # Combusken
    282: 257,  # Blaziken
    283: 258,  # Mudkip
    284: 259,  # Marshtomp
    285: 260,  # Swampert
    286: 261,  # Poochyena
    287: 262,  # Mightyena
    288: 263,  # Zigzagoon
    289: 264,  # Linoone
    290: 265,  # Wurmple
    291: 266,  # Silcoon
    292: 267,  # Beautifly
    293: 268,  # Cascoon
    294: 269,  # Dustox
    295: 270,  # Lotad
    296: 271,  # Lombre
    297: 272,  # Ludicolo
    298: 273,  # Seedot
    299: 274,  # Nuzleaf
    300: 275,  # Shiftry
    301: 290,  # Nincada
    302: 291,  # Ninjask
    303: 292,  # Shedinja
    304: 276,  # Taillow
    305: 277,  # Swellow
    306: 285,  # Shroomish
    307: 286,  # Breloom
    308: 327,  # Spinda
    309: 278,  # Wingull
    310: 279,  # Pelipper
    311: 283,  # Surskit
    312: 284,  # Masquerain
    313: 320,  # Wailmer
    314: 321,  # Wailord
    315: 300,  # Skitty
    316: 301,  # Delcatty
    317: 352,  # Kecleon
    318: 343,  # Baltoy
    319: 344,  # Claydol
    320: 299,  # Nosepass
    321: 324,  # Torkoal
    322: 302,  # Sableye
    323: 339,  # Barboach
    324: 340,  # Whiscash
    325: 370,  # Luvdisc
    326: 341,  # Corphish
    327: 342,  # Crawdaunt
    328: 349,  # Feebas
    329: 350,  # Milotic
    330: 318,  # Carvanha
    331: 319,  # Sharpedo
    332: 328,  # Trapinch
    333: 329,  # Vibrava
    334: 330,  # Flygon
    335: 296,  # Makuhita
    336: 297,  # Hariyama
    337: 309,  # Electrike
    338: 310,  # Manectric
    339: 322,  # Numel
    340: 323,  # Camerupt
    341: 363,  # Spheal
    342: 364,  # Sealeo
    343: 365,  # Walrein
    344: 331,  # Cacnea
    345: 332,  # Cacturne
    346: 361,  # Snorunt
    347: 362,  # Glalie
    348: 337,  # Lunatone
    349: 338,  # Solrock
    350: 298,  # Azurill
    351: 325,  # Spoink
    352: 326,  # Grumpig
    353: 311,  # Plusle
    354: 312,  # Minun
    355: 303,  # Mawile
    356: 307,  # Meditite
    357: 308,  # Medicham
    358: 333,  # Swablu
    359: 334,  # Altaria
    360: 360,  # Wynaut
    361: 355,  # Duskull
    362: 356,  # Dusclops
    363: 315,  # Roselia
    364: 287,  # Slakoth
    365: 288,  # Vigoroth
    366: 289,  # Slaking
    367: 316,  # Gulpin
    368: 317,  # Swalot
    369: 357,  # Tropius
    370: 293,  # Whismur
    371: 294,  # Loudred
    372: 295,  # Exploud
    373: 366,  # Clamperl
    374: 367,  # Huntail
    375: 368,  # Gorebyss
    376: 359,  # Absol
    377: 353,  # Shuppet
    378: 354,  # Banette
    379: 336,  # Seviper
    380: 335,  # Zangoose
    381: 369,  # Relicanth
    382: 304,  # Aron
    383: 305,  # Lairon
    384: 306,  # Aggron
    385: 351,  # Castform
    386: 313,  # Volbeat
    387: 314,  # Illumise
    388: 345,  # Lileep
    389: 346,  # Cradily
    390: 347,  # Anorith
    391: 348,  # Armaldo
    392: 280,  # Ralts
    393: 281,  # Kirlia
    394: 282,  # Gardevoir
    395: 371,  # Bagon
    396: 372,  # Shelgon
    397: 373,  # Salamence
    398: 374,  # Beldum
    399: 375,  # Metang
    400: 376,  # Metagross
    401: 377,  # Regirock
    402: 378,  # Regice
    403: 379,  # Registeel
    404: 382,  # Kyogre
    405: 383,  # Groudon
    406: 384,  # Rayquaza
    407: 380,  # Latias
    408: 381,  # Latios
    409: 385,  # Jirachi
    410: 386,  # Deoxys
    411: 358,  # Chimecho
}


def gen3_species_to_national(internal_id: int) -> int:
    """Convert a Gen 3 internal species ID to a National Dex number.

    IDs 1-251 are the same in both schemes. IDs 277-411 need remapping.
    IDs 252-276 are unused (returns 0). IDs > 411 are invalid (returns 0).
    """
    if 1 <= internal_id <= 251:
        return internal_id
    return GEN3_INTERNAL_TO_NATIONAL.get(internal_id, 0)


# ---------------------------------------------------------------------------
# National Dex number -> species name (Gens 1-7: 1-807)
# ---------------------------------------------------------------------------

SPECIES_NAMES: dict[int, str] = {
    # --- Gen 1: Kanto (1-151) ---
    1: "Bulbasaur",
    2: "Ivysaur",
    3: "Venusaur",
    4: "Charmander",
    5: "Charmeleon",
    6: "Charizard",
    7: "Squirtle",
    8: "Wartortle",
    9: "Blastoise",
    10: "Caterpie",
    11: "Metapod",
    12: "Butterfree",
    13: "Weedle",
    14: "Kakuna",
    15: "Beedrill",
    16: "Pidgey",
    17: "Pidgeotto",
    18: "Pidgeot",
    19: "Rattata",
    20: "Raticate",
    21: "Spearow",
    22: "Fearow",
    23: "Ekans",
    24: "Arbok",
    25: "Pikachu",
    26: "Raichu",
    27: "Sandshrew",
    28: "Sandslash",
    29: "Nidoran F",
    30: "Nidorina",
    31: "Nidoqueen",
    32: "Nidoran M",
    33: "Nidorino",
    34: "Nidoking",
    35: "Clefairy",
    36: "Clefable",
    37: "Vulpix",
    38: "Ninetales",
    39: "Jigglypuff",
    40: "Wigglytuff",
    41: "Zubat",
    42: "Golbat",
    43: "Oddish",
    44: "Gloom",
    45: "Vileplume",
    46: "Paras",
    47: "Parasect",
    48: "Venonat",
    49: "Venomoth",
    50: "Diglett",
    51: "Dugtrio",
    52: "Meowth",
    53: "Persian",
    54: "Psyduck",
    55: "Golduck",
    56: "Mankey",
    57: "Primeape",
    58: "Growlithe",
    59: "Arcanine",
    60: "Poliwag",
    61: "Poliwhirl",
    62: "Poliwrath",
    63: "Abra",
    64: "Kadabra",
    65: "Alakazam",
    66: "Machop",
    67: "Machoke",
    68: "Machamp",
    69: "Bellsprout",
    70: "Weepinbell",
    71: "Victreebel",
    72: "Tentacool",
    73: "Tentacruel",
    74: "Geodude",
    75: "Graveler",
    76: "Golem",
    77: "Ponyta",
    78: "Rapidash",
    79: "Slowpoke",
    80: "Slowbro",
    81: "Magnemite",
    82: "Magneton",
    83: "Farfetch'd",
    84: "Doduo",
    85: "Dodrio",
    86: "Seel",
    87: "Dewgong",
    88: "Grimer",
    89: "Muk",
    90: "Shellder",
    91: "Cloyster",
    92: "Gastly",
    93: "Haunter",
    94: "Gengar",
    95: "Onix",
    96: "Drowzee",
    97: "Hypno",
    98: "Krabby",
    99: "Kingler",
    100: "Voltorb",
    101: "Electrode",
    102: "Exeggcute",
    103: "Exeggutor",
    104: "Cubone",
    105: "Marowak",
    106: "Hitmonlee",
    107: "Hitmonchan",
    108: "Lickitung",
    109: "Koffing",
    110: "Weezing",
    111: "Rhyhorn",
    112: "Rhydon",
    113: "Chansey",
    114: "Tangela",
    115: "Kangaskhan",
    116: "Horsea",
    117: "Seadra",
    118: "Goldeen",
    119: "Seaking",
    120: "Staryu",
    121: "Starmie",
    122: "Mr. Mime",
    123: "Scyther",
    124: "Jynx",
    125: "Electabuzz",
    126: "Magmar",
    127: "Pinsir",
    128: "Tauros",
    129: "Magikarp",
    130: "Gyarados",
    131: "Lapras",
    132: "Ditto",
    133: "Eevee",
    134: "Vaporeon",
    135: "Jolteon",
    136: "Flareon",
    137: "Porygon",
    138: "Omanyte",
    139: "Omastar",
    140: "Kabuto",
    141: "Kabutops",
    142: "Aerodactyl",
    143: "Snorlax",
    144: "Articuno",
    145: "Zapdos",
    146: "Moltres",
    147: "Dratini",
    148: "Dragonair",
    149: "Dragonite",
    150: "Mewtwo",
    151: "Mew",
    # --- Gen 2: Johto (152-251) ---
    152: "Chikorita",
    153: "Bayleef",
    154: "Meganium",
    155: "Cyndaquil",
    156: "Quilava",
    157: "Typhlosion",
    158: "Totodile",
    159: "Croconaw",
    160: "Feraligatr",
    161: "Sentret",
    162: "Furret",
    163: "Hoothoot",
    164: "Noctowl",
    165: "Ledyba",
    166: "Ledian",
    167: "Spinarak",
    168: "Ariados",
    169: "Crobat",
    170: "Chinchou",
    171: "Lanturn",
    172: "Pichu",
    173: "Cleffa",
    174: "Igglybuff",
    175: "Togepi",
    176: "Togetic",
    177: "Natu",
    178: "Xatu",
    179: "Mareep",
    180: "Flaaffy",
    181: "Ampharos",
    182: "Bellossom",
    183: "Marill",
    184: "Azumarill",
    185: "Sudowoodo",
    186: "Politoed",
    187: "Hoppip",
    188: "Skiploom",
    189: "Jumpluff",
    190: "Aipom",
    191: "Sunkern",
    192: "Sunflora",
    193: "Yanma",
    194: "Wooper",
    195: "Quagsire",
    196: "Espeon",
    197: "Umbreon",
    198: "Murkrow",
    199: "Slowking",
    200: "Misdreavus",
    201: "Unown",
    202: "Wobbuffet",
    203: "Girafarig",
    204: "Pineco",
    205: "Forretress",
    206: "Dunsparce",
    207: "Gligar",
    208: "Steelix",
    209: "Snubbull",
    210: "Granbull",
    211: "Qwilfish",
    212: "Scizor",
    213: "Shuckle",
    214: "Heracross",
    215: "Sneasel",
    216: "Teddiursa",
    217: "Ursaring",
    218: "Slugma",
    219: "Magcargo",
    220: "Swinub",
    221: "Piloswine",
    222: "Corsola",
    223: "Remoraid",
    224: "Octillery",
    225: "Delibird",
    226: "Mantine",
    227: "Skarmory",
    228: "Houndour",
    229: "Houndoom",
    230: "Kingdra",
    231: "Phanpy",
    232: "Donphan",
    233: "Porygon2",
    234: "Stantler",
    235: "Smeargle",
    236: "Tyrogue",
    237: "Hitmontop",
    238: "Smoochum",
    239: "Elekid",
    240: "Magby",
    241: "Miltank",
    242: "Blissey",
    243: "Raikou",
    244: "Entei",
    245: "Suicune",
    246: "Larvitar",
    247: "Pupitar",
    248: "Tyranitar",
    249: "Lugia",
    250: "Ho-Oh",
    251: "Celebi",
    # --- Gen 3: Hoenn (252-386) ---
    252: "Treecko",
    253: "Grovyle",
    254: "Sceptile",
    255: "Torchic",
    256: "Combusken",
    257: "Blaziken",
    258: "Mudkip",
    259: "Marshtomp",
    260: "Swampert",
    261: "Poochyena",
    262: "Mightyena",
    263: "Zigzagoon",
    264: "Linoone",
    265: "Wurmple",
    266: "Silcoon",
    267: "Beautifly",
    268: "Cascoon",
    269: "Dustox",
    270: "Lotad",
    271: "Lombre",
    272: "Ludicolo",
    273: "Seedot",
    274: "Nuzleaf",
    275: "Shiftry",
    276: "Taillow",
    277: "Swellow",
    278: "Wingull",
    279: "Pelipper",
    280: "Ralts",
    281: "Kirlia",
    282: "Gardevoir",
    283: "Surskit",
    284: "Masquerain",
    285: "Shroomish",
    286: "Breloom",
    287: "Slakoth",
    288: "Vigoroth",
    289: "Slaking",
    290: "Nincada",
    291: "Ninjask",
    292: "Shedinja",
    293: "Whismur",
    294: "Loudred",
    295: "Exploud",
    296: "Makuhita",
    297: "Hariyama",
    298: "Azurill",
    299: "Nosepass",
    300: "Skitty",
    301: "Delcatty",
    302: "Sableye",
    303: "Mawile",
    304: "Aron",
    305: "Lairon",
    306: "Aggron",
    307: "Meditite",
    308: "Medicham",
    309: "Electrike",
    310: "Manectric",
    311: "Plusle",
    312: "Minun",
    313: "Volbeat",
    314: "Illumise",
    315: "Roselia",
    316: "Gulpin",
    317: "Swalot",
    318: "Carvanha",
    319: "Sharpedo",
    320: "Wailmer",
    321: "Wailord",
    322: "Numel",
    323: "Camerupt",
    324: "Torkoal",
    325: "Spoink",
    326: "Grumpig",
    327: "Spinda",
    328: "Trapinch",
    329: "Vibrava",
    330: "Flygon",
    331: "Cacnea",
    332: "Cacturne",
    333: "Swablu",
    334: "Altaria",
    335: "Zangoose",
    336: "Seviper",
    337: "Lunatone",
    338: "Solrock",
    339: "Barboach",
    340: "Whiscash",
    341: "Corphish",
    342: "Crawdaunt",
    343: "Baltoy",
    344: "Claydol",
    345: "Lileep",
    346: "Cradily",
    347: "Anorith",
    348: "Armaldo",
    349: "Feebas",
    350: "Milotic",
    351: "Castform",
    352: "Kecleon",
    353: "Shuppet",
    354: "Banette",
    355: "Duskull",
    356: "Dusclops",
    357: "Tropius",
    358: "Chimecho",
    359: "Absol",
    360: "Wynaut",
    361: "Snorunt",
    362: "Glalie",
    363: "Spheal",
    364: "Sealeo",
    365: "Walrein",
    366: "Clamperl",
    367: "Huntail",
    368: "Gorebyss",
    369: "Relicanth",
    370: "Luvdisc",
    371: "Bagon",
    372: "Shelgon",
    373: "Salamence",
    374: "Beldum",
    375: "Metang",
    376: "Metagross",
    377: "Regirock",
    378: "Regice",
    379: "Registeel",
    380: "Latias",
    381: "Latios",
    382: "Kyogre",
    383: "Groudon",
    384: "Rayquaza",
    385: "Jirachi",
    386: "Deoxys",
    # --- Gen 4: Sinnoh (387-493) ---
    387: "Turtwig",
    388: "Grotle",
    389: "Torterra",
    390: "Chimchar",
    391: "Monferno",
    392: "Infernape",
    393: "Piplup",
    394: "Prinplup",
    395: "Empoleon",
    396: "Starly",
    397: "Staravia",
    398: "Staraptor",
    399: "Bidoof",
    400: "Bibarel",
    401: "Kricketot",
    402: "Kricketune",
    403: "Shinx",
    404: "Luxio",
    405: "Luxray",
    406: "Budew",
    407: "Roserade",
    408: "Cranidos",
    409: "Rampardos",
    410: "Shieldon",
    411: "Bastiodon",
    412: "Burmy",
    413: "Wormadam",
    414: "Mothim",
    415: "Combee",
    416: "Vespiquen",
    417: "Pachirisu",
    418: "Buizel",
    419: "Floatzel",
    420: "Cherubi",
    421: "Cherrim",
    422: "Shellos",
    423: "Gastrodon",
    424: "Ambipom",
    425: "Drifloon",
    426: "Drifblim",
    427: "Buneary",
    428: "Lopunny",
    429: "Mismagius",
    430: "Honchkrow",
    431: "Glameow",
    432: "Purugly",
    433: "Chingling",
    434: "Stunky",
    435: "Skuntank",
    436: "Bronzor",
    437: "Bronzong",
    438: "Bonsly",
    439: "Mime Jr.",
    440: "Happiny",
    441: "Chatot",
    442: "Spiritomb",
    443: "Gible",
    444: "Gabite",
    445: "Garchomp",
    446: "Munchlax",
    447: "Riolu",
    448: "Lucario",
    449: "Hippopotas",
    450: "Hippowdon",
    451: "Skorupi",
    452: "Drapion",
    453: "Croagunk",
    454: "Toxicroak",
    455: "Carnivine",
    456: "Finneon",
    457: "Lumineon",
    458: "Mantyke",
    459: "Snover",
    460: "Abomasnow",
    461: "Weavile",
    462: "Magnezone",
    463: "Lickilicky",
    464: "Rhyperior",
    465: "Tangrowth",
    466: "Electivire",
    467: "Magmortar",
    468: "Togekiss",
    469: "Yanmega",
    470: "Leafeon",
    471: "Glaceon",
    472: "Gliscor",
    473: "Mamoswine",
    474: "Porygon-Z",
    475: "Gallade",
    476: "Probopass",
    477: "Dusknoir",
    478: "Froslass",
    479: "Rotom",
    480: "Uxie",
    481: "Mesprit",
    482: "Azelf",
    483: "Dialga",
    484: "Palkia",
    485: "Heatran",
    486: "Regigigas",
    487: "Giratina",
    488: "Cresselia",
    489: "Phione",
    490: "Manaphy",
    491: "Darkrai",
    492: "Shaymin",
    493: "Arceus",
    # --- Gen 5: Unova (494-649) ---
    494: "Victini",
    495: "Snivy",
    496: "Servine",
    497: "Serperior",
    498: "Tepig",
    499: "Pignite",
    500: "Emboar",
    501: "Oshawott",
    502: "Dewott",
    503: "Samurott",
    504: "Patrat",
    505: "Watchog",
    506: "Lillipup",
    507: "Herdier",
    508: "Stoutland",
    509: "Purrloin",
    510: "Liepard",
    511: "Pansage",
    512: "Simisage",
    513: "Pansear",
    514: "Simisear",
    515: "Panpour",
    516: "Simipour",
    517: "Munna",
    518: "Musharna",
    519: "Pidove",
    520: "Tranquill",
    521: "Unfezant",
    522: "Blitzle",
    523: "Zebstrika",
    524: "Roggenrola",
    525: "Boldore",
    526: "Gigalith",
    527: "Woobat",
    528: "Swoobat",
    529: "Drilbur",
    530: "Excadrill",
    531: "Audino",
    532: "Timburr",
    533: "Gurdurr",
    534: "Conkeldurr",
    535: "Tympole",
    536: "Palpitoad",
    537: "Seismitoad",
    538: "Throh",
    539: "Sawk",
    540: "Sewaddle",
    541: "Swadloon",
    542: "Leavanny",
    543: "Venipede",
    544: "Whirlipede",
    545: "Scolipede",
    546: "Cottonee",
    547: "Whimsicott",
    548: "Petilil",
    549: "Lilligant",
    550: "Basculin",
    551: "Sandile",
    552: "Krokorok",
    553: "Krookodile",
    554: "Darumaka",
    555: "Darmanitan",
    556: "Maractus",
    557: "Dwebble",
    558: "Crustle",
    559: "Scraggy",
    560: "Scrafty",
    561: "Sigilyph",
    562: "Yamask",
    563: "Cofagrigus",
    564: "Tirtouga",
    565: "Carracosta",
    566: "Archen",
    567: "Archeops",
    568: "Trubbish",
    569: "Garbodor",
    570: "Zorua",
    571: "Zoroark",
    572: "Minccino",
    573: "Cinccino",
    574: "Gothita",
    575: "Gothorita",
    576: "Gothitelle",
    577: "Solosis",
    578: "Duosion",
    579: "Reuniclus",
    580: "Ducklett",
    581: "Swanna",
    582: "Vanillite",
    583: "Vanillish",
    584: "Vanilluxe",
    585: "Deerling",
    586: "Sawsbuck",
    587: "Emolga",
    588: "Karrablast",
    589: "Escavalier",
    590: "Foongus",
    591: "Amoonguss",
    592: "Frillish",
    593: "Jellicent",
    594: "Alomomola",
    595: "Joltik",
    596: "Galvantula",
    597: "Ferroseed",
    598: "Ferrothorn",
    599: "Klink",
    600: "Klang",
    601: "Klinklang",
    602: "Tynamo",
    603: "Eelektrik",
    604: "Eelektross",
    605: "Elgyem",
    606: "Beheeyem",
    607: "Litwick",
    608: "Lampent",
    609: "Chandelure",
    610: "Axew",
    611: "Fraxure",
    612: "Haxorus",
    613: "Cubchoo",
    614: "Beartic",
    615: "Cryogonal",
    616: "Shelmet",
    617: "Accelgor",
    618: "Stunfisk",
    619: "Mienfoo",
    620: "Mienshao",
    621: "Druddigon",
    622: "Golett",
    623: "Golurk",
    624: "Pawniard",
    625: "Bisharp",
    626: "Bouffalant",
    627: "Rufflet",
    628: "Braviary",
    629: "Vullaby",
    630: "Mandibuzz",
    631: "Heatmor",
    632: "Durant",
    633: "Deino",
    634: "Zweilous",
    635: "Hydreigon",
    636: "Larvesta",
    637: "Volcarona",
    638: "Cobalion",
    639: "Terrakion",
    640: "Virizion",
    641: "Tornadus",
    642: "Thundurus",
    643: "Reshiram",
    644: "Zekrom",
    645: "Landorus",
    646: "Kyurem",
    647: "Keldeo",
    648: "Meloetta",
    649: "Genesect",
    # --- Gen 6: Kalos (650-721) ---
    650: "Chespin",
    651: "Quilladin",
    652: "Chesnaught",
    653: "Fennekin",
    654: "Braixen",
    655: "Delphox",
    656: "Froakie",
    657: "Frogadier",
    658: "Greninja",
    659: "Bunnelby",
    660: "Diggersby",
    661: "Fletchling",
    662: "Fletchinder",
    663: "Talonflame",
    664: "Scatterbug",
    665: "Spewpa",
    666: "Vivillon",
    667: "Litleo",
    668: "Pyroar",
    669: "Flabebe",
    670: "Floette",
    671: "Florges",
    672: "Skiddo",
    673: "Gogoat",
    674: "Pancham",
    675: "Pangoro",
    676: "Furfrou",
    677: "Espurr",
    678: "Meowstic",
    679: "Honedge",
    680: "Doublade",
    681: "Aegislash",
    682: "Spritzee",
    683: "Aromatisse",
    684: "Swirlix",
    685: "Slurpuff",
    686: "Inkay",
    687: "Malamar",
    688: "Binacle",
    689: "Barbaracle",
    690: "Skrelp",
    691: "Dragalge",
    692: "Clauncher",
    693: "Clawitzer",
    694: "Helioptile",
    695: "Heliolisk",
    696: "Tyrunt",
    697: "Tyrantrum",
    698: "Amaura",
    699: "Aurorus",
    700: "Sylveon",
    701: "Hawlucha",
    702: "Dedenne",
    703: "Carbink",
    704: "Goomy",
    705: "Sliggoo",
    706: "Goodra",
    707: "Klefki",
    708: "Phantump",
    709: "Trevenant",
    710: "Pumpkaboo",
    711: "Gourgeist",
    712: "Bergmite",
    713: "Avalugg",
    714: "Noibat",
    715: "Noivern",
    716: "Xerneas",
    717: "Yveltal",
    718: "Zygarde",
    719: "Diancie",
    720: "Hoopa",
    721: "Volcanion",
    # --- Gen 7: Alola (722-807) ---
    722: "Rowlet",
    723: "Dartrix",
    724: "Decidueye",
    725: "Litten",
    726: "Torracat",
    727: "Incineroar",
    728: "Popplio",
    729: "Brionne",
    730: "Primarina",
    731: "Pikipek",
    732: "Trumbeak",
    733: "Toucannon",
    734: "Yungoos",
    735: "Gumshoos",
    736: "Grubbin",
    737: "Charjabug",
    738: "Vikavolt",
    739: "Crabrawler",
    740: "Crabominable",
    741: "Oricorio",
    742: "Cutiefly",
    743: "Ribombee",
    744: "Rockruff",
    745: "Lycanroc",
    746: "Wishiwashi",
    747: "Mareanie",
    748: "Toxapex",
    749: "Mudbray",
    750: "Mudsdale",
    751: "Dewpider",
    752: "Araquanid",
    753: "Fomantis",
    754: "Lurantis",
    755: "Morelull",
    756: "Shiinotic",
    757: "Salandit",
    758: "Salazzle",
    759: "Stufful",
    760: "Bewear",
    761: "Bounsweet",
    762: "Steenee",
    763: "Tsareena",
    764: "Comfey",
    765: "Oranguru",
    766: "Passimian",
    767: "Wimpod",
    768: "Golisopod",
    769: "Sandygast",
    770: "Palossand",
    771: "Pyukumuku",
    772: "Type: Null",
    773: "Silvally",
    774: "Minior",
    775: "Komala",
    776: "Turtonator",
    777: "Togedemaru",
    778: "Mimikyu",
    779: "Bruxish",
    780: "Drampa",
    781: "Dhelmise",
    782: "Jangmo-o",
    783: "Hakamo-o",
    784: "Kommo-o",
    785: "Tapu Koko",
    786: "Tapu Lele",
    787: "Tapu Bulu",
    788: "Tapu Fini",
    789: "Cosmog",
    790: "Cosmoem",
    791: "Solgaleo",
    792: "Lunala",
    793: "Nihilego",
    794: "Buzzwole",
    795: "Pheromosa",
    796: "Xurkitree",
    797: "Celesteela",
    798: "Kartana",
    799: "Guzzlord",
    800: "Necrozma",
    801: "Magearna",
    802: "Marshadow",
    803: "Poipole",
    804: "Naganadel",
    805: "Stakataka",
    806: "Blacephalon",
    807: "Zeraora",
}
