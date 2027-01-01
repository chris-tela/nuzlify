# Pokemon Odyssey dataset

Data for [Pokémon Odyssey v4.1.1](https://eeveeexpo.com/odyssey/) by PacoScarso,
a FireRed hack with its own world: the island of Talrega, the Sea of Galazeah
around it, and the eight strata of the Yggdrasil Labyrinth. It replaces the
Fairy type with **Aether** and gives about a hundred Pokémon a new form (Etrian
Variants).

This is the original Odyssey, not the *Odyssey II* demo, which has its own
workbooks.

| Path | Contents |
|---|---|
| `meta.json`, `battle.json` | Public. `battle.json` has the type chart, new and reworked moves, and new abilities; the damage calculator reads it |
| `source/` | The developer's workbooks (not in git) |
| `locations/`, `trainers/`, `species/` | Generated (not in git) |
| `parsers/` | Scripts that produce the above |

## Regenerating

Download the three workbooks linked in `meta.json` as .xlsx
(File > Download > Microsoft Excel) into `source/`:

| Link in `meta.json` | Save as |
|---|---|
| `encounters_and_items` | `encounters_items.xlsx` |
| `pokedex` | `pokedex.xlsx` |
| `bosses_level_caps_and_sea_map` | `bosses.xlsx` |

Then, from the repository root (the parsers need `openpyxl`):

```bash
python src/data/rom_hacks/pokemon_odyssey/parsers/parse_all.py
python scripts/validate_romhack.py src/data/rom_hacks/pokemon_odyssey
python src/backend/populate_romhack.py pokemon_odyssey
node scripts/route_map/build.js odyssey
```

`parse_trainers.py` prints the `level_caps` block for `meta.json` if the one
there no longer matches the workbook.

## What the data does and doesn't have

* **Boss fights only.** The developer lists the bosses' Hard Mode teams. No list
  of regular trainers has been published, so none are included, and the Trainers
  page says so (`trainer_notes`). Normal difficulty teams aren't listed either.
* **Order.** No written walkthrough exists. Places follow the encounter sheet,
  adjusted by wild levels, level caps and the order of the boss list. Fights
  follow the boss list; the three sea fights go before the island they open.
* **Places given only by stratum.** A boss listed under "Third Stratum" is put in
  that stratum's last area.
* **Strata instead of gyms.** The boss that ends each stratum stands in for a gym
  leader. The Eighth Stratum's is the Progenitor, the last fight under its cap.
* **IVs** are 31 for every Pokémon, wild or trained, as in the game. EVs are from
  the boss list and count towards the stats.
* **F.O.E.s** are static encounters, with their moves in the note. Naval
  exploration encounters have no rates in the source, so they show none.
* **Species that only exist in the hack** (Gorochu, the Lords of the Sea, the
  Abyssal God) appear on teams and in the calculator, but can't be added to a run:
  the app's Pokémon list holds official species. The same goes for evolving into
  Gorochu, Yggdreon or Reefsola.
* **Sprites** are the official ones, also for Etrian Variants.
* **Moves with no documented power** ("the more HP the target has, the stronger")
  show as "power varies" in the calculator.
* **Map.** The islands are traced from the picture in the "Sea Map" tab of the
  [boss workbook](https://docs.google.com/spreadsheets/d/1XsXn87pb3vMSFTrtQerWnfmf1SAAMRzVoeT1wQ9uwug). No map of the
  labyrinth is published, so that half is a diagram in story order; places whose
  position isn't documented are in a row of their own. See
  `scripts/route_map/layouts/odyssey.js`.

## Conventions

* Game slug `odyssey`; generation 16 / region 17 / version 107.
* Mechanics generation is **9**, plus `battle.json`. All battles are doubles.
* Grimer, Muk, Voltorb and Electrode are the Alolan and Hisuian forms; Battle
  Bond forms use the slug `<species>-battle-bond`.
* The game cuts move names to 12 letters ("First Press" is First Impression);
  `MOVE_ALIASES` in `parse_trainers.py` has the full names.

## Credits

The game and its documentation are by **PacoScarso**. As credited on the hack's
page:

* Tilesets: Magiscarf, The-Red-eX, BadassBill, Kyledove, Ekat, Pyvetal
* Battle backgrounds: Aveontrainer, kWharever
* Overworld sprites: Kalarie
* Code (ASM): Avon, SphericalIce, DoesntKnowHowToPlay, FBI, Daniils, Squeetz,
  Jambo51, VersekrDark
* Etrian Variant art and sprites: Aloeva, Mediko, Swonkfish, Lodestar195, Kazioko
* Trainer sprites: shinyzura
* The beta testers

Odyssey is a crossover with *Etrian Odyssey* (Atlus) and *Made in Abyss*
(Akihito Tsukushi). None of the hack's art is used here.
