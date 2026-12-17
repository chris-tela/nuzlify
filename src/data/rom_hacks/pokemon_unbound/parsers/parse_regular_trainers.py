"""
Parse Pokémon Unbound Regular Trainers xlsx into DB-ready JSON.

Each sheet = a location. Each trainer block is 6 rows:
  Row 1: Name        | <trainer_name>
  Row 2: Trainer Items | <item1> <item2> ...
  Row 3: Evolution Lines | (images - not in xlsx export)
  Row 4: Evo Names   | <pokemon1> <pokemon2> ...
  Row 5: Minimum Level | <level1> <level2> ...
  Row 6: Held Item   | <item1> <item2> ...
  Row 7: (blank separator)

Output: JSON with normalized tables for locations, trainers, and trainer_pokemon.
"""

import json
import os
import re
import sys

import openpyxl

SPRITE_CLASS_MAP = {
    "Ace Trainer": "ace_trainer",
    "Aroma Lady": "aroma_lady",
    "Battle Girl": "battle_girl",
    "Beauty": "beauty",
    "Bird Keeper": "bird_keeper",
    "Black Belt": "black_belt",
    "Bug Catcher": "bug_catcher",
    "Bug Cathcer": "bug_catcher",
    "Bug Maniac": "bug_maniac",
    "Burglar": "burglar",
    "Camper": "camper",
    "Collector": "collector",
    "Cyclist": "cyclist",
    "Dragon Tamer": "dragon_tamer",
    "Expert": "expert",
    "Fisherman": "fisherman",
    "Gambler": "gambler",
    "Gamer": "gamer",
    "Gentleman": "gentleman",
    "Guitarist": "guitarist",
    "Hiker": "hiker",
    "Jogger": "jogger",
    "Juggler": "juggler",
    "Kindler": "kindler",
    "Lass": "lass",
    "Medium": "medium",
    "Ninja Boy": "ninja_boy",
    "Nurse": "nurse",
    "Officer": "officer",
    "Painter": "artist",
    "Parasol Lady": "parasol_lady",
    "Picknicker": "picnicker",
    "Picnicker": "picnicker",
    "Poke Maniac": "poke_maniac",
    "Pokefan": "poke_fan",
    "Pokemon Breeder": "pokemon_breeder",
    "Pokemon Ranger": "pokemon_ranger",
    "Psychic": "psychic",
    "Rancher": "rancher",
    "Roughneck": "roughneck",
    "Ruin Maniac": "ruin_maniac",
    "Sailor": "sailor",
    "School Kid": "school_kid",
    "Scientist": "scientist",
    "Skier": "skier",
    "Super Nerd": "super_nerd",
    "Swimmer": "swimmer",
    "Tamer": "tamer",
    "Tuber": "tuber",
    "Twins": "twins",
    "Worker": "worker",
    "Youngster": "youngster",
    "Science Society": "scientist",
    "Shadow": "shadow",
    "Shocker": "shadow",
    "Team Shadow": "shadow",
    "Light of Ruin": "shadow",
    "Team Light of Ruin": "shadow",
    "Black Emboar": "shadow",
    "Black Ferrothorn": "shadow",
    "Black Ferrothon": "shadow",
    "Terror Granbull": "shadow",
}


def extract_trainer_class(raw_name: str) -> str:
    name = raw_name.split("[")[0].strip()
    if " & " in name:
        name = name.split(" & ")[0].strip()
    # Remove parenthetical notes
    name = re.sub(r'\s*\(.*?\)\s*', ' ', name).strip()
    words = name.split()
    if len(words) < 2:
        return name
    # Try longest prefix match against known classes
    for length in range(len(words) - 1, 0, -1):
        candidate = " ".join(words[:length])
        if candidate in SPRITE_CLASS_MAP:
            return candidate
    # Fallback: everything except last word
    return " ".join(words[:-1])


def resolve_sprite(trainer_class: str) -> str | None:
    slug = SPRITE_CLASS_MAP.get(trainer_class)
    if slug is None:
        return None
    return slug


def is_double_battle(raw_name: str) -> bool:
    return "[Double Battle]" in raw_name or " & " in raw_name


def parse_sheet(ws, location: str) -> list[dict]:
    trainers = []
    rows = list(ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=8, values_only=False))

    i = 0
    while i < len(rows):
        row = rows[i]
        if row[0].value == "Name" and len(rows) > i and row[1].value is not None:
            raw_name = str(row[1].value).strip()
            trainer_class = extract_trainer_class(raw_name)
            sprite_slug = resolve_sprite(trainer_class)

            trainer_items = []
            pokemon_list = []
            held_items = []

            # Row i+1: Trainer Items
            if i + 1 < len(rows):
                trainer_items = [
                    str(c.value) for c in rows[i + 1][1:] if c.value is not None
                ]

            # Row i+3: Evo Names (pokemon)
            if i + 3 < len(rows) and rows[i + 3][0].value == "Evo Names":
                pokemon_names = [
                    str(c.value).strip() for c in rows[i + 3][1:] if c.value is not None
                ]
            else:
                pokemon_names = []

            # Row i+4: Minimum Level
            if i + 4 < len(rows) and rows[i + 4][0].value == "Minimum Level":
                levels = [
                    int(c.value) for c in rows[i + 4][1:] if c.value is not None
                ]
            else:
                levels = []

            # Row i+5: Held Item
            if i + 5 < len(rows) and rows[i + 5][0].value == "Held Item":
                held_items = [
                    str(c.value) for c in rows[i + 5][1:] if c.value is not None
                ]

            # Build pokemon entries
            for idx, poke_name in enumerate(pokemon_names):
                entry = {
                    "pokemon_name": poke_name,
                    "level": levels[idx] if idx < len(levels) else None,
                    "held_item": held_items[idx] if idx < len(held_items) else None,
                }
                pokemon_list.append(entry)

            trainer = {
                "trainer_name": raw_name,
                "trainer_class": trainer_class,
                "sprite": sprite_slug,
                "location": location,
                "is_double_battle": is_double_battle(raw_name),
                "trainer_items": trainer_items if trainer_items else None,
                "pokemon": pokemon_list,
            }
            trainers.append(trainer)
            i += 7  # skip past the blank row
        else:
            i += 1

    return trainers


def main():
    hack_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    repo_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(hack_dir))))
    xlsx_path = os.path.join(
        repo_root,
        "Pokémon Unbound 2.1.1.1 Trainers Doc - Regular Trainers [WIP].xlsx",
    )

    if not os.path.exists(xlsx_path):
        print(f"File not found: {xlsx_path}", file=sys.stderr)
        sys.exit(1)

    wb = openpyxl.load_workbook(xlsx_path, data_only=True, read_only=True)

    all_trainers = []
    locations = []

    for sheet_name in wb.sheetnames:
        ws = wb[sheet_name]
        location = sheet_name.strip()
        locations.append({"name": location})
        trainers = parse_sheet(ws, location)
        all_trainers.extend(trainers)
        print(f"  {location}: {len(trainers)} trainers", file=sys.stderr)

    wb.close()

    output = {
        "game": "Pokemon Unbound",
        "version": "2.1.1.1",
        "difficulty": "Regular",
        "trainer_type": "Regular Trainers",
        "locations": locations,
        "trainers": all_trainers,
    }

    out_dir = os.path.join(hack_dir, "trainers")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "regular_trainers.json")

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)

    print(f"\nWrote {len(all_trainers)} trainers across {len(locations)} locations to {out_path}", file=sys.stderr)


if __name__ == "__main__":
    main()
