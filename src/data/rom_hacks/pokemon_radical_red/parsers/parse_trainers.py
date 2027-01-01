"""Build trainers/trainers.json and gyms.json.

Teams come from the dex, which has a Normal and a Hardcore one for every trainer.
The two boss workbooks add what it lacks: which fights are bosses, which are
double battles and the fight's own effect ("PERMANENT SANDSTORM"). Their teams are
only used to find the trainer they describe, and to check the dex's (README.md).
"""
from __future__ import annotations

import re
from functools import lru_cache

from parse_locations import ordered_areas, place
from rr_common import (HARDCORE, META, MODES, LEVEL_OFFSETS, NORMAL, caps, dex, item_name, level_for, NORMAL_OFFSET, load_workbook, move_name,
                       slot_ability, slug_of, slugify, write_json)

# Fights a level cap is named after, by its index: beating the last of them raises it.
CAP_FIGHTS = {0: [414], 1: [46], 2: [415], 3: [416], 4: [417], 5: [348], 6: [53, 54], 7: [349], 8: [420], 9: [418],
              10: [61], 11: [419], 12: [67, 68], 13: [69], 14: [74], 15: [26], 16: [438, 439, 440]}
FINAL_CAP = 17
POST_GAME = 17

# Kanto's gym leaders: trainer -> (number, badge, type).
GYMS = {414: (1, "Boulder", "Rock"), 415: (2, "Cascade", "Water"), 416: (3, "Thunder", "Electric"),
        417: (4, "Rainbow", "Grass"), 420: (5, "Marsh", "Psychic"), 418: (6, "Soul", "Poison"),
        419: (7, "Volcano", "Fire"), 74: (8, "Earth", "Dragon")}
# FireRed's own badge numbers: Koga was the fifth leader there.
BADGE_PICTURES = {5: 6, 6: 5}
REMATCH_OF = {56: 414, 48: 415, 32: 415, 51: 416, 65: 417, 38: 74}

# The dig house Grunt is behind Misty; the dex files him under Cerulean City.
AREA_OF = {355: "Cerulean City Gym"}
NAME_FIXES = {"Pokemaniac Cooprt": "Pokemaniac Cooper", "Super Nerd Aavery": "Super Nerd Avery",
              "Scientist Parkker": "Scientist Parker"}

# The rival took the starter that beats yours, whichever of the nine you chose.
STARTER_LINES = {"a Fire starter": {"squirtle", "wartortle", "blastoise"},
                 "a Grass starter": {"charmander", "charmeleon", "charizard"},
                 "a Water starter": {"bulbasaur", "ivysaur", "venusaur"}}

LEAGUE = "Pokemon League"
# The dex opens Camper Justin at Surge's cap; the boss sheets have him at Koga's, with those levels.
CAP_FIXES = {477: 9}
STAT_KEYS = ("hp", "at", "df", "sp", "sa", "sd")  # the game's order
IMPORTANCE = [
    (r"^Rival ", "rival"), (r"^Champion ", "champion"), (r"^Elite Four ", "elite_four"),
    (r"^Boss Giovanni", "evil_team_leader"), (r"^Rocket Admin ", "evil_team_admin"),
]
HIDDEN_POWER_TYPES = ["fighting", "flying", "poison", "ground", "rock", "bug", "ghost", "steel", "fire", "water",
                      "grass", "electric", "psychic", "ice", "dragon", "dark"]
# Bit order of the Hidden Power formula, as places in the game's stat order.
HIDDEN_POWER_BITS = [0, 1, 2, 3, 4, 5]


# How much of a sheet's team has to agree before it counts as this trainer's.
MATCH = 0.75


# Boss workbooks

def norm(text) -> str:
    return re.sub(r"[^a-z0-9]", "", str(text or "").lower())


def sheet_blocks(ws) -> list[dict]:
    """Every team on a tab: its heading, effect, species and moves."""
    rows = [list(r) for r in ws.iter_rows(values_only=True)]
    out, effect = [], None
    for i, r in enumerate(rows):
        cells = r + [None] * 40
        text = str(cells[4] or "")
        if text.startswith("BATTLE EFFECT"):
            effect = re.sub(r"\s+", " ", text.split(":", 1)[1]).strip()
        heading = str(cells[2] or "")
        # The heading sits left of the species row, whose next rows hold the level and nature.
        if "\n" in heading and cells[4] and i + 10 < len(rows):
            columns = [c for c in range(4, 34, 5) if cells[c]]
            moves = [norm(v) for m in range(6, 12) for v in (_cell(rows, i + m, c) for c in columns) if v]
            out.append({"heading": heading.replace("\n", " ").strip(), "effect": effect,
                        "species": [norm(str(cells[c]).split("-")[0]) for c in columns], "moves": set(moves)})
            effect = None
    return out


def _cell(rows: list[list], r: int, c: int):
    return rows[r][c] if r < len(rows) and c < len(rows[r]) else None


def level_offset(mode: str, cap_index: int, area: str) -> int:
    return NORMAL_OFFSET if mode == NORMAL and cap_index < POST_GAME and area != LEAGUE else 0


def signature(trainer: dict, mode: str) -> tuple[str, list[str], set[str]]:
    """(name, species, moves) of a dex team, spelled like the sheets' blocks."""
    key, column = MODES[mode]
    team = trainer[key]
    cap = caps()[trainer["cap"]][1 + column]
    offset = level_offset(mode, trainer["cap"], trainer["areaName"])
    species = [norm(dex()["species"][str(p["species"])]["name"]) for p in team]
    return norm(trainer["name"].split()[-1]), species, {norm(dex()["moves"][str(m)]["name"])
                                                        for p in team for m in known_moves(p, level_for(p["level"], cap, offset))[0]}


@lru_cache(maxsize=1)
def proper_names() -> dict[str, str]:
    """Lower-case word -> how to write it, for the names in a fight's effect."""
    names = [s["name"] for s in dex()["species"].values()] + [t["name"].split()[-1] for t in dex()["trainers"].values()]
    return {**{n.lower(): n for n in names}, "pokemon": "Pokémon", "hp": "HP", "evs": "EVs"}


def sentence(effect: str) -> str | None:
    """"PERMANENT RAIN + PALAFIN IS PRE-TRANSFORMED" in ordinary case."""
    text = re.sub(r"\bif- ", "if ", effect.lower())
    text = re.sub(r"[^\W\d_]+", lambda m: proper_names().get(m.group(), m.group()), text)
    # Words that are also a trainer's name.
    for wrong, right in (("Max HP", "max HP"), ("Misty terrain", "misty terrain"), ("serene Grace", "Serene Grace")):
        text = text.replace(wrong, right)
    return text[:1].upper() + text[1:] or None


def match_score(block: dict, name: str, species: list[str], moves: set[str]) -> float:
    """How much of a sheet's team this is: species and moves, 0 to 1."""
    if "&" in block["heading"]:
        # Two trainers' teams side by side: each is part of the block.
        if name not in norm(block["heading"]) or not species:
            return 0
        there = [s[:5] for s in block["species"]]
        return 1 if sum(s[:5] in there for s in species) / len(species) >= MATCH else 0
    if len(species) != len(block["species"]):
        return 0
    same = sum(a[:5] == b[:5] for a, b in zip(sorted(species), sorted(block["species"]))) / len(species)
    return (same + (len(moves & block["moves"]) / len(moves) if moves else same)) / 2


def documented(mode: str) -> dict[int, dict]:
    """Trainer id -> its block in the mode's boss workbook, with its place there."""
    name = f"bosses_{mode.lower()}.xlsx"
    wb = load_workbook(name)
    signatures = {t["ID"]: signature(t, mode) for t in dex()["trainers"].values()}
    out: dict[int, dict] = {}
    unmatched = []
    n = 0
    for tab in wb.sheetnames:
        if tab in ("Main", "Trainer Order", "Dex"):
            continue
        for block in sheet_blocks(wb[tab]):
            scores = {t: match_score(block, *signature_) for t, signature_ in signatures.items()}
            best = max(scores.values())
            if best < MATCH:
                unmatched.append((tab, block["heading"], round(best, 2)))
                continue
            n += 1
            for trainer_id, score in scores.items():
                if score == best:
                    out.setdefault(trainer_id, {**block, "tab": tab, "score": score, "n": n})
    if unmatched:
        print(f"  {name}: no trainer for {unmatched}")
    return out


# Teams

def hidden_power(ivs: list[int]) -> str:
    bits = sum((ivs[i] & 1) << n for n, i in enumerate(HIDDEN_POWER_BITS))
    return HIDDEN_POWER_TYPES[bits * 15 // 63]


def default_moves(species: dict, level: int | None = None) -> list[int]:
    """The last four moves a Pokémon has learned by this level, as the game picks them."""
    learned = [move for move, at in species["levelupMoves"] if level is None or 0 < at <= level]
    return list(dict.fromkeys(learned))[-4:]


def known_moves(p: dict, level: int) -> tuple[list[int], bool]:
    """A trainer's Pokémon's moves, and whether they are just the level-up ones.

    For a Pokémon without a set of its own the dex shows the last four moves it
    ever learns (Final Gambit on a Lv. 9 Starly). The game goes by its level, as
    the boss sheets show.
    """
    species = dex()["species"][str(p["species"])]
    moves = [m for m in p.get("moves") or [] if m]
    if not moves or set(moves) == set(default_moves(species)):
        return default_moves(species, level), True
    return moves, False


def move_names(ids: list[int], ivs: list[int]) -> list[str]:
    names = [move_name(m) for m in ids]
    return [f"Hidden Power {hidden_power(ivs).capitalize()}" if n == "Hidden Power" else n for n in names]


def pokemon(p: dict, cap: int, offset: int, fixed: bool = False) -> dict:
    species = dex()["species"][str(p["species"])]
    level = level_for(p["level"], cap, offset)
    moves, is_default = known_moves(p, level)
    item = dex()["items"].get(str(p["item"])) if p.get("item") else None
    return {
        "name": species["key"], "lookup_name": slug_of(p["species"]), "level": level,
        **({"level_offset": LEVEL_OFFSETS[p["level"]] + offset} if p["level"] in LEVEL_OFFSETS and not fixed else {}),
        "ability": slot_ability(species, p["ability"]), "item": item_name(item["name"]) if item else None,
        "nature": dex()["natures"][str(p["nature"])],
        "moves": move_names(moves, p["IVs"]), **({"moves_default": True} if is_default else {}),
        "ivs": dict(zip(STAT_KEYS, p["IVs"])), "evs": dict(zip(STAT_KEYS, p["EVs"])),
    }


# Blue's Champion teams have no starter in them; the boss sheets say which is which
# ("IF RIVAL HAS SQUIRTLE" is the team for a Fire starter).
CHAMPION_STARTERS = {438: "a Fire starter", 439: "a Water starter", 440: "a Grass starter"}


def starter_filter(trainer_id: int, name: str, team: list[dict]) -> str | None:
    if trainer_id in CHAMPION_STARTERS:
        return CHAMPION_STARTERS[trainer_id]
    if not name.startswith(("Rival ", "Champion ")):
        return None
    slugs = {p["lookup_name"] for p in team}
    return next((label for label, line in STARTER_LINES.items() if slugs & line), None)


# Order

def placements() -> list[tuple[int, int, str]]:
    """(cap index, trainer id, dex area) of every trainer, in the order a player meets them."""
    areas = ordered_areas()
    index = {a["name"]: i for i, a in enumerate(areas)}
    seen: dict[int, tuple] = {}
    for i, area in enumerate(areas):
        for cap, ids in (area.get("trainers") or {}).items():
            for n, trainer_id in enumerate(ids):
                at = index.get(AREA_OF.get(trainer_id, ""), i)
                entry = (CAP_FIXES.get(trainer_id, int(cap)), at, n, trainer_id, area["name"])
                if trainer_id not in seen or entry < seen[trainer_id]:
                    seen[trainer_id] = entry
    return [(cap, trainer_id, area) for cap, _, _, trainer_id, area in seen.values()]


def battle_orders(rank: dict[int, int]) -> dict[int, int]:
    """Trainer id -> battle_order. A place's bosses come after its other trainers, in the sheet's order."""
    areas = ordered_areas()
    index = {a["name"]: i for i, a in enumerate(areas)}
    ends_cap = {t for ids in CAP_FIGHTS.values() for t in ids}
    behind = set(AREA_OF)

    def key(entry: tuple[int, int, str]):
        cap, trainer_id, area = entry
        at = index[AREA_OF.get(trainer_id, area)]
        # Fights that need Misty or Surge beaten share a cap index with them.
        gym = trainer_id in ends_cap
        last = gym and cap not in (2, 3)
        return cap, last, at, trainer_id in behind, gym, rank.get(trainer_id, 0)

    return {trainer_id: i for i, (_, trainer_id, _) in enumerate(sorted(placements(), key=key), 1)}


def cap_indexes(orders: dict[int, int]) -> dict[int, int]:
    """Trainer id -> the level cap in force when the walkthrough reaches them.

    The dex gives the earliest it can be. Once Misty is beaten the cap is Surge's,
    so the S.S. Anne's trainers are at 36 and not 28 (the sheet's "28/36").
    """
    last = {cap: max(orders[t] for t in ids) for cap, ids in CAP_FIGHTS.items()}
    earliest = {trainer_id: cap for cap, trainer_id, _ in placements()}
    return {t: max(earliest[t], next((c for c in sorted(last) if orders[t] <= last[c]), FINAL_CAP)) for t in orders}


# Rows

# Trainer art the app already has (data/sprites/<name>.webp): FireRed's, then the nearest other game's.
SPRITE_BY_NAME = {
    **{f"Leader {n}": f"frlg_{n.lower()}" for n in ("Brock", "Misty", "Erika", "Koga", "Sabrina", "Blaine")},
    "Leader Lt. Surge": "frlg_lt_surge",
    **{f"Leader {n}": f"hns_leader_{n.lower()}_hns"
       for n in ("Falkner", "Bugsy", "Whitney", "Morty", "Chuck", "Jasmine", "Pryce", "Clair")},
    **{f"Elite Four {n}": f"frlg_{n.lower()}" for n in ("Lorelei", "Bruno", "Agatha", "Lance")},
    "Champion Lance": "frlg_lance", "Champion Blue": "hgss_blue", "Rival Blue": "hgss_blue",
    "Boss Giovanni": "frlg_giovanni", "Rocket Admin Archer": "hns_archer_hns", "Rocket Admin Ariana": "hns_ariana_hns",
    "PkMn Trainer Brendan": "oras_brendan", "PkMn Trainer May": "oras_may", "PkMn Trainer Red": "hgss_red",
    "Friendly PkMnManiac": "hns_pokemaniac", "Dumbass Gambler": "frlg_gamer",
    **{f"Ace Trainer {n}": "hns_cooltrainer_f" for n in ("Alexa", "Caroline", "Janny", "Lucy", "Mary", "Naomi",
                                                         "Nelle", "Samantha", "Sharon")},
}
SPRITE_BY_CLASS = {
    "Ace Trainer": "frlg_cooltrainer_m", "Team Rocket": "frlg_team_rocket_grunt_m", "Gambler": "frlg_gamer",
    "SwimmerM": "frlg_swimmer_m", "SwimmerF": "hns_swimmer_f", "Crush Girl": "hns_battle_girl",
    "Pokemaniac": "hns_pokemaniac", "Dragon Tamer": "hns_dragon_tamer",
    # The girl, despite its name.
    "Tuber": "frlg_tuber_m",
    **{c: "frlg_" + c.lower().replace(" ", "_") for c in (
        "Aroma Lady", "Beauty", "Biker", "Bird Keeper", "Black Belt", "Bug Catcher", "Burglar", "Camper",
        "Channeler", "Cool Couple", "Crush Kin", "Cue Ball", "Engineer", "Fisherman", "Gentleman", "Hiker",
        "Juggler", "Lass", "Picnicker", "Psychic", "Rocker", "Sailor", "Scientist", "Sis And Bro", "Super Nerd",
        "Tamer", "Twins", "Young Couple", "Youngster")},
}


def sprite(name: str) -> str:
    """Path of the trainer's art, or "" for the few the app has none for."""
    found = SPRITE_BY_NAME.get(name) or SPRITE_BY_CLASS.get(split_name(name)[0])
    return f"data/sprites/{found}.webp" if found else ""


def split_name(name: str) -> tuple[str, str]:
    m = re.match(r"^(.+?) (Lt\. \S+|\S+ & \S+|\S+)$", name)
    return (m.group(1), m.group(2)) if m else (name, name)


def importance(trainer_id: int, name: str, cap: int, is_documented: bool) -> str | None:
    if trainer_id in GYMS or trainer_id in REMATCH_OF:
        return "gym_leader"
    tag = next((tag for pattern, tag in IMPORTANCE if re.search(pattern, name)), None)
    if tag:
        return tag
    if cap == POST_GAME and is_documented:
        return "post_game"
    return "boss" if is_documented or name.startswith("Leader ") else None


def trainer_row(trainer_id: int, mode: str, order: int, cap: int, area: str, doc: dict | None, optional: bool) -> dict:
    trainer = dex()["trainers"][str(trainer_id)]
    key, column = MODES[mode]
    level_cap = caps()[cap][1 + column]
    fixed = mode == NORMAL and area == LEAGUE  # a flat 85 in the Normal sheet
    team = [pokemon(p, level_cap, level_offset(mode, cap, area), fixed) for p in trainer[key]]
    name = trainer["name"]
    if trainer.get("class") and trainer["class"] not in name:
        name = f"{trainer['class']} {name}"
    name = NAME_FIXES.get(name, name)
    location, _ = place(area)
    effect = (doc or {}).get("effect") or ""
    return {
        "trainer_name": name, "trainer_class": split_name(name)[0], "sprite": sprite(name),
        "location": area, "location_key": location, "is_double_battle": "DOUBLES" in effect or " & " in name,
        "battle_order": order, "starter_filter": starter_filter(trainer_id, name, team), "fight_label": sentence(effect),
        "is_post_game": cap == POST_GAME, "is_rematch": trainer_id in REMATCH_OF, "optional": optional,
        "is_boss": bool(doc) or trainer_id in GYMS, "importance": importance(trainer_id, name, cap, bool(doc)),
        "pokemon": team,
    }


def optional_ids(docs: dict[str, dict[int, dict]]) -> set[int]:
    """Fights the sheets call optional: Johto's leaders, the side bosses and the rematches."""
    return {t for doc in docs.values() for t, b in doc.items() if b["tab"] in ("Johto Leaders", "Optional Bosses")} \
        | set(REMATCH_OF)


def build() -> list[dict]:
    docs = {mode: documented(mode) for mode in MODES}
    rank = {**{t: b["n"] for t, b in docs[NORMAL].items()}, **{t: b["n"] for t, b in docs[HARDCORE].items()}}
    orders = battle_orders(rank)
    in_force = cap_indexes(orders)
    optional = optional_ids(docs)
    areas = {trainer_id: area for _, trainer_id, area in placements()}
    out = []
    for trainer_id, order in sorted(orders.items(), key=lambda kv: kv[1]):
        rows = {mode: trainer_row(trainer_id, mode, order, in_force[trainer_id], areas[trainer_id],
                                  docs[mode].get(trainer_id), trainer_id in optional) for mode in MODES}
        # A boss in one mode's sheet is a boss in both.
        for field in ("is_boss", "importance"):
            rows[NORMAL][field] = rows[HARDCORE][field] = rows[NORMAL][field] or rows[HARDCORE][field]
        if rows[NORMAL] == rows[HARDCORE] and trainer_id not in GYMS:
            out.append({"id": f"RR_{trainer_id}", "difficulty": None, **rows[NORMAL]})
        else:
            out += [{"id": f"RR_{tag}_{trainer_id}", "difficulty": mode, **rows[mode]}
                    for tag, mode in (("N", NORMAL), ("HC", HARDCORE))]
    for t in out:
        if t["importance"] is None:
            del t["importance"]
    return out


def build_gyms(trainers: list[dict]) -> list[dict]:
    out = []
    for trainer_id, (number, badge, type_) in GYMS.items():
        for t in trainers:
            if not re.fullmatch(rf"RR_(N|HC)_{trainer_id}", t["id"]):
                continue
            town = re.sub(r" Gym$", "", t["location"])
            out.append({
                "gym_number": number, "difficulty": t["difficulty"], "location": town,
                "location_key": re.sub(r"[^a-z ]", "", town.lower()), "trainer_name": split_name(t["trainer_name"])[1],
                "leader_trainer_id": t["id"], "badge_name": f"{badge} Badge", "badge_type": f"{type_} type Pokémon",
                "badge_source": f"firered_{BADGE_PICTURES.get(number, number)}",
            })
    return sorted(out, key=lambda g: (g["gym_number"], g["difficulty"] == HARDCORE))


def main() -> None:
    trainers = build()
    source = META["sources"]["dex"]
    write_json("trainers/trainers.json", {"game": META["game"], "source": source, "trainers": trainers})
    write_json("trainers/gyms.json", {"game": META["game"], "gyms": build_gyms(trainers)})
    fights = {t["battle_order"] for t in trainers}
    print(f"  {len(fights)} fights, {len(trainers)} rows, {len({t['battle_order'] for t in trainers if t['is_boss']})} bosses")


if __name__ == "__main__":
    main()
