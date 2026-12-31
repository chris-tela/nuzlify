"""Build every Radical Red data file from source/ (see README.md for the downloads)."""
from __future__ import annotations

import parse_battle
import parse_locations
import parse_species
import parse_trainers


def main() -> None:
    # parse_battle reads the fights parse_trainers writes.
    for step in (parse_species, parse_locations, parse_trainers, parse_battle):
        step.main()


if __name__ == "__main__":
    main()
