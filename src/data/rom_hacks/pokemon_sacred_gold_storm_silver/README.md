# Pokemon Sacred Gold / Storm Silver dataset

Data for Pokémon Sacred Gold and Storm Silver v1.05 by Drayano, a harder
HeartGold / SoulSilver where every species up to Gen 4 can be caught.

| Path | Contents |
|---|---|
| `meta.json`, `battle.json` | Public. `battle.json` has the moves with a new power or type; the damage calculator reads it |
| `source/` | The downloaded sources (not in git) |
| `locations/`, `trainers/`, `species/` | Generated (not in git) |
| `parsers/` | Scripts that produce the above |

## Regenerating

Download the sources linked in `meta.json` into `source/`:

| Link in `meta.json` | Save as |
|---|---|
| `species_moves_and_encounters` | `overrides.js` |
| `trainers` (File > Download > Microsoft Excel) | `trainers.xlsx` |

`encounters_pdf` and `special_events` are prose. What the data needs from them is
transcribed in `parse_locations.py` and `parse_specials.py`.

Then, from the repository root (the parsers need `openpyxl`):

```bash
python src/data/rom_hacks/pokemon_sacred_gold_storm_silver/parsers/parse_all.py
python scripts/validate_romhack.py src/data/rom_hacks/pokemon_sacred_gold_storm_silver
python src/backend/populate_romhack.py pokemon_sacred_gold_storm_silver
```

## Which source wins

Dynamic Dex is a dump of the Sacred Gold ROM, Complete version. Drayano's PDF
was written by hand. Where their encounter tables disagree, the data uses the
dump. The PDF supplies the floors, the swarms and what Storm Silver changes:
levels in the Bell Tower and on Whirl Islands B3F, two swarms (Route 35,
Mt. Mortar) and two sounds (National Park, Route 8).

Tables that list different Pokémon (PDF, then dump):

| Place | PDF | Dump |
|---|---|---|
| Route 31, Super Rod | Tentacruel, Feebas, Slowbro | Poliwag, Magikarp |
| Dark Cave (Violet side), Surf | Shellos, Wooper, Gastrodon | Magikarp |
| Dark Cave (Violet side), Rock Smash 10% | Nosepass | Geodude |
| Union Cave B2F, Super Rod | Gyarados, Seaking, Whiscash | Krabby, Corsola, Kingler |
| Route 40, Super Rod | Finneon, Corsola, Lumineon | Krabby, Corsola, Kingler |
| Route 47, Surf 1% | none | Staryu |
| Route 48, night 20% | Houndour | Farfetch'd |
| Route 44, night | Dustox, Venomoth, Snover | Beautifly, Skiploom, Cherrim |
| Route 44, Super Rod 30% | Remoraid | Poliwag |
| Route 27, night 10% | Quagsire | Dodrio |
| Victory Road 3F, Rock Smash | Graveler, Nosepass | Geodude, Graveler |
| Vermilion City, Rock Smash 90% | Krabby | Diglett |
| Route 11, 10% | Luxio | more Hypno |
| Route 15, 10% | Ditto | Chansey |
| Viridian Forest, night 5% | more Parasect | Weepinbell |
| Route 28, Super Rod | Poliwhirl, Luvdisc, Gyarados | Poliwag, Magikarp |
| Mt. Silver, snowy area, night | Noctowl | Medicham |
| Mt. Silver, mountainside, day 5% | nothing (adds to 95%) | Vibrava |
| Route 6, sounds | Hippowdon, Dunsparce | Linoone, Whismur, Bidoof, Buizel |
| Route 38, swarm | Farfetch'd | Electabuzz |

The swarm slot is the exception: the data follows the PDF, because the dump
fills that slot with an ordinary Pokémon in places that have no swarm.

## What the data does and doesn't have

* **Important fights only.** We have no list of the regular trainers' teams, and
  the Trainers page says so (`trainer_notes`). Five of Silver's fights
  (Cherrygrove, Azalea, Burned Tower, Indigo Plateau, Cerulean Cave) have species
  and levels, but no moves, abilities or items. Natures, IVs and EVs aren't
  documented either; stats assume a neutral nature.
* **Order of the fights** isn't in the sheet. It follows HeartGold's story and
  the levels.
* **Not covered:** Headbutt trees (the PDF leaves them out), the Safari Zone (the
  dump has filler there) and the Bug-Catching Contest (unchanged, says the PDF).
* **Special encounters** give no level where the guide gives none. Drayano's older
  encounter page has Storm Silver's Ho-Oh at Lv. 75; the v1.05 guide says only the
  first bird changed, so the data has 70.
* **Classic** keeps the official types, abilities and base stats. The changed
  moves apply to both versions: Drayano's patching guide says Classic has every
  change except the ones made to Pokémon themselves. The trainer sheet's
  abilities match Complete.

## Conventions

* The guide's guaranteed encounters (`guaranteed/sacred-gold-storm-silver.ts`) only
  list lines whose final evolution has a base stat total of 480 or more in Complete.
* Game slugs `sacred-gold` and `storm-silver`. A maintainer assigns the ids.
* Mechanics generation is **4**: no Fairy type.
* "Meridian Sound" and "Pastoral Sound" are the Hoenn and Sinnoh Sound, and are
  stored as `radio-hoenn` and `radio-sinnoh`.
* `starter_filter` is the player's starter. The sheet labels Silver's teams by
  Silver's own.

## Credits

The hack and its documentation are by **Drayano**. The ROM data is from
[Dynamic Dex](https://ddex-chi.vercel.app/), and the teams are from the community
spreadsheet linked in `meta.json`.
