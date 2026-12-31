# Pokemon Radical Red dataset

Data for Pokémon Radical Red v4.1 by soupercell, a FireRed hack with Pokémon from
every generation, its own stats, abilities, evolutions and moves, and two modes:
**Normal** and **Hardcore**.

| Path | Contents |
|---|---|
| `meta.json`, `battle.json` | Public. `battle.json` has the changed moves and abilities, the Mega Evolutions and the rules of single fights; the damage calculator reads it |
| `source/` | The downloads below (not in git) |
| `locations/`, `trainers/`, `species/` | Generated (not in git) |
| `parsers/` | Scripts that produce the above |

## Sources

[Apecio's docs page](https://apescasio.fr/apecio/docs/) lists the hack's documents
and is the source of truth. The links are in `meta.json` under `sources`. Download
these into `source/` (sheets: File > Download > Microsoft Excel):

| Link in `meta.json` | Save as | Used for |
|---|---|---|
| `dex_data` | `dex.js` | Species, moves, abilities, encounters and every trainer's teams |
| `bosses_hardcore` | `bosses_hardcore.xlsx` | Which fights are bosses, their order and their effects |
| `bosses_normal` | `bosses_normal.xlsx` | The same for Normal |
| `locations` | `locations.xlsx` | Levels of gifts and statics, and the encounters the dex lacks (all of Fuchsia City, water on Route 11 and at the S.S. Anne, Seafoam Islands B4F) |

Then, from the repository root (the parsers need `openpyxl`):

```bash
python src/data/rom_hacks/pokemon_radical_red/parsers/parse_all.py
python scripts/validate_romhack.py src/data/rom_hacks/pokemon_radical_red
python src/backend/populate_romhack.py pokemon_radical_red
```

## Credits

* **soupercell** and the Radical Red team: the hack and its official documents.
* **JwowSquared**: the [Radical Red Pokedex](https://github.com/JwowSquared/Radical-Red-Pokedex) behind `dex.js`.
* **Apecio**: the [docs page](https://apescasio.fr/apecio/docs/) that collects the links.
* **Cover art**: a [fan edit shared on Reddit](https://preview.redd.it/i-edited-three-pokemon-game-covers-as-a-gift-for-the-v0-l93cect1bdne1.png?width=1026&format=png&auto=webp&s=21300dc84ec8195b91b5c68a900e6f9cd926986a). The poster's name still has to be added.

`dex.js` is a script, but it is never run: `rr_common.parse_js` reads it as text.

## Stats, abilities and evolutions that differ from the official games

`species/complete_overlay.json` holds the hack's base stats, types, abilities and
evolutions for every species and form. The backend puts it over the official data
for Radical Red runs only (`src/backend/romhack_species.py`), so no other game
changes. Moves, abilities and Mega Evolutions are in `battle.json`.

## Normal and Hardcore

* A fight whose teams differ has one row per mode, `RR_N_<id>` and `RR_HC_<id>`,
  with the same `battle_order`. A fight that is the same in both has one row with no
  `difficulty`, except gym leaders, which always have two. `<id>` is the trainer's
  number in the dex.
* The mode is a menu on the pages that show trainers, not a setting of the run.
* The first four level caps differ, so they have `cap_by_difficulty`.

## What to know about the data

* **Levels.** Many important trainers scale: the sheets give their levels relative to
  the player's highest level ("Highest Lv", "Highest Lv -1"). `level`
  is for a player at the level cap in force when they reach the fight in the usual
  order, and `level_offset` is the distance from the highest level, so the Trainers
  page and the calculator can work out the level for the player's own team. Where a trainer can be fought under two caps, that's the higher one.
  In Normal, levels relative to the cap are 2 lower than in Hardcore until the
  post-game, as the Normal sheet says; the League is a flat 85 there.
* **Items** the app's list lacks, or that the hack changes, are in `battle.json`
  (`items`) with a description. The app has no picture for most of them. The dex
  doesn't say how strong Electirizer, Burnt Seed, Magmarizer, Up-Grade and Leek's new
  effects are, so the calculator leaves them out.
* **Order** follows the caps, then the walkthrough order of the places, then the
  boss sheets.
* **Moves.** For a Pokémon without a set of its own, the dex shows the last moves it
  ever learns. The game gives it the last four for its level, as the boss sheets
  show, so that's what is written, and the Pokémon has `moves_default`.
* **Rival teams** depend on the type of your starter: `starter_filter` is
  "a Grass starter" and so on, and `starter_groups` in `meta.json` lists the
  starters of each.
* **Raid Dens** are encounters with the method `raid-den` and no level.
* **Where the dex and the boss sheets disagree, the dex wins.** All 1,682 boss
  Pokémon were compared: about 60 have a different nature, item, ability or move in
  the sheets. The biggest difference is Bugsy's Hardcore team on Route 25.
* **Soupercell's own team** is level 250 in the sheets. It's written as 100, the
  highest level the app takes.
* **Mew's spirit in Berry Forest** is in the boss sheets but isn't a trainer in the
  dex, so it's left out.
* **Species that only exist in the hack** (the Sevii forms, Chillet and others, listed
  in `extra_species`) appear on teams and in the calculator, but can't be added to a
  run: the app's Pokémon list holds official species.
* **Pokémon sprites** are the official ones.
* **Trainer sprites** aren't the hack's own. They're the nearest ones the app has: FireRed's,
  then other games' (`SPRITE_BY_NAME` and `SPRITE_BY_CLASS` in `parse_trainers.py`). Joke
  trainers, Professor Oak and a few others have none and show a "?".

## What the damage calculator doesn't cover

* Fight effects are shown on the trainer card but not applied. Set the weather and
  terrain yourself.
* Bull Rush and Quill Rush's extra power on the first turn, Bone Zone ignoring
  immunities and resistances, Draco Barrage ignoring Fairy types, and Illusion's
  extra damage.
* Frostbite, which halves Special Attack.

## Conventions

* Game slug `radical-red`. Mechanics generation is **9**, plus `battle.json`.
* Stats in `dex.js` are in the order HP, Attack, Defense, Speed, Special Attack,
  Special Defense, and abilities are hidden, first, second.
