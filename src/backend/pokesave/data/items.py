"""Pokemon item name lookup tables.

Each generation has its own item index system. Items are identified by their
index number in save data, and different generations use different indices
for the same items.

References:
  - https://bulbapedia.bulbagarden.net/wiki/List_of_items_by_index_number_in_Generation_I
  - https://bulbapedia.bulbagarden.net/wiki/List_of_items_by_index_number_in_Generation_II
  - https://bulbapedia.bulbagarden.net/wiki/List_of_items_by_index_number_in_Generation_III
  - https://bulbapedia.bulbagarden.net/wiki/List_of_items_by_index_number_in_Generation_IV
  - https://bulbapedia.bulbagarden.net/wiki/List_of_items_by_index_number_in_Generation_V
  - Gen 5-7: items_modern.py, generated from PKHeX and PokeAPI
"""

# ---------------------------------------------------------------------------
# Gen 1 item indices
# ---------------------------------------------------------------------------

GEN1_ITEMS: dict[int, str] = {
    0x00: "(None)",
    0x01: "Master Ball",
    0x02: "Ultra Ball",
    0x03: "Great Ball",
    0x04: "Poke Ball",
    0x05: "Town Map",
    0x06: "Bicycle",
    0x07: "?????",       # Surfboard (unused)
    0x08: "Safari Ball",
    0x09: "Pokedex",
    0x0A: "Moon Stone",
    0x0B: "Antidote",
    0x0C: "Burn Heal",
    0x0D: "Ice Heal",
    0x0E: "Awakening",
    0x0F: "Parlyz Heal",
    0x10: "Full Restore",
    0x11: "Max Potion",
    0x12: "Hyper Potion",
    0x13: "Super Potion",
    0x14: "Potion",
    0x15: "Boulder Badge",
    0x16: "Cascade Badge",
    0x17: "Thunder Badge",
    0x18: "Rainbow Badge",
    0x19: "Soul Badge",
    0x1A: "Marsh Badge",
    0x1B: "Volcano Badge",
    0x1C: "Earth Badge",
    0x1D: "Escape Rope",
    0x1E: "Repel",
    0x1F: "Old Amber",
    0x20: "Fire Stone",
    0x21: "Thunder Stone",
    0x22: "Water Stone",
    0x23: "HP Up",
    0x24: "Protein",
    0x25: "Iron",
    0x26: "Carbos",
    0x27: "Calcium",
    0x28: "Rare Candy",
    0x29: "Dome Fossil",
    0x2A: "Helix Fossil",
    0x2B: "Secret Key",
    0x2C: "?????",
    0x2D: "Bike Voucher",
    0x2E: "X Accuracy",
    0x2F: "Leaf Stone",
    0x30: "Card Key",
    0x31: "Nugget",
    0x32: "PP Up",
    0x33: "Poke Doll",
    0x34: "Full Heal",
    0x35: "Revive",
    0x36: "Max Revive",
    0x37: "Guard Spec.",
    0x38: "Super Repel",
    0x39: "Max Repel",
    0x3A: "Dire Hit",
    0x3B: "Coin",
    0x3C: "Fresh Water",
    0x3D: "Soda Pop",
    0x3E: "Lemonade",
    0x3F: "S.S. Ticket",
    0x40: "Gold Teeth",
    0x41: "X Attack",
    0x42: "X Defend",
    0x43: "X Speed",
    0x44: "X Special",
    0x45: "Coin Case",
    0x46: "Oak's Parcel",
    0x47: "Itemfinder",
    0x48: "Silph Scope",
    0x49: "Poke Flute",
    0x4A: "Lift Key",
    0x4B: "Exp. All",
    0x4C: "Old Rod",
    0x4D: "Good Rod",
    0x4E: "Super Rod",
    0x4F: "PP Up",
    0x50: "Ether",
    0x51: "Max Ether",
    0x52: "Elixir",
    0x53: "Max Elixir",
    # TMs and HMs
    0xC4: "HM01",  # Cut
    0xC5: "HM02",  # Fly
    0xC6: "HM03",  # Surf
    0xC7: "HM04",  # Strength
    0xC8: "HM05",  # Flash
    0xC9: "TM01",  # Mega Punch
    0xCA: "TM02",  # Razor Wind
    0xCB: "TM03",  # Swords Dance
    0xCC: "TM04",  # Whirlwind
    0xCD: "TM05",  # Mega Kick
    0xCE: "TM06",  # Toxic
    0xCF: "TM07",  # Horn Drill
    0xD0: "TM08",  # Body Slam
    0xD1: "TM09",  # Take Down
    0xD2: "TM10",  # Double-Edge
    0xD3: "TM11",  # Bubble Beam
    0xD4: "TM12",  # Water Gun
    0xD5: "TM13",  # Ice Beam
    0xD6: "TM14",  # Blizzard
    0xD7: "TM15",  # Hyper Beam
    0xD8: "TM16",  # Pay Day
    0xD9: "TM17",  # Submission
    0xDA: "TM18",  # Counter
    0xDB: "TM19",  # Seismic Toss
    0xDC: "TM20",  # Rage
    0xDD: "TM21",  # Mega Drain
    0xDE: "TM22",  # Solar Beam
    0xDF: "TM23",  # Dragon Rage
    0xE0: "TM24",  # Thunderbolt
    0xE1: "TM25",  # Thunder
    0xE2: "TM26",  # Earthquake
    0xE3: "TM27",  # Fissure
    0xE4: "TM28",  # Dig
    0xE5: "TM29",  # Psychic
    0xE6: "TM30",  # Teleport
    0xE7: "TM31",  # Mimic
    0xE8: "TM32",  # Double Team
    0xE9: "TM33",  # Reflect
    0xEA: "TM34",  # Bide
    0xEB: "TM35",  # Metronome
    0xEC: "TM36",  # Self-Destruct
    0xED: "TM37",  # Egg Bomb
    0xEE: "TM38",  # Fire Blast
    0xEF: "TM39",  # Swift
    0xF0: "TM40",  # Skull Bash
    0xF1: "TM41",  # Soft-Boiled
    0xF2: "TM42",  # Dream Eater
    0xF3: "TM43",  # Sky Attack
    0xF4: "TM44",  # Rest
    0xF5: "TM45",  # Thunder Wave
    0xF6: "TM46",  # Psywave
    0xF7: "TM47",  # Explosion
    0xF8: "TM48",  # Rock Slide
    0xF9: "TM49",  # Tri Attack
    0xFA: "TM50",  # Substitute
}

# ---------------------------------------------------------------------------
# Gen 2 item indices
# ---------------------------------------------------------------------------

GEN2_ITEMS: dict[int, str] = {
    0x00: "(None)",
    0x01: "Master Ball",
    0x02: "Ultra Ball",
    0x03: "Bright Powder",
    0x04: "Great Ball",
    0x05: "Poke Ball",
    0x06: "Teru-sama",
    0x07: "Bicycle",
    0x08: "Moon Stone",
    0x09: "Antidote",
    0x0A: "Burn Heal",
    0x0B: "Ice Heal",
    0x0C: "Awakening",
    0x0D: "Parlyz Heal",
    0x0E: "Full Restore",
    0x0F: "Max Potion",
    0x10: "Hyper Potion",
    0x11: "Super Potion",
    0x12: "Potion",
    0x13: "Escape Rope",
    0x14: "Repel",
    0x15: "Max Elixir",
    0x16: "Fire Stone",
    0x17: "Thunder Stone",
    0x18: "Water Stone",
    0x19: "Teru-sama",
    0x1A: "HP Up",
    0x1B: "Protein",
    0x1C: "Iron",
    0x1D: "Carbos",
    0x1E: "Lucky Punch",
    0x1F: "Calcium",
    0x20: "Rare Candy",
    0x21: "X Accuracy",
    0x22: "Leaf Stone",
    0x23: "Metal Powder",
    0x24: "Nugget",
    0x25: "Poke Doll",
    0x26: "Full Heal",
    0x27: "Revive",
    0x28: "Max Revive",
    0x29: "Guard Spec.",
    0x2A: "Super Repel",
    0x2B: "Max Repel",
    0x2C: "Dire Hit",
    0x2D: "Teru-sama",
    0x2E: "Fresh Water",
    0x2F: "Soda Pop",
    0x30: "Lemonade",
    0x31: "X Attack",
    0x32: "Teru-sama",
    0x33: "X Defend",
    0x34: "X Speed",
    0x35: "X Special",
    0x36: "Coin Case",
    0x37: "Itemfinder",
    0x38: "Teru-sama",
    0x39: "Exp. Share",
    0x3A: "Old Rod",
    0x3B: "Good Rod",
    0x3C: "Silver Leaf",
    0x3D: "Super Rod",
    0x3E: "PP Up",
    0x3F: "Ether",
    0x40: "Max Ether",
    0x41: "Elixir",
    0x42: "Red Scale",
    0x43: "Secret Potion",
    0x44: "S.S. Ticket",
    0x45: "Mystery Egg",
    0x46: "Clear Bell",
    0x47: "Silver Wing",
    0x48: "Moomoo Milk",
    0x49: "Quick Claw",
    0x4A: "PSN Cure Berry",
    0x4B: "Gold Leaf",
    0x4C: "Soft Sand",
    0x4D: "Sharp Beak",
    0x4E: "PRZ Cure Berry",
    0x4F: "Burnt Berry",
    0x50: "Ice Berry",
    0x51: "Poison Barb",
    0x52: "King's Rock",
    0x53: "Bitter Berry",
    0x54: "Mint Berry",
    0x55: "Red Apricorn",
    0x56: "Tiny Mushroom",
    0x57: "Big Mushroom",
    0x58: "Silver Powder",
    0x59: "Blu Apricorn",
    0x5A: "Teru-sama",
    0x5B: "Amulet Coin",
    0x5C: "Ylw Apricorn",
    0x5D: "Grn Apricorn",
    0x5E: "Cleanse Tag",
    0x5F: "Mystic Water",
    0x60: "Twisted Spoon",
    0x61: "Wht Apricorn",
    0x62: "Blackbelt",
    0x63: "Blk Apricorn",
    0x64: "Teru-sama",
    0x65: "Pnk Apricorn",
    0x66: "Blackglasses",
    0x67: "Slowpoke Tail",
    0x68: "Pink Bow",
    0x69: "Stick",
    0x6A: "Smoke Ball",
    0x6B: "Never-Melt Ice",
    0x6C: "Magnet",
    0x6D: "Miracle Berry",
    0x6E: "Pearl",
    0x6F: "Big Pearl",
    0x70: "Everstone",
    0x71: "Spell Tag",
    0x72: "Rage Candy Bar",
    0x73: "GS Ball",
    0x74: "Blue Card",
    0x75: "Miracle Seed",
    0x76: "Thick Club",
    0x77: "Focus Band",
    0x78: "Teru-sama",
    0x79: "Energy Powder",
    0x7A: "Energy Root",
    0x7B: "Heal Powder",
    0x7C: "Revival Herb",
    0x7D: "Hard Stone",
    0x7E: "Lucky Egg",
    0x7F: "Card Key",
    0x80: "Machine Part",
    0x81: "Egg Ticket",
    0x82: "Lost Item",
    0x83: "Stardust",
    0x84: "Star Piece",
    0x85: "Basement Key",
    0x86: "Pass",
    0x87: "Teru-sama",
    0x88: "Teru-sama",
    0x89: "Teru-sama",
    0x8A: "Charcoal",
    0x8B: "Berry Juice",
    0x8C: "Scope Lens",
    0x8D: "Teru-sama",
    0x8E: "Teru-sama",
    0x8F: "Metal Coat",
    0x90: "Dragon Fang",
    0x91: "Teru-sama",
    0x92: "Leftovers",
    0x93: "Teru-sama",
    0x94: "Teru-sama",
    0x95: "Teru-sama",
    0x96: "Mystery Berry",
    0x97: "Dragon Scale",
    0x98: "Berserk Gene",
    0x99: "Teru-sama",
    0x9A: "Teru-sama",
    0x9B: "Teru-sama",
    0x9C: "Sacred Ash",
    0x9D: "Heavy Ball",
    0x9E: "Flower Mail",
    0x9F: "Level Ball",
    0xA0: "Lure Ball",
    0xA1: "Fast Ball",
    0xA2: "Teru-sama",
    0xA3: "Light Ball",
    0xA4: "Friend Ball",
    0xA5: "Moon Ball",
    0xA6: "Love Ball",
    0xA7: "Normal Box",
    0xA8: "Gorgeous Box",
    0xA9: "Sun Stone",
    0xAA: "Polkadot Bow",
    0xAB: "Teru-sama",
    0xAC: "Up-Grade",
    0xAD: "Berry",
    0xAE: "Gold Berry",
    0xAF: "Squirt Bottle",
    0xB0: "Teru-sama",
    0xB1: "Park Ball",
    0xB2: "Rainbow Wing",
    0xB3: "Teru-sama",
    0xB4: "Brick Piece",
    0xB5: "Surf Mail",
    0xB6: "Liteblue Mail",
    0xB7: "Portraitmail",
    0xB8: "Lovely Mail",
    0xB9: "Eon Mail",
    0xBA: "Morph Mail",
    0xBB: "Bluesky Mail",
    0xBC: "Music Mail",
    0xBD: "Mirage Mail",
    0xBE: "Teru-sama",
    # TMs and HMs
    0xBF: "TM01",  # Dynamic Punch
    0xC0: "TM02",  # Headbutt
    0xC1: "TM03",  # Curse
    0xC2: "TM04",  # Rollout
    # pret pokecrystal constants/item_constants.asm and PKHeX text_ItemsG2_en:
    # 0xC3 and 0xDC are unused slots inside the TM range.
    0xC3: "TM04 (Unused)",
    0xC4: "TM05",  # Roar
    0xC5: "TM06",  # Toxic
    0xC6: "TM07",  # Zap Cannon
    0xC7: "TM08",  # Rock Smash
    0xC8: "TM09",  # Psych Up
    0xC9: "TM10",  # Hidden Power
    0xCA: "TM11",  # Sunny Day
    0xCB: "TM12",  # Sweet Scent
    0xCC: "TM13",  # Snore
    0xCD: "TM14",  # Blizzard
    0xCE: "TM15",  # Hyper Beam
    0xCF: "TM16",  # Icy Wind
    0xD0: "TM17",  # Protect
    0xD1: "TM18",  # Rain Dance
    0xD2: "TM19",  # Giga Drain
    0xD3: "TM20",  # Endure
    0xD4: "TM21",  # Frustration
    0xD5: "TM22",  # Solar Beam
    0xD6: "TM23",  # Iron Tail
    0xD7: "TM24",  # Dragon Breath
    0xD8: "TM25",  # Thunder
    0xD9: "TM26",  # Earthquake
    0xDA: "TM27",  # Return
    0xDB: "TM28",  # Dig
    0xDC: "TM28 (Unused)",
    0xDD: "TM29",  # Psychic
    0xDE: "TM30",  # Shadow Ball
    0xDF: "TM31",  # Mud-Slap
    0xE0: "TM32",  # Double Team
    0xE1: "TM33",  # Ice Punch
    0xE2: "TM34",  # Swagger
    0xE3: "TM35",  # Sleep Talk
    0xE4: "TM36",  # Sludge Bomb
    0xE5: "TM37",  # Sandstorm
    0xE6: "TM38",  # Fire Blast
    0xE7: "TM39",  # Swift
    0xE8: "TM40",  # Defense Curl
    0xE9: "TM41",  # Thunder Punch
    0xEA: "TM42",  # Dream Eater
    0xEB: "TM43",  # Detect
    0xEC: "TM44",  # Rest
    0xED: "TM45",  # Attract
    0xEE: "TM46",  # Thief
    0xEF: "TM47",  # Steel Wing
    0xF0: "TM48",  # Fire Punch
    0xF1: "TM49",  # Fury Cutter
    0xF2: "TM50",  # Nightmare
    0xF3: "HM01",  # Cut
    0xF4: "HM02",  # Fly
    0xF5: "HM03",  # Surf
    0xF6: "HM04",  # Strength
    0xF7: "HM05",  # Flash
    0xF8: "HM06",  # Whirlpool
    0xF9: "HM07",  # Waterfall
}

# ---------------------------------------------------------------------------
# Gen 3 items (index -> name)
# ---------------------------------------------------------------------------
# Gen 3 (Ruby/Sapphire/Emerald/FireRed/LeafGreen) item indices.

GEN3_ITEMS: dict[int, str] = {
    0: "(None)",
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
    13: "Potion",
    14: "Antidote",
    15: "Burn Heal",
    16: "Ice Heal",
    17: "Awakening",
    18: "Parlyz Heal",
    19: "Full Restore",
    20: "Max Potion",
    21: "Hyper Potion",
    22: "Super Potion",
    23: "Full Heal",
    24: "Revive",
    25: "Max Revive",
    26: "Fresh Water",
    27: "Soda Pop",
    28: "Lemonade",
    29: "Moo Moo Milk",
    30: "Energy Powder",
    31: "Energy Root",
    32: "Heal Powder",
    33: "Revival Herb",
    34: "Ether",
    35: "Max Ether",
    36: "Elixir",
    37: "Max Elixir",
    38: "Lava Cookie",
    39: "Blue Flute",
    40: "Yellow Flute",
    41: "Red Flute",
    42: "Black Flute",
    43: "White Flute",
    44: "Berry Juice",
    45: "Sacred Ash",
    46: "Shoal Salt",
    47: "Shoal Shell",
    48: "Red Shard",
    49: "Blue Shard",
    50: "Yellow Shard",
    51: "Green Shard",
    63: "HP Up",
    64: "Protein",
    65: "Iron",
    66: "Carbos",
    67: "Calcium",
    68: "Rare Candy",
    69: "PP Up",
    70: "Zinc",
    71: "PP Max",
    73: "Guard Spec.",
    74: "Dire Hit",
    75: "X Attack",
    76: "X Defend",
    77: "X Speed",
    78: "X Accuracy",
    79: "X Special",
    80: "Poke Doll",
    81: "Fluffy Tail",
    83: "Super Repel",
    84: "Max Repel",
    85: "Escape Rope",
    86: "Repel",
    93: "Sun Stone",
    94: "Moon Stone",
    95: "Fire Stone",
    96: "Thunder Stone",
    97: "Water Stone",
    98: "Leaf Stone",
    103: "Tiny Mushroom",
    104: "Big Mushroom",
    106: "Pearl",
    107: "Big Pearl",
    108: "Stardust",
    109: "Star Piece",
    110: "Nugget",
    111: "Heart Scale",
    121: "Orange Mail",
    122: "Harbor Mail",
    123: "Glitter Mail",
    124: "Mech Mail",
    125: "Wood Mail",
    126: "Wave Mail",
    127: "Bead Mail",
    128: "Shadow Mail",
    129: "Tropic Mail",
    130: "Dream Mail",
    131: "Fab Mail",
    132: "Retro Mail",
    133: "Cheri Berry",
    134: "Chesto Berry",
    135: "Pecha Berry",
    136: "Rawst Berry",
    137: "Aspear Berry",
    138: "Leppa Berry",
    139: "Oran Berry",
    140: "Persim Berry",
    141: "Lum Berry",
    142: "Sitrus Berry",
    143: "Figy Berry",
    144: "Wiki Berry",
    145: "Mago Berry",
    146: "Aguav Berry",
    147: "Iapapa Berry",
    148: "Razz Berry",
    149: "Bluk Berry",
    150: "Nanab Berry",
    151: "Wepear Berry",
    152: "Pinap Berry",
    153: "Pomeg Berry",
    154: "Kelpsy Berry",
    155: "Qualot Berry",
    156: "Hondew Berry",
    157: "Grepa Berry",
    158: "Tamato Berry",
    159: "Cornn Berry",
    160: "Magost Berry",
    161: "Rabuta Berry",
    162: "Nomel Berry",
    163: "Spelon Berry",
    164: "Pamtre Berry",
    165: "Watmel Berry",
    166: "Durin Berry",
    167: "Belue Berry",
    168: "Liechi Berry",
    169: "Ganlon Berry",
    170: "Salac Berry",
    171: "Petaya Berry",
    172: "Apicot Berry",
    173: "Lansat Berry",
    174: "Starf Berry",
    175: "Enigma Berry",
    179: "Bright Powder",
    180: "White Herb",
    181: "Macho Brace",
    182: "Exp. Share",
    183: "Quick Claw",
    184: "Soothe Bell",
    185: "Mental Herb",
    186: "Choice Band",
    187: "King's Rock",
    188: "Silver Powder",
    189: "Amulet Coin",
    190: "Cleanse Tag",
    191: "Soul Dew",
    192: "Deep Sea Tooth",
    193: "Deep Sea Scale",
    194: "Smoke Ball",
    195: "Everstone",
    196: "Focus Band",
    197: "Lucky Egg",
    198: "Scope Lens",
    199: "Metal Coat",
    200: "Leftovers",
    201: "Dragon Scale",
    202: "Light Ball",
    203: "Soft Sand",
    204: "Hard Stone",
    205: "Miracle Seed",
    206: "Black Glasses",
    207: "Black Belt",
    208: "Magnet",
    209: "Mystic Water",
    210: "Sharp Beak",
    211: "Poison Barb",
    212: "Never-Melt Ice",
    213: "Spell Tag",
    214: "Twisted Spoon",
    215: "Charcoal",
    216: "Dragon Fang",
    217: "Silk Scarf",
    218: "Up-Grade",
    219: "Shell Bell",
    220: "Sea Incense",
    221: "Lax Incense",
    222: "Lucky Punch",
    223: "Metal Powder",
    224: "Thick Club",
    225: "Stick",
    254: "Red Scarf",
    255: "Blue Scarf",
    256: "Pink Scarf",
    257: "Green Scarf",
    258: "Yellow Scarf",
    259: "Mach Bike",
    260: "Coin Case",
    261: "Itemfinder",
    262: "Old Rod",
    263: "Good Rod",
    264: "Super Rod",
    265: "S.S. Ticket",
    266: "Contest Pass",
    268: "Wailmer Pail",
    269: "Devon Goods",
    270: "Soot Sack",
    271: "Basement Key",
    272: "Acro Bike",
    273: "Pokeblock Case",
    274: "Letter",
    275: "Eon Ticket",
    276: "Red Orb",
    277: "Blue Orb",
    278: "Scanner",
    279: "Go-Goggles",
    280: "Meteorite",
    281: "Rm. 1 Key",
    282: "Rm. 2 Key",
    283: "Rm. 4 Key",
    284: "Rm. 6 Key",
    285: "Storage Key",
    286: "Root Fossil",
    287: "Claw Fossil",
    288: "Devon Scope",
    # TMs/HMs
    289: "TM01",   # Focus Punch
    290: "TM02",   # Dragon Claw
    291: "TM03",   # Water Pulse
    292: "TM04",   # Calm Mind
    293: "TM05",   # Roar
    294: "TM06",   # Toxic
    295: "TM07",   # Hail
    296: "TM08",   # Bulk Up
    297: "TM09",   # Bullet Seed
    298: "TM10",   # Hidden Power
    299: "TM11",   # Sunny Day
    300: "TM12",   # Taunt
    301: "TM13",   # Ice Beam
    302: "TM14",   # Blizzard
    303: "TM15",   # Hyper Beam
    304: "TM16",   # Light Screen
    305: "TM17",   # Protect
    306: "TM18",   # Rain Dance
    307: "TM19",   # Giga Drain
    308: "TM20",   # Safeguard
    309: "TM21",   # Frustration
    310: "TM22",   # Solar Beam
    311: "TM23",   # Iron Tail
    312: "TM24",   # Thunderbolt
    313: "TM25",   # Thunder
    314: "TM26",   # Earthquake
    315: "TM27",   # Return
    316: "TM28",   # Dig
    317: "TM29",   # Psychic
    318: "TM30",   # Shadow Ball
    319: "TM31",   # Brick Break
    320: "TM32",   # Double Team
    321: "TM33",   # Reflect
    322: "TM34",   # Shock Wave
    323: "TM35",   # Flamethrower
    324: "TM36",   # Sludge Bomb
    325: "TM37",   # Sandstorm
    326: "TM38",   # Fire Blast
    327: "TM39",   # Rock Tomb
    328: "TM40",   # Aerial Ace
    329: "TM41",   # Torment
    330: "TM42",   # Facade
    331: "TM43",   # Secret Power
    332: "TM44",   # Rest
    333: "TM45",   # Attract
    334: "TM46",   # Thief
    335: "TM47",   # Steel Wing
    336: "TM48",   # Skill Swap
    337: "TM49",   # Snatch
    338: "TM50",   # Overheat
    339: "HM01",   # Cut
    340: "HM02",   # Fly
    341: "HM03",   # Surf
    342: "HM04",   # Strength
    343: "HM05",   # Flash
    344: "HM06",   # Rock Smash
    345: "HM07",   # Waterfall
    346: "HM08",   # Dive
}

# ---------------------------------------------------------------------------
# Gen 4 items (index -> name)
# ---------------------------------------------------------------------------
# Gen 4 (Diamond/Pearl/Platinum/HeartGold/SoulSilver) item indices.

GEN4_ITEMS: dict[int, str] = {
    0: "(None)",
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
    13: "Dusk Ball",
    14: "Heal Ball",
    15: "Quick Ball",
    16: "Cherish Ball",
    17: "Potion",
    18: "Antidote",
    19: "Burn Heal",
    20: "Ice Heal",
    21: "Awakening",
    22: "Parlyz Heal",
    23: "Full Restore",
    24: "Max Potion",
    25: "Hyper Potion",
    26: "Super Potion",
    27: "Full Heal",
    28: "Revive",
    29: "Max Revive",
    30: "Fresh Water",
    31: "Soda Pop",
    32: "Lemonade",
    33: "Moo Moo Milk",
    34: "Energy Powder",
    35: "Energy Root",
    36: "Heal Powder",
    37: "Revival Herb",
    38: "Ether",
    39: "Max Ether",
    40: "Elixir",
    41: "Max Elixir",
    42: "Lava Cookie",
    43: "Berry Juice",
    44: "Sacred Ash",
    45: "HP Up",
    46: "Protein",
    47: "Iron",
    48: "Carbos",
    49: "Calcium",
    50: "Rare Candy",
    51: "PP Up",
    52: "Zinc",
    53: "PP Max",
    54: "Old Gateau",
    55: "Guard Spec.",
    56: "Dire Hit",
    57: "X Attack",
    58: "X Defend",
    59: "X Speed",
    60: "X Accuracy",
    61: "X Special",
    62: "X Sp. Def",
    63: "Poke Doll",
    64: "Fluffy Tail",
    65: "Blue Flute",
    66: "Yellow Flute",
    67: "Red Flute",
    68: "Black Flute",
    69: "White Flute",
    70: "Shoal Salt",
    71: "Shoal Shell",
    72: "Red Shard",
    73: "Blue Shard",
    74: "Yellow Shard",
    75: "Green Shard",
    76: "Super Repel",
    77: "Max Repel",
    78: "Escape Rope",
    79: "Repel",
    80: "Sun Stone",
    81: "Moon Stone",
    82: "Fire Stone",
    83: "Thunder Stone",
    84: "Water Stone",
    85: "Leaf Stone",
    86: "Tiny Mushroom",
    87: "Big Mushroom",
    88: "Pearl",
    89: "Big Pearl",
    90: "Stardust",
    91: "Star Piece",
    92: "Nugget",
    93: "Heart Scale",
    94: "Honey",
    95: "Growth Mulch",
    96: "Damp Mulch",
    97: "Stable Mulch",
    98: "Gooey Mulch",
    99: "Root Fossil",
    100: "Claw Fossil",
    101: "Helix Fossil",
    102: "Dome Fossil",
    103: "Old Amber",
    104: "Armor Fossil",
    105: "Skull Fossil",
    106: "Rare Bone",
    107: "Shiny Stone",
    108: "Dusk Stone",
    109: "Dawn Stone",
    110: "Oval Stone",
    111: "Odd Keystone",
    112: "Griseous Orb",
    135: "Adamant Orb",
    136: "Lustrous Orb",
    137: "Grass Mail",
    138: "Flame Mail",
    139: "Bubble Mail",
    140: "Bloom Mail",
    141: "Tunnel Mail",
    142: "Steel Mail",
    143: "Heart Mail",
    144: "Snow Mail",
    145: "Space Mail",
    146: "Air Mail",
    147: "Mosaic Mail",
    148: "Brick Mail",
    149: "Cheri Berry",
    150: "Chesto Berry",
    151: "Pecha Berry",
    152: "Rawst Berry",
    153: "Aspear Berry",
    154: "Leppa Berry",
    155: "Oran Berry",
    156: "Persim Berry",
    157: "Lum Berry",
    158: "Sitrus Berry",
    159: "Figy Berry",
    160: "Wiki Berry",
    161: "Mago Berry",
    162: "Aguav Berry",
    163: "Iapapa Berry",
    164: "Razz Berry",
    165: "Bluk Berry",
    166: "Nanab Berry",
    167: "Wepear Berry",
    168: "Pinap Berry",
    169: "Pomeg Berry",
    170: "Kelpsy Berry",
    171: "Qualot Berry",
    172: "Hondew Berry",
    173: "Grepa Berry",
    174: "Tamato Berry",
    175: "Cornn Berry",
    176: "Magost Berry",
    177: "Rabuta Berry",
    178: "Nomel Berry",
    179: "Spelon Berry",
    180: "Pamtre Berry",
    181: "Watmel Berry",
    182: "Durin Berry",
    183: "Belue Berry",
    184: "Occa Berry",
    185: "Passho Berry",
    186: "Wacan Berry",
    187: "Rindo Berry",
    188: "Yache Berry",
    189: "Chople Berry",
    190: "Kebia Berry",
    191: "Shuca Berry",
    192: "Coba Berry",
    193: "Payapa Berry",
    194: "Tanga Berry",
    195: "Charti Berry",
    196: "Kasib Berry",
    197: "Haban Berry",
    198: "Colbur Berry",
    199: "Babiri Berry",
    200: "Chilan Berry",
    201: "Liechi Berry",
    202: "Ganlon Berry",
    203: "Salac Berry",
    204: "Petaya Berry",
    205: "Apicot Berry",
    206: "Lansat Berry",
    207: "Starf Berry",
    208: "Enigma Berry",
    209: "Micle Berry",
    210: "Custap Berry",
    211: "Jaboca Berry",
    212: "Rowap Berry",
    213: "Bright Powder",
    214: "White Herb",
    215: "Macho Brace",
    216: "Exp. Share",
    217: "Quick Claw",
    218: "Soothe Bell",
    219: "Mental Herb",
    220: "Choice Band",
    221: "King's Rock",
    222: "Silver Powder",
    223: "Amulet Coin",
    224: "Cleanse Tag",
    225: "Soul Dew",
    226: "Deep Sea Tooth",
    227: "Deep Sea Scale",
    228: "Smoke Ball",
    229: "Everstone",
    230: "Focus Band",
    231: "Lucky Egg",
    232: "Scope Lens",
    233: "Metal Coat",
    234: "Leftovers",
    235: "Dragon Scale",
    236: "Light Ball",
    237: "Soft Sand",
    238: "Hard Stone",
    239: "Miracle Seed",
    240: "Black Glasses",
    241: "Black Belt",
    242: "Magnet",
    243: "Mystic Water",
    244: "Sharp Beak",
    245: "Poison Barb",
    246: "Never-Melt Ice",
    247: "Spell Tag",
    248: "Twisted Spoon",
    249: "Charcoal",
    250: "Dragon Fang",
    251: "Silk Scarf",
    252: "Up-Grade",
    253: "Shell Bell",
    254: "Sea Incense",
    255: "Lax Incense",
    256: "Lucky Punch",
    257: "Metal Powder",
    258: "Thick Club",
    259: "Stick",
    260: "Red Scarf",
    261: "Blue Scarf",
    262: "Pink Scarf",
    263: "Green Scarf",
    264: "Yellow Scarf",
    265: "Wide Lens",
    266: "Muscle Band",
    267: "Wise Glasses",
    268: "Expert Belt",
    269: "Light Clay",
    270: "Life Orb",
    271: "Power Herb",
    272: "Toxic Orb",
    273: "Flame Orb",
    274: "Quick Powder",
    275: "Focus Sash",
    276: "Zoom Lens",
    277: "Metronome",
    278: "Iron Ball",
    279: "Lagging Tail",
    280: "Destiny Knot",
    281: "Black Sludge",
    282: "Icy Rock",
    283: "Smooth Rock",
    284: "Heat Rock",
    285: "Damp Rock",
    286: "Grip Claw",
    287: "Choice Scarf",
    288: "Sticky Barb",
    289: "Power Bracer",
    290: "Power Belt",
    291: "Power Lens",
    292: "Power Band",
    293: "Power Anklet",
    294: "Power Weight",
    295: "Shed Shell",
    296: "Big Root",
    297: "Choice Specs",
    298: "Flame Plate",
    299: "Splash Plate",
    300: "Zap Plate",
    301: "Meadow Plate",
    302: "Icicle Plate",
    303: "Fist Plate",
    304: "Toxic Plate",
    305: "Earth Plate",
    306: "Sky Plate",
    307: "Mind Plate",
    308: "Insect Plate",
    309: "Stone Plate",
    310: "Spooky Plate",
    311: "Draco Plate",
    312: "Dread Plate",
    313: "Iron Plate",
    314: "Odd Incense",
    315: "Rock Incense",
    316: "Full Incense",
    317: "Wave Incense",
    318: "Rose Incense",
    319: "Luck Incense",
    320: "Pure Incense",
    321: "Protector",
    322: "Electirizer",
    323: "Magmarizer",
    324: "Dubious Disc",
    325: "Reaper Cloth",
    326: "Razor Claw",
    327: "Razor Fang",
    # TMs/HMs
    328: "TM01",   # Focus Punch
    329: "TM02",   # Dragon Claw
    330: "TM03",   # Water Pulse
    331: "TM04",   # Calm Mind
    332: "TM05",   # Roar
    333: "TM06",   # Toxic
    334: "TM07",   # Hail
    335: "TM08",   # Bulk Up
    336: "TM09",   # Bullet Seed
    337: "TM10",   # Hidden Power
    338: "TM11",   # Sunny Day
    339: "TM12",   # Taunt
    340: "TM13",   # Ice Beam
    341: "TM14",   # Blizzard
    342: "TM15",   # Hyper Beam
    343: "TM16",   # Light Screen
    344: "TM17",   # Protect
    345: "TM18",   # Rain Dance
    346: "TM19",   # Giga Drain
    347: "TM20",   # Safeguard
    348: "TM21",   # Frustration
    349: "TM22",   # Solar Beam
    350: "TM23",   # Iron Tail
    351: "TM24",   # Thunderbolt
    352: "TM25",   # Thunder
    353: "TM26",   # Earthquake
    354: "TM27",   # Return
    355: "TM28",   # Dig
    356: "TM29",   # Psychic
    357: "TM30",   # Shadow Ball
    358: "TM31",   # Brick Break
    359: "TM32",   # Double Team
    360: "TM33",   # Reflect
    361: "TM34",   # Shock Wave
    362: "TM35",   # Flamethrower
    363: "TM36",   # Sludge Bomb
    364: "TM37",   # Sandstorm
    365: "TM38",   # Fire Blast
    366: "TM39",   # Rock Tomb
    367: "TM40",   # Aerial Ace
    368: "TM41",   # Torment
    369: "TM42",   # Facade
    370: "TM43",   # Secret Power
    371: "TM44",   # Rest
    372: "TM45",   # Attract
    373: "TM46",   # Thief
    374: "TM47",   # Steel Wing
    375: "TM48",   # Skill Swap
    376: "TM49",   # Snatch
    377: "TM50",   # Overheat
    378: "TM51",   # Roost
    379: "TM52",   # Focus Blast
    380: "TM53",   # Energy Ball
    381: "TM54",   # False Swipe
    382: "TM55",   # Brine
    383: "TM56",   # Fling
    384: "TM57",   # Charge Beam
    385: "TM58",   # Endure
    386: "TM59",   # Dragon Pulse
    387: "TM60",   # Drain Punch
    388: "TM61",   # Will-O-Wisp
    389: "TM62",   # Silver Wind
    390: "TM63",   # Embargo
    391: "TM64",   # Explosion
    392: "TM65",   # Shadow Claw
    393: "TM66",   # Payback
    394: "TM67",   # Recycle
    395: "TM68",   # Giga Impact
    396: "TM69",   # Rock Polish
    397: "TM70",   # Flash
    398: "TM71",   # Stone Edge
    399: "TM72",   # Avalanche
    400: "TM73",   # Thunder Wave
    401: "TM74",   # Gyro Ball
    402: "TM75",   # Swords Dance
    403: "TM76",   # Stealth Rock
    404: "TM77",   # Psych Up
    405: "TM78",   # Captivate
    406: "TM79",   # Dark Pulse
    407: "TM80",   # Rock Slide
    408: "TM81",   # X-Scissor
    409: "TM82",   # Sleep Talk
    410: "TM83",   # Natural Gift
    411: "TM84",   # Poison Jab
    412: "TM85",   # Dream Eater
    413: "TM86",   # Grass Knot
    414: "TM87",   # Swagger
    415: "TM88",   # Pluck
    416: "TM89",   # U-turn
    417: "TM90",   # Substitute
    418: "TM91",   # Flash Cannon
    419: "TM92",   # Trick Room
    420: "HM01",   # Cut
    421: "HM02",   # Fly
    422: "HM03",   # Surf
    423: "HM04",   # Strength
    424: "HM05",   # Defog (Pt) / Flash (DP)
    425: "HM06",   # Rock Smash
    426: "HM07",   # Waterfall
    427: "HM08",   # Rock Climb
    # Key items
    428: "Explorer Kit",
    429: "Loot Sack",
    430: "Rule Book",
    431: "Poke Radar",
    432: "Point Card",
    433: "Journal",
    434: "Seal Case",
    435: "Fashion Case",
    436: "Seal Bag",
    437: "Pal Pad",
    438: "Works Key",
    439: "Old Charm",
    440: "Galactic Key",
    441: "Red Chain",
    442: "Town Map",
    443: "Vs. Seeker",
    444: "Coin Case",
    445: "Old Rod",
    446: "Good Rod",
    447: "Super Rod",
    448: "Sprayduck",
    449: "Poffin Case",
    450: "Bicycle",
    451: "Suite Key",
    452: "Oak's Letter",
    453: "Lunar Wing",
    454: "Member Card",
    455: "Azure Flute",
    456: "S.S. Ticket",
    457: "Contest Pass",
    458: "Magma Stone",
    459: "Parcel",
    460: "Coupon 1",
    461: "Coupon 2",
    462: "Coupon 3",
    463: "Storage Key",
    464: "Secret Potion",
}

# ---------------------------------------------------------------------------
# Gen 5-7 items (index -> name)
# ---------------------------------------------------------------------------
# Gen 5 onward share one item numbering. The tables are generated from PKHeX
# and PokeAPI by scripts/build_modern_item_tables.py; see items_modern.py.

from .items_modern import GEN5_ITEMS, GEN6_ITEMS, GEN7_ITEMS  # noqa: E402,F401
