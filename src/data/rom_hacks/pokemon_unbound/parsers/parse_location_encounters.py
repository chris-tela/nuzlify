"""
Parse Pokémon Unbound Location Guide v2.1.1.1.xlsx into DB-ready JSON.

Sheets parsed:
  - "Grass & Cave Encounters": 41 locations as column headers, pokemon listed vertically
  - "Surfing, Fishing, Rock Smash": sections for Surfing, Old/Good/Super Rod, Rock Smash

Encounter types detected via cell formatting:
  Font FFFF9900 (orange) = Daytime only
  Font FF9900FF (purple) = Nighttime only
  Font FFFF0000 (red)    = Swarm encounter
  Fill FFC00000           = Swarm section header
  Fill FF674EA7           = Special Encounter section header
  Default/black font      = Normal encounter
"""

import json
import os
import sys

import openpyxl

LOCATION_NAME_MAP = {
    "Route 9 + Autl Woods": "Route 9",
    "Ice Hole": "Icy Hole",
    "Thundercap Mt.": "Thundercap Mountain",
    "Cinder Volcano ": "Cinder Volcano",
    "KBT Expressway ": "KBT Expressway",
    "Frost Mountain ": "Frost Mountain",
    "Ruins of Void ": "Ruins of Void",
    "Great Desert ": "Great Desert",
    "Tomb of Borrius ": "Tomb of Borrius",
    "Magnolia Fields ": "Magnolia Fields",
    "Cube Corp.": "Cube Space",
}

FONT_COLOR_MAP = {
    "FFFF9900": "daytime",
    "FF9900FF": "nighttime",
    "FFFF0000": "swarm",
}

SECTION_FILL_MAP = {
    "FF4A86E8": "old_rod",
    "FF1155CC": "good_rod",
    "FF1C4587": "super_rod",
    "FF803600": "rock_smash",
    "FFFF9900": "fishing",
    "FF0C5ADB": "underwater",
    "FF674EA7": "special",
    "FF6AA84F": "sub_area",
    "FF999999": "location_header",
}

GRASS_SUBAREA_FILL = "FF38761D"
SWARM_FILL = "FFC00000"
SPECIAL_FILL = "FF674EA7"
COSMETIC_FILLS = {"FFE8E7FC", "FFF2F2F2", "00000000"}

SKIP_VALUES = {
    "X", "x", "Special Encounter", "Fishing", "Surfing",
    "Old Rod", "Good Rod", "Super Rod", "Rock Smash", "Underwater",
}

METADATA_KEYWORDS = [
    "location guide", "current game version", "credits to",
    "other useful guides", "color:", "encounter:", "- sevenk",
    "- skeli789", "=hyperlink", "discord.gg", "bit.ly",
]


def normalize_location(raw_name):
    name = raw_name.strip()
    if name in LOCATION_NAME_MAP:
        return LOCATION_NAME_MAP[name]
    return name


def get_encounter_type(cell):
    font = cell.font
    if font and font.color:
        rgb = getattr(font.color, "rgb", None)
        if rgb in FONT_COLOR_MAP:
            return FONT_COLOR_MAP[rgb]
    return "normal"


def get_fill_rgb(cell):
    fill = cell.fill
    if fill and fill.fgColor:
        return getattr(fill.fgColor, "rgb", None)
    return None


def is_section_header(cell):
    fill_rgb = get_fill_rgb(cell)
    if fill_rgb == "FFC00000":
        return "swarm"
    if fill_rgb == "FF674EA7":
        return "special"
    return None


def parse_grass_cave(ws):
    """Parse 'Grass & Cave Encounters' sheet."""
    encounters = {}
    rows = list(ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=ws.max_column, values_only=False))

    if not rows:
        return encounters

    header_row = rows[0]
    location_columns = []
    for col_idx in range(0, len(header_row), 2):
        cell = header_row[col_idx]
        if cell.value:
            loc_name = normalize_location(str(cell.value))
            location_columns.append((col_idx, loc_name))

    for col_idx, loc_name in location_columns:
        pokemon_list = []
        current_section = "normal"

        for row_idx in range(1, len(rows)):
            cell = rows[row_idx][col_idx] if col_idx < len(rows[row_idx]) else None
            if cell is None or cell.value is None:
                continue

            val = str(cell.value).strip()
            if not val:
                continue

            fill_rgb = get_fill_rgb(cell)
            if fill_rgb == GRASS_SUBAREA_FILL:
                continue

            section = is_section_header(cell)
            if section:
                current_section = section
                continue

            if val in SKIP_VALUES:
                continue
            if any(kw in val.lower() for kw in METADATA_KEYWORDS):
                continue

            enc_type = get_encounter_type(cell)
            if enc_type == "normal" and current_section == "swarm":
                enc_type = "swarm"
            elif enc_type == "normal" and current_section == "special":
                enc_type = "special"

            pokemon_list.append({
                "pokemon_name": val,
                "level": None,
                "encounter_type": enc_type,
                "encounter_method": "grass_cave",
            })

        if pokemon_list:
            if loc_name not in encounters:
                encounters[loc_name] = []
            encounters[loc_name].extend(pokemon_list)

    return encounters


def parse_surfing_fishing(ws):
    """Parse 'Surfing, Fishing, Rock Smash' sheet.

    Each column is processed independently: section markers (Old Rod, Good Rod,
    Super Rod, Rock Smash, Underwater, Special Encounter) are detected per-cell
    via fill color. Sub-area headers (green fill FF6AA84F) are skipped.
    """
    encounters = {}
    rows = list(ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=ws.max_column, values_only=False))

    if not rows:
        return encounters

    header_row_idx = 2
    if header_row_idx >= len(rows):
        return encounters

    header_row = rows[header_row_idx]
    location_columns = []
    for col_idx in range(0, len(header_row), 2):
        cell = header_row[col_idx]
        if cell.value:
            loc_name = normalize_location(str(cell.value))
            location_columns.append((col_idx, loc_name))

    for col_idx, loc_name in location_columns:
        pokemon_list = []
        current_method = "surfing"
        in_special = False

        for row_idx in range(header_row_idx + 1, len(rows)):
            cell = rows[row_idx][col_idx] if col_idx < len(rows[row_idx]) else None
            if cell is None or cell.value is None:
                continue

            val = str(cell.value).strip()
            if not val:
                continue

            fill_rgb = get_fill_rgb(cell)
            section = SECTION_FILL_MAP.get(fill_rgb)

            if section == "sub_area":
                continue
            if section == "location_header":
                continue
            if section in ("old_rod", "good_rod", "super_rod", "rock_smash", "underwater"):
                current_method = section
                in_special = False
                continue
            if section == "fishing":
                current_method = "fishing"
                in_special = False
                continue
            if section == "special":
                in_special = True
                continue

            if val in SKIP_VALUES:
                continue
            if any(kw in val.lower() for kw in METADATA_KEYWORDS):
                continue

            enc_type = get_encounter_type(cell)
            if in_special:
                enc_type = "special"

            pokemon_list.append({
                "pokemon_name": val,
                "level": None,
                "encounter_type": enc_type,
                "encounter_method": current_method,
            })

        if pokemon_list:
            encounters.setdefault(loc_name, []).extend(pokemon_list)

    return encounters


def main():
    hack_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    repo_root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(hack_dir))))

    xlsx_path = os.path.join(repo_root, "Pokémon Unbound Location Guide v2.1.1.1.xlsx")
    if not os.path.exists(xlsx_path):
        print(f"File not found: {xlsx_path}", file=sys.stderr)
        sys.exit(1)

    locations_json_path = os.path.join(hack_dir, "locations", "locations_ordered.json")
    with open(locations_json_path, "r", encoding="utf-8") as f:
        locations_data = json.load(f)
    ordered_names = {loc["name"] for loc in locations_data["locations"]}

    wb = openpyxl.load_workbook(xlsx_path)

    print("Parsing Grass & Cave Encounters...", file=sys.stderr)
    grass_encounters = parse_grass_cave(wb["Grass & Cave Encounters"])
    print(f"  {len(grass_encounters)} locations, {sum(len(v) for v in grass_encounters.values())} pokemon", file=sys.stderr)

    print("Parsing Surfing, Fishing, Rock Smash...", file=sys.stderr)
    water_encounters = parse_surfing_fishing(wb["Surfing, Fishing, Rock Smash"])
    print(f"  {len(water_encounters)} locations, {sum(len(v) for v in water_encounters.values())} pokemon", file=sys.stderr)

    wb.close()

    all_encounters = {}
    for loc, pokes in grass_encounters.items():
        all_encounters.setdefault(loc, []).extend(pokes)
    for loc, pokes in water_encounters.items():
        all_encounters.setdefault(loc, []).extend(pokes)

    matched = []
    unmatched = []
    for loc_name in sorted(all_encounters.keys()):
        if loc_name in ordered_names:
            matched.append(loc_name)
        else:
            unmatched.append(loc_name)

    print("\nLocation matching:", file=sys.stderr)
    print(f"  Matched to LOCATIONS_ORDERED: {len(matched)}", file=sys.stderr)
    if unmatched:
        print(f"  NOT in LOCATIONS_ORDERED: {unmatched}", file=sys.stderr)

    locations_without_encounters = ordered_names - set(all_encounters.keys())
    if locations_without_encounters:
        print(f"  LOCATIONS_ORDERED without encounters: {sorted(locations_without_encounters)}", file=sys.stderr)

    encounter_type_counts = {}
    for loc, pokes in all_encounters.items():
        for p in pokes:
            et = p["encounter_type"]
            encounter_type_counts[et] = encounter_type_counts.get(et, 0) + 1
    print(f"\nEncounter type breakdown: {encounter_type_counts}", file=sys.stderr)

    method_counts = {}
    for loc, pokes in all_encounters.items():
        for p in pokes:
            m = p["encounter_method"]
            method_counts[m] = method_counts.get(m, 0) + 1
    print(f"Encounter method breakdown: {method_counts}", file=sys.stderr)

    output = {
        "game": "Pokemon Unbound",
        "version": "2.1.1.1",
        "source_file": "Pokémon Unbound Location Guide v2.1.1.1.xlsx",
        "locations": [],
    }

    order_map = {loc["name"]: loc["order"] for loc in locations_data["locations"]}
    for loc_name in sorted(all_encounters.keys(), key=lambda n: order_map.get(n, 999)):
        output["locations"].append({
            "name": loc_name,
            "order": order_map.get(loc_name),
            "encounters": all_encounters[loc_name],
        })

    out_dir = os.path.join(hack_dir, "locations")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, "location_encounters.json")

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(output, f, indent=2, ensure_ascii=False)

    total_pokemon = sum(len(loc["encounters"]) for loc in output["locations"])
    print(f"\nWrote {len(output['locations'])} locations ({total_pokemon} encounters) to {out_path}", file=sys.stderr)


if __name__ == "__main__":
    main()
