# Adding a rom hack

New rom hacks are one of the most useful things you can contribute. This page
walks through it from start to finish.

## How it works

A rom hack in Nuzlify has two halves:

- **Code, which is public.** You write *parsers*: scripts that read the hack
  author's documentation (a spreadsheet, a wiki, a text dump, the decomp repo)
  and turn it into our JSON files. Parsers, `meta.json` and the hack's
  `README.md` go in this repository.
- **Data, which is private.** The JSON files your parsers produce (trainers,
  gyms, walkthrough order, wild encounters) are gitignored here. After your
  pull request is merged, a maintainer runs your parsers and stores the output
  in the private data repository, which is what the live site loads.

So you build and test everything on your own machine, and the pull request
contains the parsers, not the data. See "How the data works" in the
[README](../../README.md) for why.

The whole flow is: copy the template, write the parsers, validate their
output, load it into your local database, check the hack in your local copy of
the app, then open a pull request. You don't edit anything outside your hack's
folder: the app finds the hack through its `meta.json`.

## 1. Check it's wanted / Acceptance Guide

Open a [New rom hack issue](../../.github/ISSUE_TEMPLATE/new-rom-hack.yml)
first. Say which hack, which version, and where its trainer and encounter
documentation lives. A maintainer will confirm nobody else is on it and tell
you the game slug to use.

Good candidates have complete, public documentation of trainer teams and wild
encounters. Prefarbly, the documentation will be up-to-date with the ROM hack's version. 
A hack with no written docs is much harder and is unlikely to be accepted with no source of truth.

## 2. Copy the template

```bash
cp -r src/data/rom_hacks/_template src/data/rom_hacks/pokemon_my_hack
rm -r src/data/rom_hacks/pokemon_my_hack/examples   # after you've looked at them
```

Folder names are `pokemon_<name>` in snake case. The game slug in `meta.json`
is the same name in kebab case (`my-hack`); it's the `game_name` the app
stores and shows in URLs.

Fill in `meta.json`. It tells the app everything it needs to list and show
the hack, so there is no other file to register it in:

| Field | What the app does with it |
|---|---|
| `game`, `slug` (or `slugs` for a two-version hack) | The full name, and the game slug stored in the database and URLs |
| `display_name` (or `display_names`, slug to name) | The short name in the game list and headings. Leave it out when the slug in title case is right (`emerald-kaizo` shows as "Emerald Kaizo"); set it for things like "Run & Bun" |
| `species_generation` (required) | The generation whose mechanics the hack uses: types, base stats, the physical/special split and the damage calculator. A Gen 3 decomp on Gen 8 mechanics is `8` |
| `starters` | The starters offered when a run begins (PokeAPI slugs) |
| `level_caps` | The hack's official level caps. In the object form (`boss`, `trainer_name`, `location`, `battle_order`, `cap`), each cap shows on its fight on the trainers page and that fight is marked as a boss |
| `region`, `region_name` | The region; `region_name` is the lower-case key stored on the rows and defaults to the first word of `region` |
| `cover_art` | The box art's file name in `src/frontend/public/images/games/`. Leave it out: the art is Nintendo's and isn't in this repository, so a maintainer adds it. Without it the game list shows a plain placeholder. Never commit box art |
| `extra_species` | `lookup_name` values that aren't real species (props, dummies, new evolutions), so the validator accepts them. They get stats if `species/complete_overlay.json` has them |
| `difficulties` | The difficulty modes, the default first, spelled as in each trainer's `difficulty`. The trainer, gym and calculator pages get a menu for them. If a level cap differs by mode, add `cap_by_difficulty` to it |
| `starter_groups` | For hacks with many starters where a rival's team depends on the kind you chose: each `starter_filter` and the starters it covers |
| `trainer_notes` | A sentence on what your trainer data leaves out ("Boss fights only"), shown on the Trainers page. Leave it out when the data is complete |
| `loader` | Options for the loader; you rarely need them (see `meta.schema.json`) |

Leave out `generation_id`, `region_id` and `version_id`; a maintainer assigns
those. Until then your local copy uses stand-in IDs (see step 5). Put every
source link in `sources`, with the date you downloaded it, so a maintainer can
fetch the same files.

If the hack changes the type chart, moves or abilities, also write a
`battle.json` next to `meta.json`
([`battle.schema.json`](../../src/data/rom_hacks/schema/battle.schema.json)
describes it). The damage calculator, move details and team synergy then use the
hack's rules. Pokémon Odyssey, which swaps Fairy for its own Aether type, is the
example to copy. Changed types, abilities, base stats and evolutions of species
go in `species/complete_overlay.json` instead. Radical Red
(`pokemon_radical_red/parsers/parse_species.py`) changes all four, and its
`battle.json` also lists the hack's Mega Evolutions and the special rules of
single fights.

The template's `meta.json` has an example of each, and
[`meta.schema.json`](../../src/data/rom_hacks/schema/meta.schema.json)
describes every field.

## 3. Write the parsers

Start from `parsers/parse_all.py`. It writes five files:

| File | What it holds | Schema |
|---|---|---|
| `locations/locations_ordered.json` | Every place, in the order a player reaches it | `locations_ordered.schema.json` |
| `locations/location_encounters.json` | Wild Pokémon per place, with level ranges, methods and rates | `location_encounters.schema.json` |
| `locations/special_encounters.json` | Gifts, trades and static encounters (optional) | `special_encounters.schema.json` |
| `trainers/trainers.json` | Every trainer battle, in the order a player meets them | `trainers.schema.json` |
| `trainers/gyms.json` | The gym leaders, each pointing at its battle in `trainers.json` | `gyms.schema.json` |

The schemas live in [`src/data/rom_hacks/schema/`](../../src/data/rom_hacks/schema/)
and describe every field. The template's `examples/` folder has a tiny, valid
copy of each file.

Things that trip people up:

- **Location names are lower case** with spaces: `route 101`,
  `granite cave b1f`. A floor or sub-area can be its own entry with
  `derives_from` set to the parent's name.
- **`lookup_name`** is the PokeAPI slug (`mr-mime`, `tapu-lele`,
  `latios-mega`). The app uses it to find base stats and sprites; the
  validator flags any slug that isn't a real species or form.
- **`battle_order`** is the order a player meets trainers in a normal run. Level
  caps and route progress depend on it.
- **Teams that depend on the starter** get one trainer entry per starter, each
  with `starter_filter` set to that starter's slug.
- **`id`** must be unique and stable. Gyms point at it, and re-running the
  parser should give the same ids.
- Keep downloaded source files in `source/` (gitignored). If a parser needs a
  file that can't be downloaded automatically, explain how to get it in the
  hack's `README.md`.

The existing hacks are good references. Run & Bun
(`pokemon_run_and_bun/parsers/parse_sources.py`) reads spreadsheets;
Renegade Platinum (`pokemon_renegade_platinum/parsers/`) reads text dumps; Heart
& Soul (`pokemon_heart_and_soul/parsers/`) reads a decomp repository.

## 4. Validate

```bash
python src/data/rom_hacks/pokemon_my_hack/parsers/parse_all.py
python scripts/validate_romhack.py src/data/rom_hacks/pokemon_my_hack
```

The validator checks every file against its schema, then checks that the files
agree with each other: trainer ids are unique, every gym leader is a real
trainer, and every place with encounters is in the walkthrough order.

It also checks every Pokémon slug (each trainer Pokémon's `lookup_name`, wild
and special encounters, and the starters) against the real species and form
names, and suggests the closest ones:

```
error: trainers/trainers.json: trainer 'EX_YOUNGSTER_CALVIN_ROUTE_102': unknown species 'zigzagon'; did you mean 'zigzagoon'? ...
```

The names come from `sample-data/db/sample.sql`, which is in this repository,
so the check works offline and without the private data.

Fix every error. Warnings are worth fixing too; run with `--strict` to make
them fail.

## 5. Load it and see it in the app

You need the local setup from the [README](../../README.md#quick-start)
(a database with the sample data loaded). Then load your hack:

```bash
python src/backend/populate_romhack.py src/data/rom_hacks/pokemon_my_hack
# or: make romhack HACK=pokemon_my_hack
```

It validates the folder first and stops if there are errors. Then it writes
the same rows a maintainer's load does: the game and its walkthrough order,
every location with its encounters (gifts, trades and statics merged in),
every trainer with computed stats, and the gyms. It only touches your hack's
rows, so you can run it again whenever the parsers change, and it refuses to
write to a database that isn't on your machine.

Because your `meta.json` has no IDs yet, the loader picks local ones from 9000
up and says so:

```
local IDs picked for generation_id, region_id, version_id (my-hack) (meta.json has none). They start at 9000, ...
```

Real IDs are far below that, so they can't collide, and a re-run reuses the
same ones.

Start (or restart) the API and the web app (`make api` and `make web`, or the
commands in the README) and open <http://localhost:5173>:

- **New Game** lists your hack after the mainline games, under its
  `display_name`, with a placeholder instead of box art.
- Start a run: the starters are the ones in `meta.json`.
- The **Routes**, **Trainers** and **Gyms** pages show your data. Check that
  places come in walkthrough order, trainers sit on the right routes, and gym
  leaders link to their teams.
- In the damage calculator, your hack calcs with `species_generation`.

An already-running API picks up new rows within five minutes; restarting it is
quicker. A new or changed `meta.json` needs an API restart, and the web app
reloads it on its own.

## 6. Add tests

Add `src/backend/tests/test_my_hack_parsers.py`. Test your parsing functions on
small, hand-written inputs (a few lines of the source format), not on the full
source files, so the tests run for everyone without private data. If a test
does need the full output, add it to `REQUIREMENTS` in
`src/backend/tests/private_data.py` so it's skipped when the data is missing.

## 7. Open the pull request

Commit:

- `src/data/rom_hacks/pokemon_my_hack/meta.json`, and `battle.json` if there is one
- `src/data/rom_hacks/pokemon_my_hack/README.md` (what the hack is, where the
  data comes from, how to rebuild it)
- `src/data/rom_hacks/pokemon_my_hack/parsers/`
- your tests

Nothing outside your hack's folder needs to change (apart from tests).
`git status` won't show the generated JSON, because it's gitignored. That's
expected. In the pull request, paste the validator's output and the loader's
summary (how many routes, trainers and gyms it inserted), and mention anything
that looked wrong in the app.

## 8. What a maintainer does next

After merging, a maintainer:

1. runs your parsers and validates the output,
2. commits the output to the private data repository,
3. assigns `generation_id`, `region_id` and `version_id` in `meta.json`
   (replacing your local stand-ins),
4. adds the box art to the private data and sets `cover_art`,
5. loads the data into production. `populate_romhack.py` only loads a local
   database, so production goes through the maintainers' own scripts.

Registration is already done: the game list, display name, starters, damage
calculator generation and level caps all come from your `meta.json`. The older
hacks still have their own loaders (`populate_run_and_bun.py` and friends);
`populate_romhack.py` gives the same rows for them, apart from a few
hack-specific choices those loaders make.

## 9. Limitations 

1. In-game level caps should be labelled on trainer cards, however, are not enforced or tracked in runs. If a trainer's Pokémon is based on the user's Pokémon's levels, then set the trainers Pokémon's levels to the level cap. User's can edit a Pokemon's level in the damage calculator.
2. ROM hacks with Fakemon are not supported.






