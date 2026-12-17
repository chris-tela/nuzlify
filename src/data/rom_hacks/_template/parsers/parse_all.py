"""Build this hack's data files from its sources.

Copy the _template folder to src/data/rom_hacks/pokemon_<your_hack>/, then
replace the TODOs. When it works:

    python parsers/parse_all.py
    python ../../../../scripts/validate_romhack.py .

writes, and then checks:

    trainers/trainers.json             every trainer battle, in the order you meet them
    trainers/gyms.json                 the gym leaders, pointing at their battle in trainers.json
    locations/locations_ordered.json   every place, in walkthrough order
    locations/location_encounters.json wild Pokémon per place
    locations/special_encounters.json  gifts, trades and static encounters (optional)

The formats are in src/data/rom_hacks/schema/ and small examples are in
examples/. Load the output into your local database to see the hack in the app:

    python src/backend/populate_romhack.py src/data/rom_hacks/pokemon_<your_hack>

Those output folders are gitignored on purpose: commit the parsers, meta.json
and README.md, and a maintainer runs the parsers to load production.

Keep source files you download (spreadsheets, text dumps) in source/, which is
also gitignored, and put their links in meta.json "sources" so a maintainer
can fetch the same files.
"""
from __future__ import annotations

import json
from pathlib import Path

HACK_DIR = Path(__file__).resolve().parents[1]
META = json.loads((HACK_DIR / "meta.json").read_text(encoding="utf-8"))
SOURCE_DIR = HACK_DIR / "source"


def write_json(rel: str, data: dict) -> None:
    path = HACK_DIR / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {rel}")


def parse_locations() -> list[dict]:
    """Return [{"order": 1, "name": "littleroot town", "category": "town"}, ...]."""
    raise NotImplementedError("TODO: read the walkthrough order from your source")


def parse_encounters() -> list[dict]:
    """Return route entries shaped like examples/locations/location_encounters.json."""
    raise NotImplementedError("TODO: read wild encounters from your source")


def parse_trainers() -> list[dict]:
    """Return trainer entries shaped like examples/trainers/trainers.json."""
    raise NotImplementedError("TODO: read trainer battles from your source")


def parse_gyms(trainers: list[dict]) -> list[dict]:
    """Return gym entries; leader_trainer_id must be an id from trainers."""
    raise NotImplementedError("TODO: list the gym leaders")


def main() -> None:
    game = META["slug"]
    source = META.get("sources", {}).get("documentation", "")

    locations = parse_locations()
    write_json("locations/locations_ordered.json", {
        "game": META["game"], "source": source,
        "total_locations": len(locations), "locations": locations,
    })
    write_json("locations/location_encounters.json", {
        "game": game, "source": source, "routes": parse_encounters(),
    })
    trainers = parse_trainers()
    write_json("trainers/trainers.json", {"game": game, "source": source, "trainers": trainers})
    write_json("trainers/gyms.json", {"game": game, "notes": "", "gyms": parse_gyms(trainers)})


if __name__ == "__main__":
    main()
