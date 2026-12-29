"""Build trainers.json and gyms.json from the developer's boss workbook.

The workbook lists boss fights only (Hard Mode teams). No list of the regular
trainers' teams has been published, so they are not here; meta.json's
trainer_notes says so in the app.

Every tab prints a fight as a title ("KARIN (CAPTAIN) - FIRST STRATUM"), a row of
names, and labelled rows under each name (Level:, Type:, ..., EVS, ABILITY,
MOVES). The rows between the labels differ from tab to tab, so a team member is
read by its labels, not by fixed offsets.
"""
from __future__ import annotations

import re

from odyssey_common import GAME, META, bare_name, clean, load_workbook, slug_for, write_json

# "Every Pokémon in the game has perfect 31 IVs" (the developer's feature list).
PERFECT_IVS = {"hp": 31, "at": 31, "df": 31, "sa": 31, "sd": 31, "sp": 31}

# The game cuts move names at 12 letters and the sheet has a few typos.
MOVE_ALIASES = {
    "Extremespeed": "Extreme Speed", "Mysticalfire": "Mystical Fire", "Hi Horsepower": "High Horsepower",
    "Thunderpunch": "Thunder Punch", "PowerUpPunch": "Power-Up Punch", "Solarbeam": "Solar Beam",
    "Hi Jump Kick": "High Jump Kick", "Ancientpower": "Ancient Power", "Dragonbreath": "Dragon Breath",
    "Softboiled": "Soft-Boiled", "First Press": "First Impression", "Wind Attack": "Wing Attack",
    "Power Jem": "Power Gem", "Crabhamemer": "Crabhammer",
}
ITEM_ALIASES = {"Weak. Policy": "Weakness Policy", "Nevermeltice": "Never-Melt Ice", "Brightpowder": "Bright Powder",
                "Mago berry": "Mago Berry"}
ABILITY_ALIASES = {"Lightningrod": "Lightning Rod"}
TYPE_ALIASES = {"fight": "fighting"}
NAME_ALIASES = {"SandyShock": "Sandy Shocks"}

# Place in a fight's title -> location in locations_ordered.json. Places the
# sheet gives only by stratum go to that stratum's last area, where its captain
# stands.
LOCATIONS = {
    "adventurers guild": "talrega", "abandoned lab": "abandoned lab", "first stratum": "first stratum",
    "thieves lair": "thieves lair", "desert of golgonda": "desert of golgonda",
    "brigit farm (sidequest)": "brigit farm", "third stratum": "third stratum (deepest part)",
    "third stratum (end)": "third stratum (deepest part)", "etria (silva's lab)": "etria",
    "fourth stratum": "fourth stratum (5)", "underground city": "underground city",
    "aqua resort (sidequest)": "aqua resort", "deep shrine": "deep shrine",
    "fifth stratum": "fifth stratum b4f", "mount chimney (sidequest)": "mount chimney",
    "abyssal fortress": "abyssal fortress", "sixth stratum": "sixth stratum (west)",
    "seventh stratum": "seventh stratum b4f", "abyssal palace": "abyssal palace",
    "lixin's café (talrega)": "talrega", "waterfall wood": "waterfall wood",
    "arundel woods": "arundel woods", "northern atoll": "northern atoll", "varley woods": "varley woods",
    "island of arundel": "sea of galazeah", "island of charon": "sea of galazeah",
    "island of gorenil": "sea of galazeah",
}

# Sea fights have their own tabs. They open the way to an island, so each goes
# right after the last fight before that island (by id).
AFTER = {
    "ODYSSEY_PIRATE_SHIP_ISLAND_OF_ARUNDEL": "ODYSSEY_KARIN_FIRST_STRATUM",
    "ODYSSEY_KING_OF_THE_SEA_ISLAND_OF_CHARON": "ODYSSEY_ROCKEY_DESERT_OF_GOLGONDA",
    "ODYSSEY_SEA_TRAVELER_ISLAND_OF_GORENIL": "ODYSSEY_OLYMPIA_ETRIA",
}

# The captain of each stratum (its level cap fight). The Eighth Stratum has no
# captain; its cap covers the four fights of the Abyssal Palace, which end with
# the Progenitor.
STRATA = [
    ("KARIN_FIRST_STRATUM", "First Stratum: Emerald Grove", "first stratum"),
    ("ROCKEY_DESERT_OF_GOLGONDA", "Second Stratum: Sand Sea of Golgonda", "desert of golgonda"),
    ("MANUELA_THIRD_STRATUM", "Third Stratum: Magmatic Caves", "third stratum (deepest part)"),
    ("CASSIAN_FOURTH_STRATUM", "Fourth Stratum: Azure Rainforest", "fourth stratum (5)"),
    ("MATHILDA_FIFTH_STRATUM", "Fifth Stratum: Abyssal Shrine", "fifth stratum b4f"),
    ("KITT_SIXTH_STRATUM", "Sixth Stratum: Frozen Grounds", "sixth stratum (west)"),
    ("GUTRUNE_SEVENTH_STRATUM", "Seventh Stratum: Porcelain Forest", "seventh stratum b4f"),
    ("PROGENITOR_ABYSSAL_PALACE", "Eighth Stratum: Cyclopean Haunt", "abyssal palace"),
]

EV_STATS = [
    (r"hp", "hp"), (r"(?:sp\.?\s*atk|atk\.?\s*sp)\.?", "sa"), (r"(?:sp\.?\s*def|def\.?\s*sp)\.?", "sd"),
    (r"atk", "at"), (r"def", "df"), (r"speed", "sp"),
]


def parse_evs(text: str) -> dict[str, int] | None:
    """"252 Atk/252 Speed", "24 EVS in all stats" or "252 HP, 126 Def" -> EV table."""
    text = clean(text).lower()
    m = re.match(r"(\d+) evs in all stats", text)
    if m:
        return {k: int(m.group(1)) for k in ("hp", "at", "df", "sa", "sd", "sp")}
    evs: dict[str, int] = {}
    for part in re.split(r"[/,]", text):
        m = re.match(r"\s*(\d+)\s*(.+?)\s*$", part)
        if not m:
            continue
        key = next((k for pattern, k in EV_STATS if re.fullmatch(pattern, m.group(2))), None)
        if key is None:
            raise ValueError(f"unknown stat in EVs {text!r}")
        evs[key] = int(m.group(1))
    return evs or None


def value_or_none(text: str) -> str | None:
    return None if text in ("", "/", "-", "Random") else text


def parse_member(ws, r: int, c: int, last: int) -> dict:
    """The Pokémon named at (r, c); its details run down to row ``last``."""
    fields: dict[str, str] = {}
    evs, ability, moves = "", None, []
    row = r + 1
    while row <= last:
        text = clean(ws.cell(row, c).value)
        if text.endswith(":"):
            fields[text[:-1].lower()] = clean(ws.cell(row, c + 1).value)
        elif text == "EVS":
            following = [clean(ws.cell(row + i, c).value) for i in (1, 2)]
            evs = ", ".join(t for t in following if re.match(r"\d", t))
        elif text == "ABILITY":
            ability = value_or_none(clean(ws.cell(row + 1, c).value))
        elif text == "MOVES":
            moves = [clean(ws.cell(row + i, c).value) for i in range(1, 5)]
        row += 1
    name = bare_name(clean(ws.cell(r, c).value))
    item = value_or_none(fields.get("item", ""))
    return {
        "name": NAME_ALIASES.get(name, name).replace("(B.B.)", "(Battle Bond)").replace("(B.B)", "(Battle Bond)"),
        "lookup_name": slug_for(name),
        "level": int(float(fields["level"])),
        "types": [TYPE_ALIASES.get(t, t) for t in fields["type"].lower().replace(" ", "").split("/")],
        "ability": ABILITY_ALIASES.get(ability, ability),
        "item": ITEM_ALIASES.get(item, item),
        "nature": value_or_none(fields.get("nature", "")),
        "moves": [MOVE_ALIASES.get(m, m) for m in moves if value_or_none(m)],
        "ivs": PERFECT_IVS,
        "evs": parse_evs(evs),
        "tera_type": None,
    }


def member_columns(ws, r: int, first_col: int, last_col: int) -> list[int]:
    """Columns of row ``r`` with a Pokémon name: a "Level:" label sits just below."""
    return [c for c in range(first_col, last_col + 1)
            if clean(ws.cell(r, c).value)
            and any(clean(ws.cell(r + i, c).value) == "Level:" for i in (1, 2))]


def parse_fights(ws) -> list[tuple[str, list[dict]]]:
    """(title, team) of every fight on a tab, top to bottom, left to right."""
    titles = [(r, c) for r in range(1, ws.max_row + 1) for c in range(1, ws.max_column + 1)
              if " - " in clean(ws.cell(r, c).value) and member_columns(ws, r + 2, c, c)]
    rows = sorted({r for r, _ in titles})
    out = []
    for r, c in titles:
        below = [x for x in rows if x > r]
        last = below[0] - 1 if below else ws.max_row
        right = [x for row, x in titles if row == r and x > c]
        last_col = right[0] - 1 if right else ws.max_column
        out.append((clean(ws.cell(r, c).value),
                    [parse_member(ws, r + 2, x, last) for x in member_columns(ws, r + 2, c, last_col)]))
    return out


def smart_title(text: str) -> str:
    text = re.sub(r"[^\W\d_]+", lambda m: m.group().capitalize(), text)
    return text.replace("'S", "'s").replace(" Of The ", " of the ").replace(" Of ", " of ")


def trainer(title: str, team: list[dict], *, trainer_class: str, postgame: bool = False,
            optional: bool = False, double: bool = True) -> dict:
    who, place = (clean(p) for p in title.split(" - ", 1))
    role = re.search(r"\((.+?)\)", who)
    name = clean(re.sub(r"\(.+?\)", "", who))
    place_key = place.lower()
    sidequest = "(sidequest)" in place_key
    if role and role.group(1).lower() == "captain":
        trainer_class = "Captain"
    plain_place = clean(re.sub(r"\((?:sidequest|end|silva's lab)\)", "", place, flags=re.I))
    ident = re.sub(r"[^A-Z0-9]+", "_", f"ODYSSEY_{name}_{plain_place}".upper().replace("É", "E")).strip("_")
    label = role.group(1).title() if role and trainer_class != "Captain" else ("Sidequest" if sidequest else None)
    return {
        "id": ident,
        "trainer_name": (f"Captain {smart_title(name)}" if trainer_class == "Captain" else smart_title(name)),
        "trainer_class": trainer_class,
        "sprite": "",
        "location": smart_title(clean(re.sub(r"\((?:sidequest|end)\)", "", place, flags=re.I))),
        "location_key": LOCATIONS[place_key],
        "is_double_battle": double and len(team) > 1,
        "starter_filter": None,
        "fight_label": label,
        "is_post_game": postgame,
        "is_rematch": False,
        "optional": optional or sidequest,
        "pokemon": team,
    }


def importance(t: dict, stratum_ids: set[str]) -> str:
    """What kind of fight the workbook says this is (the tag on the trainer card)."""
    if t["id"] in stratum_ids:
        return "stratum_boss"
    by_class = {"Final Boss": "final_boss", "Lord of the Sea": "lord_of_the_sea", "Sea Boss": "sea_boss"}
    if t["trainer_class"] in by_class:
        return by_class[t["trainer_class"]]
    if t["is_post_game"]:
        return "post_game"
    return "sidequest" if t["optional"] else "story_boss"


def number_repeats(trainers: list[dict]) -> None:
    """Give the second fight of a person in one place its own id."""
    seen: dict[str, int] = {}
    for t in trainers:
        n = seen[t["id"]] = seen.get(t["id"], 0) + 1
        if n > 1:
            t["id"] += f"_{n}"


def abyssal_god(ws) -> list[dict]:
    """The last boss, once per number of tentacles beaten before the fight."""
    out = []
    for title, team in parse_fights(ws):
        beaten = re.search(r"(\d+)$", title)
        if not title.startswith("ABYSSAL GOD") or not beaten:
            continue
        n = int(beaten.group(1))
        fight = trainer("ABYSSAL GOD - ABYSSAL PALACE", team, trainer_class="Final Boss", postgame=True)
        plural = "" if n == 1 else "s"
        fight.update(id=f"ODYSSEY_ABYSSAL_GOD_{n}", location="Claret Hollows", location_key="claret hollows",
                     trainer_name=f"Abyssal God ({n} Tentacle{plural} Beaten)",
                     fight_label=f"{n} Tentacle{plural} Beaten")
        out.append(fight)
    return out


def build(wb) -> list[dict]:
    main = [trainer(t, team, trainer_class="Boss") for t, team in parse_fights(wb["Bosses (Hard Mode)"])]
    number_repeats(main)
    for t, team in parse_fights(wb["Sea Bosses"]):
        fight = trainer(t, team, trainer_class="Sea Boss")
        main.insert(next(i for i, x in enumerate(main) if x["id"] == AFTER[fight["id"]]) + 1, fight)
    lords = [trainer(t, team, trainer_class="Lord of the Sea", optional=True)
             for t, team in parse_fights(wb["Lords of the sea"])]
    post = [trainer(t, team, trainer_class="Boss", postgame=True)
            for t, team in parse_fights(wb["Bosses (Hard Mode) - Postgame"])]
    everyone = main + lords + post + abyssal_god(wb["Abyssal God - Bossfight guide"])
    for i, t in enumerate(everyone, 1):
        t["battle_order"] = i
        t["importance"] = importance(t, {f"ODYSSEY_{ident}" for ident, _, _ in STRATA})
    return everyone


def captains(trainers: list[dict]) -> list[tuple[dict, str, str]]:
    by_id = {t["id"]: t for t in trainers}
    return [(by_id[f"ODYSSEY_{ident}"], title, place) for ident, title, place in STRATA]


def level_caps(wb, trainers: list[dict]) -> list[dict]:
    """meta.json level_caps, read from the "Level Caps" tab."""
    ws = wb["Level Caps"]
    caps = {}
    for r in range(1, ws.max_row + 1):
        m = re.match(r"LV\.(\d+)", clean(ws.cell(r, 3).value))
        if m:
            caps[clean(ws.cell(r, 1).value)] = int(m.group(1))
    return [{"boss": t["trainer_name"], "trainer_name": t["trainer_name"], "location": t["location"],
             "battle_order": t["battle_order"], "cap": caps[title]} for t, title, _ in captains(trainers)]


def main() -> None:
    wb = load_workbook("bosses.xlsx")
    trainers = build(wb)
    source = META["sources"]["bosses_level_caps_and_sea_map"]
    write_json("trainers/trainers.json", {"game": META["game"], "source": source, "trainers": trainers})
    write_json("trainers/gyms.json", {
        "game": GAME,
        "notes": "Odyssey has no gyms. Each stratum of the labyrinth ends with a boss and raises the level cap, "
                 "so those eight fights take the gyms' place.",
        "gyms": [{
            "gym_number": i, "location": t["location"], "location_key": place,
            "trainer_name": t["trainer_name"], "leader_trainer_id": t["id"], "badge_name": title,
            "badge_type": None,
        } for i, (t, title, place) in enumerate(captains(trainers), 1)],
    })
    print(f"  {len(trainers)} boss fights")
    if META.get("level_caps") != level_caps(wb, trainers):
        import json
        print("  meta.json level_caps are out of date; they should be:")
        print(json.dumps(level_caps(wb, trainers), indent=4, ensure_ascii=False))


if __name__ == "__main__":
    main()
