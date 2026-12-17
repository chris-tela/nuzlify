# Adding more data to your local database

`make seed` gives you the [public sample](../../sample-data/README.md): every
Pokémon, move, ability, item and type; all of Red, Blue and Yellow; the Gen 2
to 5 games up to their second gym; and the gyms and important trainers of
every game and rom hack. That's enough for most work. When you need more, the
scripts below fill in the rest from public sources. What they add stays on
your machine: none of it is committed.

| You want | Run | Source |
|---|---|---|
| Routes and wild encounters for a main-series game | `python populate.py routes <game>` | PokeAPI |
| Pokémon sprites on disk instead of from nuzlify.com | `python populate.py sprites` | PokeAPI |
| Gym leaders, badges and trainer sprites, from scratch | `scrape/scrape.py`, then `populate.py gyms` | Pokémon Database, Bulbapedia |
| A rom hack | its parsers, then `make romhack HACK=...` | the hack's documents ([guide](adding-a-rom-hack.md)) |

Ordinary trainers (everyone between the gyms) aren't covered. Those rosters
are the maintainers' own data and aren't published.

Run the `populate.py` commands from `src/backend`, with the database from
`make seed` running and the virtual environment active:

```bash
cd src/backend
python populate.py --help
```

or from the repository root with `make populate STEP="routes platinum"`.

## Routes and encounters

```bash
python populate.py routes platinum
python populate.py routes x
python populate.py routes 13        # a PokeAPI version id works too
```

This fills in the game's walkthrough order (from `utils.py`) and then adds a
route for every place with wild encounters, with each method, level range and
rate PokeAPI has. It takes under a minute per game. Places already in the
database are skipped, so it's safe to run again, and it works on top of the
sample: for a game the sample cuts at the second gym, it adds the rest.

The names are the version names in the `version` table: `red`, `gold`,
`ruby`, `firered`, `diamond`, `heartgold`, `black-2`, `x`, `omega-ruby`,
`sun`, `ultra-moon`, `brilliant-diamond` and so on. Some places print as
`unresolved` or `no_encounters`; those are towns and buildings with nothing to
catch, or names PokeAPI spells differently. If a place you expect is missing,
the matching rules are in `route.py`, and a fix there helps everyone.

## Sprites

The dev server shows art from nuzlify.com by default. To keep Pokémon sprites
on your own disk (for working offline, say):

```bash
python populate.py sprites            # about four minutes for all of them
```

They're saved to `src/backend/assets/sprites/pokemon/`. The dev server serves
any art file it finds on disk and only asks nuzlify.com for the rest, so a
partial download is fine. Set `NUZLIFY_ART_URL` to send every art request
somewhere else instead.

## Gyms from scratch

You only need this on an empty database or for a game that has none: the
sample already has every gym, and rebuilding them replaces the sample's.

```bash
python scrape/scrape.py platinum            # leaders and Elite Four from pokemondb.net
python scrape/rework_scrape_data.py         # badge images and trainer sprites
python populate.py gyms
```

The scraped pages go to `src/backend/scrape/trainer_data/`, the badges to
`src/data/badges/` and the sprites to `src/data/sprites/`. All three are
gitignored.

## The rest of `populate.py`

These rebuild the reference tables the sample already has in full. You'd
only need them for an empty database or after PokeAPI adds something new:

```bash
python populate.py generation 4      # a generation row
python populate.py versions 4        # its versions, with their walkthrough order
python populate.py pokemon           # Pokémon not stored yet (sprites too, unless --no-sprites)
python populate.py forms             # alternate forms: Alolan, Mega, Gigantamax and so on
python populate.py types             # or abilities, items, moves
```

Each step skips rows that are already there. They make one request per entry
to PokeAPI, which is a free service, so run them only when you need to.

## Starting over

`make reseed` (or `python scripts/dev_seed.py --reset`) drops every table,
including your local accounts and runs, and loads the sample again.
