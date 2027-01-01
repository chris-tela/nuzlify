"""Build battle.json: the hack's type chart, new and reworked moves, and new abilities.

Source: the "Type Chart" and "New Moves & Abilities" tabs of pokedex.xlsx, and
the last boss's two moves in bosses.xlsx. The
file is public (rules, not team data): the damage calculator and the team
synergy pages read it, because no official generation has the Aether type.
"""
from __future__ import annotations

import re

from odyssey_common import clean, load_workbook, sheet_images, write_json

TYPES = ["normal", "fighting", "flying", "poison", "ground", "rock", "bug", "ghost", "steel", "fire",
         "water", "grass", "electric", "psychic", "ice", "dragon", "dark", "aether"]

# The chart is colour coded: rows attack, columns defend.
CHART_COLOURS = {"93C47D": 2, "FFE599": 0.5, "E06666": 0}
CHART_TOP, CHART_LEFT = 3, 3

# MD5 of the type and category pictures on the move cards.
PICTURES = {
    "db7984cc21a9c472f3eac18331cfcc36": "physical", "110a105c8e6c74ba6dbe6b94c6d744af": "special",
    "67f4636950e3976438e906fcfc284395": "status", "705cc39322823c380fec6b32c70b3aa2": "aether",
    "fe7e013edeb39dba3feccd8c605cb398": "psychic", "7e6817ca40fddb63f4036e103a9fd840": "poison",
    "5c42af5ab1f698fc32b563ef5ff6f5f2": "fire", "a651c0dc46ebfea9d065d183bc1a048e": "electric",
    "3c86284e71f1c3dd5bc91c7f617d35da": "ice", "cc6cb7014f75a41bb5c7a8948331e81c": "water",
    "acedc2bd1da3537c3448df74fe7daa98": "normal", "cfe79204eb88db6a604e704a64ebd25a": "grass",
    "0d75b05da75b401a5c3a699c1f2d35e7": "ground", "5db711ef2f272b943272dc026d6d0a18": "fighting",
    "475797df1ad5dc2b0d5ee04a6e3a9533": "rock", "1f57507c9f2a6182825409532c7bd20c": "flying",
    "f4bd1b822aa8df0e28db0134a8eb06cf": "dark", "7e1f45411f5f7a59574bd86ee7ed6363": "steel",
    "411514b790412f660407a76cc2c8021a": "bug", "c8242769605a597389ad5133519bc3e1": "dragon",
    "ccd8a2bd274ac0413aea2c05c3e197da": "ghost",
    # The physical picture again, as saved in bosses.xlsx.
    "f3fc46fe6919116511be6c89c1a544c2": "physical",
}

CARD_COLUMNS = (2, 5, 8, 11, 14, 17)
CARD_ROWS = 9
# Section title (column A) -> what its cards are.
MOVE_SECTIONS = ("NEW MOVES", "AETHER-TYPE MOVES", "BUFFED/REWORKED MOVES")
ABILITY_SECTIONS = ("NEW ABILITIES", "BUFFED ABILITIES")

# Moves whose damage doesn't come from their power, and the official move that
# works the same way.
CALC_AS = {"star-drop": "Night Shade", "sealing-light": "Nature's Madness"}


def slugify(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower().replace("'", "")).strip("-")


def title(name: str) -> str:
    return re.sub(r"[A-Za-z]+", lambda m: m.group().capitalize(), name)


def parse_chart(ws) -> dict[str, dict[str, float]]:
    """attacker -> defender -> multiplier, leaving out the neutral ones."""
    chart: dict[str, dict[str, float]] = {}
    for i, attacker in enumerate(TYPES):
        row = {}
        for j, defender in enumerate(TYPES):
            colour = str(ws.cell(CHART_TOP + i, CHART_LEFT + j).fill.fgColor.rgb)[-6:].upper()
            if colour in CHART_COLOURS:
                row[defender] = CHART_COLOURS[colour]
        chart[attacker] = row
    return chart


def effect_rules(effect: str) -> dict:
    """The parts of an effect text that change the damage dealt."""
    text = effect.lower()
    rules: dict = {}
    m = re.search(r"hits (\d) (?:to (\d) )?times", text)
    if m:
        rules["hits"] = [int(m.group(1)), int(m.group(2) or m.group(1))]
    if "hits both opponents" in text:
        rules["spread"] = True
    m = re.search(r"priority \+(\d)", text)
    if m:
        rules["priority"] = int(m.group(1))
    if "doubles the damage if the target is affected by a status" in text:
        rules["doubles_on_status"] = True
    if "heals by half the damage" in text:
        rules["drain"] = True
    return rules


def number(value) -> int | None:
    return int(value) if isinstance(value, (int, float)) else None


def move_card(name: str, type_: str, category: str, power, accuracy, pp, effect: str) -> dict:
    move = {
        "name": title(name), "type": type_, "category": category,
        "power": None if category == "status" else number(power),
        "accuracy": number(accuracy), "pp": number(pp),
        "effect": "" if effect == "No effect." else effect,
        **effect_rules(effect),
    }
    slug = slugify(name)
    if slug in CALC_AS:
        # Star Drop is filed under status moves but does level-based damage.
        move["calc_as"] = CALC_AS[slug]
        move["category"] = "special"
    return move


def ability_card(name: str, effect: str) -> dict:
    ability: dict = {"name": title(name), "effect": effect}
    m = re.search(r"Boosts (.+?)-type moves by (\d+)%", effect)
    if m:
        ability["boost"] = {"types": [slugify(t) for t in re.split(r" and |, ", m.group(1))],
                            "multiplier": 1 + int(m.group(2)) / 100}
    m = re.search(r"(\w+)-type moves become (\w+) type and get a (\d+)% damage boost", effect)
    if m:
        ability["converts"] = {"from": m.group(1).lower(), "to": m.group(2).lower(),
                               "multiplier": 1 + int(m.group(3)) / 100}
    return ability


def sections(ws) -> list[tuple[str, int, int]]:
    """(title, first row, last row) of each section; titles sit in column A."""
    known = MOVE_SECTIONS + ABILITY_SECTIONS
    starts = [(clean(ws.cell(r, 1).value).upper(), r) for r in range(1, ws.max_row + 1)
              if clean(ws.cell(r, 1).value).upper() in known]
    ends = [r - 1 for _, r in starts[1:]] + [ws.max_row]
    return [(name, start + 2, end) for (name, start), end in zip(starts, ends)]


def read_move(ws, pictures: dict[tuple[int, int], str], r: int, c: int) -> dict:
    """The move card whose name is at (r, c)."""
    name = clean(ws.cell(r, c).value)
    type_ = PICTURES.get(pictures.get((r + 1, c + 1), ""))
    category = PICTURES.get(pictures.get((r + 2, c + 1), ""))
    if type_ is None or category is None:
        raise SystemExit(f"move {name!r}: unknown type or category picture; update PICTURES")
    power, accuracy, pp = (ws.cell(r + i, c + 1).value for i in (3, 4, 5))
    return move_card(name, type_, category, power, accuracy, pp, clean(ws.cell(r + 7, c).value))


def parse_boss_moves(ws, pictures: dict[tuple[int, int], str]) -> dict:
    """The last boss's own two moves: the cards under the parts, with a "Category" row."""
    return {slugify(clean(ws.cell(r, c).value)): read_move(ws, pictures, r, c)
            for r in range(1, ws.max_row) for c in range(1, ws.max_column + 1)
            if clean(ws.cell(r + 2, c).value) == "Category"}


def parse_cards(ws, pictures: dict[tuple[int, int], str]) -> tuple[dict, dict]:
    moves: dict[str, dict] = {}
    abilities: dict[str, dict] = {}
    for section, first, last in sections(ws):
        step = CARD_ROWS if section in MOVE_SECTIONS else 3
        for r in range(first, last + 1, step):
            for c in CARD_COLUMNS:
                name = clean(ws.cell(r, c).value)
                if not name:
                    continue
                if section in ABILITY_SECTIONS:
                    abilities[slugify(name)] = ability_card(name, clean(ws.cell(r + 1, c).value))
                    continue
                moves[slugify(name)] = read_move(ws, pictures, r, c)
    return moves, abilities


def main() -> None:
    wb = load_workbook("pokedex.xlsx")
    tab = "New Moves & Abilities"
    moves, abilities = parse_cards(wb[tab], sheet_images("pokedex.xlsx", tab))
    guide = "Abyssal God - Bossfight guide"
    moves |= parse_boss_moves(load_workbook("bosses.xlsx")[guide], sheet_images("bosses.xlsx", guide))
    chart_tab = next(n for n in wb.sheetnames if "chart" in n.lower())
    write_json("battle.json", {
        "doubles": True,
        "note": "Generated by parsers/parse_battle.py. Aether takes the place of Fairy.",
        "replaces_type": {"fairy": "aether"},
        "type_chart": parse_chart(wb[chart_tab]),
        "moves": dict(sorted(moves.items())),
        "abilities": dict(sorted(abilities.items())),
    })


if __name__ == "__main__":
    main()
