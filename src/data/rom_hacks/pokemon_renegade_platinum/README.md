# Pokemon Renegade Platinum dataset

Data for [Pokémon Renegade Platinum v1.3.0](https://pastebin.com/u/RenegadePlatinum)
(Drayano, Platinum ROM hack) in the shape the tracker stores for the mainline games.

Classic vs Complete is a **species overlay**, not duplicated trainer rows.

| Directory    | Contents |
|--------------|----------|
| `source/`    | Cached Drayano pastebins |
| `locations/` | Walkthrough order, wild tables, gifts/statics |
| `trainers/`  | SPLIT-tab trainer cards and the eight gyms |
| `species/`   | Complete-mode COM-CLA overlay |
| `parsers/`   | Scripts that produce the above |

## Regenerating

```
cd src/data/rom_hacks/pokemon_renegade_platinum
set RENPLAT_XLSX=path\to\renplat.xlsx
python parsers/parse_wild_encounters.py
python parsers/parse_special_encounters.py
python parsers/parse_trainers.py
python parsers/parse_overlay.py
cd ../../../backend && python populate_renegade_platinum.py
```

A maintainer copies the loaded rows to production with a migration script kept in the private data repository.

## Conventions

* Game slug `renegade-platinum`; generation 12 / region 13 / version 102.
* Mechanics generation is **7** (USUM). Complete overlay sits in front of that.
* Route names are lowercase with spaces (`route 201`, `oreburgh mine 1f`).
* Multi-floor dungeons follow Platinum: `locations_ordered` lists the parent (`oreburgh mine`); floors are Route rows with `derives_from` set.
* Time rates use `time-morning` / `time-day` / `time-night` when they differ; identical M/D/N collapse to `default`.
* Radar is a special walk method (`special_condition: radar`).
* Gym badge art is reused from Platinum.
