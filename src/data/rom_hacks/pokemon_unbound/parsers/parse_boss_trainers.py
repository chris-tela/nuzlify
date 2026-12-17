"""
Parse Pokémon Unbound Boss Trainer xlsx files (Difficult, Expert, Insane)
into DB-ready JSON.

Targeted sheets: Gym Leaders, Pokemon League, Rival, Team Shadow Bosses,
Team Light Of Ruin Bosses, Mega Trainers.

Each trainer block has:
  Name / Name (event)    | trainer name
  Fight Gimmicks         | gimmick description
  Trainer Items          | items
  Mons                   | (header)
  Pokemon Names          | pokemon1, pokemon2, ...
  Level at Cap           | level1, level2, ...
  Ability                | ability1, ability2, ...
  Held Item              | item1, item2, ...
  Moves                  | move1_1, move2_1, ...  (4 rows of moves)
  Nature                 | nature1, nature2, ...
  HP EVs                 | ev1, ev2, ...
  Attack EVs             | ...
  Defense EVs            | ...
  Special Attack EVs     | ...
  Special Defense EVs    | ...
  Speed EVs              | ...
  (separator row with difficulty tags)

Rival sheet has 3 column groups for starter choice (B-G, I-N, P-U).
Team Shadow/LOR sheets have partner teams in columns I+.
"""

import json
import os
import re
import sys

import openpyxl

SHEETS_TO_PARSE = [
    "Gym Leaders",
    "Pokemon League",
    "Rival",
    "Team Shadow Bosses",
    "Team Light Of Ruin Bosses",
    "Mega Trainers",
]

BOSS_SPRITE_MAP = {
    "Gym Leader": "gym_leader",
    "Elite Four": "elite_four",
    "Champion": "champion",
    "Leader": "gym_leader",
    "Successor": "gym_leader",
    "Mega Trainer": "mega_trainer",
    "Team Shadow Admin": "shadow_admin",
    "Team Shadow Admin Marlon": "shadow_admin",
    "Team Shadow Boss": "shadow_boss",
    "Team Shadow Grunt": "shadow_grunt",
    "Team Light of Ruin Agent": "lor_agent",
    "Team Light of Ruin Admin": "lor_admin",
    "Team Light of Ruin Admin Ivory": "lor_admin",
    "Team Light of Ruin Leader": "lor_leader",
    "Team Light of Ruin Grunt": "lor_grunt",
    "Pokemon Trainer": "pokemon_trainer",
    "Shadow Admin": "shadow_admin",
    "Ex Shadow Admin": "shadow_admin",
    "Ex Shadow Admin Marlon": "shadow_admin",
    "Shadow Warrior": "shadow_warrior",
    "Rival": "rival",
}


# Move names in the trainer docs that neither the moves table nor the damage
# calculator recognises. Leech Fang and Metal Bash are real Unbound-only moves
# and are left alone.
MOVE_CORRECTIONS = {
    "Heatt Wave": "Heat Wave",          # typo
    "Bad Tantrum": "Stomping Tantrum",  # Unbound's in-game name, shortened to fit
}

# The docs write "default moveset" when a trainer's Pokemon keeps the moves the
# engine gives it: the last four level-up moves learned at or below its level,
# oldest pushed out first (GiveBoxMonInitialMoveset). Resolved by hand from the
# level-up learnsets on unboundwiki.com, keyed by (name without [note], level).
DEFAULT_MOVESETS = {
    ("Swinub", 12): ["Mud Sport", "Mud-Slap", "Powder Snow", "Flail"],
    ("Swinub", 18): ["Mud-Slap", "Powder Snow", "Flail", "Icy Wind"],
    ("Gourgeist", 35): ["Trick-or-Treat", "Scary Face", "Worry Seed", "Seed Bomb"],
    ("Alolan Raticate", 36): ["Scary Face", "Hyper Fang", "Sucker Punch", "Crunch"],
    ("Floette", 38): ["Spirit Break", "Magical Leaf", "Petal Blizzard", "Dazzling Gleam"],
    ("Ribombee", 38): ["Silver Wind", "Pollen Puff", "Aromatherapy", "Dazzling Gleam"],
    ("Sylveon", 39): ["Swift", "Light Screen", "Draining Kiss", "Misty Terrain"],
}


def resolve_moves(poke_name: str, level: int | None, moves: list[str]) -> list[str]:
    moves = [MOVE_CORRECTIONS.get(m, m) for m in moves]
    if [m.lower() for m in moves] != ["default moveset"]:
        return moves
    key = (poke_name.split("[")[0].strip(), level)
    if key not in DEFAULT_MOVESETS:
        raise SystemExit(
            f"{key} is listed with 'default moveset' but has no entry in "
            "DEFAULT_MOVESETS; resolve it from its level-up learnset.")
    return list(DEFAULT_MOVESETS[key])


def safe_int(val):
    if val is None:
        return None
    try:
        return int(float(val))
    except (ValueError, TypeError):
        return None


def safe_str(val):
    if val is None:
        return None
    return str(val).strip()


def extract_trainer_class(raw_name: str, category: str = None) -> str:
    # Gym leaders use numbered format "1. Mirskle (Grass)"
    if re.match(r"^\d+\.\s", raw_name) or raw_name.startswith("Successor"):
        if category == "Gym Leader":
            return "Gym Leader"
        if category == "Pokemon League":
            return "Elite Four"

    name = raw_name.split("[")[0].strip()
    name = re.sub(r"\s*\(.*?\)\s*", " ", name).strip()
    if " & " in name:
        name = name.split(" & ")[0].strip()
    words = name.split()
    if len(words) < 2:
        return name
    for length in range(len(words) - 1, 0, -1):
        candidate = " ".join(words[:length])
        if candidate in BOSS_SPRITE_MAP:
            return candidate
    return " ".join(words[:-1])


def resolve_sprite(trainer_class: str) -> str | None:
    return BOSS_SPRITE_MAP.get(trainer_class)


def get_cell_values(row, col_start, col_end):
    """Get non-None values from a row within column range (0-indexed)."""
    result = []
    for i in range(col_start, min(col_end, len(row))):
        if row[i].value is not None:
            result.append(row[i].value)
    return result


def parse_pokemon_block(rows, row_idx, col_start, col_end):
    """Parse pokemon data from a trainer block starting at the Pokemon Names row."""
    pokemon_list = []

    names_row = rows[row_idx] if row_idx < len(rows) else None
    level_row = rows[row_idx + 1] if row_idx + 1 < len(rows) else None
    ability_row = rows[row_idx + 2] if row_idx + 2 < len(rows) else None
    held_row = rows[row_idx + 3] if row_idx + 3 < len(rows) else None
    moves_rows = [rows[row_idx + 4 + m] if row_idx + 4 + m < len(rows) else None for m in range(4)]
    nature_row = rows[row_idx + 8] if row_idx + 8 < len(rows) else None

    ev_labels = ["hp", "attack", "defense", "special_attack", "special_defense", "speed"]
    ev_rows = [rows[row_idx + 9 + e] if row_idx + 9 + e < len(rows) else None for e in range(6)]

    if names_row is None:
        return []

    for col in range(col_start, min(col_end, len(names_row))):
        poke_name = safe_str(names_row[col].value)
        if poke_name is None:
            continue

        level = safe_int(level_row[col].value) if level_row and col < len(level_row) else None
        ability = safe_str(ability_row[col].value) if ability_row and col < len(ability_row) else None
        held_item = safe_str(held_row[col].value) if held_row and col < len(held_row) else None

        moves = []
        for mr in moves_rows:
            if mr and col < len(mr) and mr[col].value is not None:
                moves.append(safe_str(mr[col].value))
        moves = resolve_moves(poke_name, level, moves)

        nature = safe_str(nature_row[col].value) if nature_row and col < len(nature_row) else None

        evs = {}
        for e_idx, e_label in enumerate(ev_labels):
            er = ev_rows[e_idx]
            if er and col < len(er) and er[col].value is not None:
                val = safe_int(er[col].value)
                if val and val > 0:
                    evs[e_label] = val

        if level is None and not moves and not ability:
            continue

        pokemon_list.append({
            "pokemon_name": poke_name,
            "level": level,
            "ability": ability,
            "held_item": held_item,
            "moves": moves if moves else None,
            "nature": nature,
            "evs": evs if evs else None,
        })

    return pokemon_list


def parse_standard_sheet(ws, sheet_name: str, category: str):
    """Parse Gym Leaders, Pokemon League, Mega Trainers sheets."""
    trainers = []
    rows = list(ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=ws.max_column, values_only=False))

    i = 0
    while i < len(rows):
        label = safe_str(rows[i][0].value) if rows[i][0].value else None

        if label in ("Name", "Name (event)") and len(rows[i]) > 1 and rows[i][1].value is not None:
            raw_name = safe_str(rows[i][1].value)
            trainer_class = extract_trainer_class(raw_name, category)
            sprite = resolve_sprite(trainer_class)

            fight_gimmicks = None
            trainer_items = None
            location = None
            partner_pokemon = None

            # Scan next rows for data
            j = i + 1
            pokemon_names_row = None

            while j < len(rows) and j < i + 6:
                row_label = safe_str(rows[j][0].value) if rows[j][0].value else None

                if row_label == "Fight Gimmicks":
                    fight_gimmicks = safe_str(rows[j][1].value) if len(rows[j]) > 1 else None
                elif row_label == "Trainer Items":
                    items = [safe_str(c.value) for c in rows[j][1:] if c.value is not None]
                    trainer_items = items if items else None
                elif row_label == "Location":
                    location = safe_str(rows[j][1].value) if len(rows[j]) > 1 else None
                elif row_label == "Location / Event":
                    location = safe_str(rows[j][1].value) if len(rows[j]) > 1 else None
                elif row_label == "Mons":
                    pokemon_names_row = j + 1
                    break
                j += 1

            if pokemon_names_row is None:
                i += 1
                continue

            # Check if Pokemon Names label is present
            pn_label = safe_str(rows[pokemon_names_row][0].value) if pokemon_names_row < len(rows) else None
            if pn_label and "Pokemon" in pn_label and "Name" in pn_label:
                pokemon = parse_pokemon_block(rows, pokemon_names_row, 1, 8)

                # For Team Shadow/LOR, check for partner teams in cols I+ (index 8+)
                if sheet_name in ("Team Shadow Bosses", "Team Light Of Ruin Bosses"):
                    partner_pokemon = parse_pokemon_block(rows, pokemon_names_row, 8, 12)
                    if not partner_pokemon:
                        partner_pokemon = None

                    # Get partner name from row i or i-1
                    partner_name = None
                    for check_row in range(max(0, i - 1), min(i + 2, len(rows))):
                        for col in range(8, min(12, len(rows[check_row]))):
                            val = safe_str(rows[check_row][col].value)
                            if val and "YOUR PARTNER" not in val:
                                partner_name = val
                                break
                        if partner_name:
                            break

                trainer = {
                    "trainer_name": raw_name,
                    "trainer_class": trainer_class,
                    "sprite": sprite,
                    "category": category,
                    "location": location,
                    "fight_gimmicks": fight_gimmicks,
                    "trainer_items": trainer_items,
                    "pokemon": pokemon,
                }

                if partner_pokemon:
                    trainer["partner"] = {
                        "partner_name": partner_name,
                        "pokemon": partner_pokemon,
                    }

                trainers.append(trainer)

            # Skip to next block (19-20 rows per block)
            i = pokemon_names_row + 16
        else:
            i += 1

    return trainers


def parse_rival_sheet(ws):
    """Parse Rival sheet with 3 starter-choice column groups."""
    trainers = []
    rows = list(ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=21, values_only=False))

    # Column groups: Gible path (B-G = 1-6), Beldum path (I-N = 8-13), Larvitar path (P-U = 15-20)
    col_groups = [
        {"col_start": 1, "col_end": 8, "starter": None},
        {"col_start": 8, "col_end": 15, "starter": None},
        {"col_start": 15, "col_end": 21, "starter": None},
    ]

    # Get starter names from row 1
    if rows[0][1].value:
        col_groups[0]["starter"] = safe_str(rows[0][1].value)
    if len(rows[0]) > 8 and rows[0][8].value:
        col_groups[1]["starter"] = safe_str(rows[0][8].value)
    if len(rows[0]) > 15 and rows[0][15].value:
        col_groups[2]["starter"] = safe_str(rows[0][15].value)

    i = 1
    while i < len(rows):
        label = safe_str(rows[i][0].value) if rows[i][0].value else None

        if label == "Location" and len(rows[i]) > 1 and rows[i][1].value is not None:
            location = safe_str(rows[i][1].value)

            trainer_items = None
            j = i + 1
            pokemon_names_row = None

            while j < len(rows) and j < i + 5:
                row_label = safe_str(rows[j][0].value) if rows[j][0].value else None
                if row_label == "Trainer Items":
                    items = [safe_str(c.value) for c in rows[j][1:8] if c.value is not None]
                    trainer_items = items if items else None
                elif row_label == "Mons":
                    pokemon_names_row = j + 1
                    break
                j += 1

            if pokemon_names_row is None:
                i += 1
                continue

            pn_label = safe_str(rows[pokemon_names_row][0].value) if pokemon_names_row < len(rows) else None
            if pn_label and "Pokemon" in pn_label and "Name" in pn_label:
                # Check if level row says "Level at Cap" or "Minimum Level"
                for group in col_groups:
                    pokemon = parse_pokemon_block(
                        rows, pokemon_names_row, group["col_start"], group["col_end"]
                    )

                    if pokemon:
                        trainer = {
                            "trainer_name": "Rival",
                            "trainer_class": "Rival",
                            "sprite": "rival",
                            "category": "Rival",
                            "location": location,
                            "fight_gimmicks": None,
                            "trainer_items": trainer_items,
                            "starter_context": group["starter"],
                            "pokemon": pokemon,
                        }
                        trainers.append(trainer)

            i = pokemon_names_row + 16
        else:
            i += 1

    return trainers


def main():
    hack_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    repo_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(hack_dir))))

    difficulties = ["Difficult", "Expert", "Insane"]

    sheet_to_category = {
        "Gym Leaders": "Gym Leader",
        "Pokemon League": "Pokemon League",
        "Rival": "Rival",
        "Team Shadow Bosses": "Team Shadow",
        "Team Light Of Ruin Bosses": "Team Light of Ruin",
        "Mega Trainers": "Mega Trainer",
    }

    all_results = []

    for difficulty in difficulties:
        xlsx_name = f"Pokémon Unbound 2.1.1.1 Trainers Doc - {difficulty} Bosses [WIP].xlsx"
        xlsx_path = os.path.join(repo_root, xlsx_name)

        if not os.path.exists(xlsx_path):
            print(f"File not found: {xlsx_path}", file=sys.stderr)
            continue

        wb = openpyxl.load_workbook(xlsx_path, data_only=True)
        print(f"\n=== {difficulty} ===", file=sys.stderr)

        for sheet_name in SHEETS_TO_PARSE:
            if sheet_name not in wb.sheetnames:
                print(f"  Sheet '{sheet_name}' not found, skipping", file=sys.stderr)
                continue

            ws = wb[sheet_name]
            category = sheet_to_category[sheet_name]

            if sheet_name == "Rival":
                trainers = parse_rival_sheet(ws)
            else:
                trainers = parse_standard_sheet(ws, sheet_name, category)

            for t in trainers:
                t["difficulty"] = difficulty

            all_results.extend(trainers)
            print(f"  {sheet_name}: {len(trainers)} trainer entries", file=sys.stderr)

        wb.close()

    output = {
        "game": "Pokemon Unbound",
        "version": "2.1.1.1",
        "trainer_type": "Boss Trainers",
        "trainers": all_results,
    }

    out_dir = os.path.join(hack_dir, "trainers")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "boss_trainers.json")

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)

    total = len(all_results)
    total_pokemon = sum(len(t["pokemon"]) for t in all_results)
    print(f"\nWrote {total} trainer entries ({total_pokemon} pokemon) to {out_path}", file=sys.stderr)


if __name__ == "__main__":
    main()
