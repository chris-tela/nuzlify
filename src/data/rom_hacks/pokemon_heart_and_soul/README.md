# Pokemon Heart & Soul dataset

Data for the GBA rom hack [Pokemon Heart & Soul](https://github.com/PokemonHnS-Development/pokehns-expansion)
(v2.0, a Gold/Silver remake on the pokeemerald-expansion engine), in the shape
the tracker stores for the mainline games.

| Directory    | Contents |
|--------------|----------|
| `source/`    | Inputs copied out of the game repository by `parsers/extract_repo_data.py` |
| `locations/` | Walkthrough order, wild encounter tables, and gift/static/trade encounters |
| `trainers/`  | Every reachable trainer with full teams, and the 16 gyms |
| `parsers/`   | The scripts that produce the above |

Everything in `locations/` and `trainers/` is generated. Edit the parsers (or
`locations/LOCATIONS_ORDERED.py` and `trainers/gyms.json`, which are written by
hand) and re-run the pipeline rather than editing the JSON.

## Sources

* Encounter tables and trainer teams: the game's own `src/data/wild_encounters.json`
  and `src/data/trainers_hns.party`.
* Trainer locations: the map scripts (`data/maps/*_hns/scripts.inc`) and the
  phone rematch table in `src/battle_setup.c`. The documentation site lists
  major battles only, so this is the one thing that needs the repository.
* Walkthrough order and gift/static Pokemon: the
  [player documentation](https://pokemonhns-development.github.io/pokehns-expansion-documentation/index.html).
* Trainer sprites: the game's `graphics/trainers/front_pics`.

The wild tables are cross-checked against the documentation's encounters page
(`--docs-json`), which is generated from the same ROM data by an independent
tool; the parser refuses to write output if the two disagree.

## Regenerating

```
cd src/data/rom_hacks/pokemon_heart_and_soul
python parsers/extract_repo_data.py --repo <pokehns-expansion checkout>
python locations/LOCATIONS_ORDERED.py
python parsers/parse_wild_encounters.py [--docs-json <scraped encounters.html>]
python parsers/parse_special_encounters.py
python parsers/parse_trainers.py
python parsers/extract_sprites.py --repo <checkout> --title-art <title.png>
cd ../../../backend && python populate_heart_and_soul.py
```

A maintainer copies the loaded rows to production with a migration script
kept in the private data repository.

## Conventions

* Game slug `heart-and-soul`; generation 11 / region 12 / version 101 (Unbound
  is 10 / 11 / 100).
* Route names are lowercase with spaces (`route 29`, `union cave b1f`); floors
  derive from their area (`union cave`).
* Day/night rates are stored under `time-day` / `time-night` only where they
  differ; the game falls back to the day table at night otherwise.
* The rock-smash table also feeds headbutt trees, so those Pokemon carry both
  methods.
* Kanto gyms are numbered in the walkthrough's order because the tracker
  records badges sequentially.
* Trainer definitions nothing in the game references are dropped
  (`dropped_unreferenced` in `trainers/trainers.json`).
