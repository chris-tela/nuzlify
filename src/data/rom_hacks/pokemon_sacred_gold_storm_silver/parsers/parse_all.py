"""Rebuild every Sacred Gold / Storm Silver data file from source/.

Usage (repository root):
    python src/data/rom_hacks/pokemon_sacred_gold_storm_silver/parsers/parse_all.py
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import parse_battle  # noqa: E402
import parse_locations  # noqa: E402
import parse_specials  # noqa: E402
import parse_species  # noqa: E402
import parse_trainers  # noqa: E402

if __name__ == "__main__":
    for step in (parse_battle, parse_species, parse_locations, parse_specials, parse_trainers):
        step.main()
