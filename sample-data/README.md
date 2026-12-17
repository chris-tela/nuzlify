# Sample data

This folder holds a small, public slice of Nuzlify's game data, so anyone can
run the app and the tests without the private data repository.

What's in it:

- Generation 1, complete: Pokémon Red, Blue and Yellow, from Pallet Town to
  Cerulean Cave. Every trainer (356 in Red and Blue, 348 in Yellow), all 8
  gyms, the whole walkthrough order (65 places), every wild encounter, the
  route maps and the full guide pages.
- Generations 2 to 5, up to the second gym: Gold and Silver, Crystal,
  Ruby and Sapphire, Emerald, FireRed and LeafGreen, Diamond and Pearl,
  Platinum, HeartGold and SoulSilver, Black and White, Black 2 and White 2.
  For each, the walkthrough up to and including the second gym, every trainer
  up to that gym's leader (all starter and version variants of them), and the
  wild encounters and map pages for those places.
- **Every game and rom hack, important trainers only:** the gym leaders, Elite
  Four, rivals, champions and bosses of every game in every generation, and of
  every rom hack, with all their gyms and guide snapshots. That's enough to
  write and preview any guide page. Games outside Generations 1 to 5 have no
  walkthrough order, encounters or ordinary trainers.

| Game | Walkthrough places | Gyms | Trainers (important) | Routes and ordinary trainers stop at |
|---|---|---|---|---|
| Red / Blue | 65 | 8 | 356 (48) | (complete) |
| Yellow | 65 | 8 | 348 (43) | (complete) |
| Gold / Silver | 18 | 16 | 97 (62) | Azalea Gym (Bugsy) |
| Crystal | 17 | 16 | 101 (66) | Azalea Gym (Bugsy) |
| Ruby / Sapphire | 15 | 8 | 69 (50) | Dewford Gym (Brawly) |
| Emerald | 15 | 8 | 79 (50) | Dewford Gym (Brawly) |
| FireRed / LeafGreen | 14 | 8 | 77 (53) | Cerulean Gym (Misty) |
| Diamond / Pearl | 28 | 8 | 90 (47) | Eterna Gym (Gardenia) |
| Platinum | 23 | 8 | 135 (86) | Eterna Gym (Gardenia) |
| HeartGold / SoulSilver | 17 | 16 | 92 (63) | Azalea Gym (Bugsy) |
| Black / White | 12 | 8 | 89 (65) | Nacrene Gym (Lenora) |
| Black 2 / White 2 | 10 | 8 | 57 (36) | Virbank Gym (Roxie) |
| X / Y | 0 | 8 | 68 (68) | important trainers only |
| Omega Ruby / Alpha Sapphire | 0 | 8 | 43 (43) | important trainers only |
| Sun / Moon | 0 | 11 | 90 (90) | important trainers only |
| Ultra Sun / Ultra Moon | 0 | 12 | 92 (92) | important trainers only |
| Brilliant Diamond / Shining Pearl | 0 | 8 | 147 (147) | important trainers only |
| Unbound | 0 | 24 | 184 (184) | important trainers only |
| Heart & Soul | 0 | 16 | 119 (119) | important trainers only |
| Renegade Platinum | 0 | 8 | 121 (121) | important trainers only |
| Emerald Kaizo | 0 | 8 | 68 (68) | important trainers only |
| Blaze Black 2 / Volt White 2 Redux | 0 | 24 each | 237 / 252 (all) | important trainers only |
| Run & Bun | 0 | 8 | 55 (55) | important trainers only |

The reference tables (every Pokémon, move, ability, item and type, which come
from [PokeAPI](https://pokeapi.co/)) are included in full, so the team
builder, the damage calculator and Pokédex lookups work for every generation.

The list of games and where each one stops lives in one place: `GAMES` in
[`scripts/build_sample_data.py`](../scripts/build_sample_data.py).

| Path | What it is | Used by |
|---|---|---|
| `db/sample.sql` | Database rows (data only, no schema) | `scripts/dev_seed.py` |
| `db/trim_to_sample.sql` | The SQL that cuts the full data down to this sample (generated from `GAMES`) | Maintainers, when rebuilding |
| `src/data/Gen1/*.json` | Red, Blue and Yellow trainer rosters | `src/backend/populate_trainers.py` |
| `src/backend/data/trainer_routes/red-blue.json`, `yellow.json` | Which trainers stand on which route | The trainer and route APIs, save import |
| `src/backend/tests/data/route_names_red-blue.json`, `route_names_yellow.json` | Route names for the route-matching tests | Backend tests |
| `src/frontend/guide-data/*.json` | Guide snapshots (important trainers) for every guide, in full | The guide pages and prerender |
| `src/frontend/public/route-maps/*.json`, `map-data/*` | Route maps and map pages (cut games list only their sample places) | The map pages |
| `scripts/route_map/*.json` | Location lists for the map tools | Map scripts and tests |

Every file under `sample-data/` mirrors the path it is copied to in the repo.

## Using it

You don't need to touch this folder directly:

```bash
python scripts/sync_data.py pull   # copies these files into place (make data)
python scripts/dev_seed.py         # creates the tables and loads db/sample.sql (make seed)
```

`sync_data.py pull` copies files into paths that are gitignored, so they never
show up in `git status`. Run it again after pulling changes to this folder.

## What it can't do

Generations 2 to 5 stop at the second gym: later places, encounters and
ordinary trainers don't exist locally (the important trainers and gyms do).
Generation 6 and later games and the rom hacks have only their important
trainers and gyms: you can open their guides and start a run, but the Routes
page has no places and the trainer list has only the important trainers.
Trainer rosters for games after Generation 1 and the rom hack datasets aren't
included. Game art (sprites, badges, item icons, box art) isn't included
either; `npm run dev` loads it from nuzlify.com.

For the cut games, the save-import tables (trainer routes and location
crosswalks) and the route-name test data stay private, because they describe
the whole game. Save import and route-progress tests for those games need the
full data. Tests that need data outside the sample are skipped and listed at
the end of the pytest run (see "Running the tests" in the main README).

If a change you're making needs data that isn't in the sample, say so in your
issue or pull request and a maintainer will run it against the full data.

## Rebuilding the sample (maintainers only)

You need a checkout of the private `nuzlify-data` repository.

To change which games are in the sample, or where they stop, edit
`GAMES` in `scripts/build_sample_data.py`. Then run:

```bash
python scripts/build_sample_data.py --from ../nuzlify-data
```

It rewrites every JSON file here and `db/trim_to_sample.sql`. For a cut game,
check the gym table first (`SELECT * FROM gym WHERE gym_number = 2`): the cut
place is that gym's entry in `version.locations_ordered` and the leader is its
trainer. The trim SQL stops with an error if they don't match.

For the database rows, load the full game-data export into a throwaway database,
trim it, and dump it again.

```bash
createdb nuzlify_sample
DATABASE_NAME=nuzlify_sample python scripts/dev_seed.py --schema-only
gunzip -c ../nuzlify-data/db-export/game-data-*.sql.gz | psql -d nuzlify_sample
psql -d nuzlify_sample -f sample-data/db/trim_to_sample.sql
pg_dump -d nuzlify_sample --data-only --column-inserts --rows-per-insert=200 \
  -t ability -t all_pokemon -t generation -t gym -t item -t move \
  -t route -t trainer -t type -t version \
  | grep -v -e '^\\' -e '^SET transaction_timeout' -e 'pg_catalog.setval' \
  > sample-data/db/sample.sql
dropdb nuzlify_sample
```

The `grep` removes lines that `psql` understands but the Python database
driver doesn't. Check the result with `python scripts/dev_seed.py --reset`
against a scratch database, and never add user tables to the dump.
