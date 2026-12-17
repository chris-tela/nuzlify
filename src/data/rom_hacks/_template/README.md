# Rom hack template

Copy this folder to start a new rom hack:

```bash
cp -r src/data/rom_hacks/_template src/data/rom_hacks/pokemon_my_hack
```

Then follow [docs/contributing/adding-a-rom-hack.md](../../../../docs/contributing/adding-a-rom-hack.md).

| Path | What it is | Committed? |
|---|---|---|
| `meta.json` | Name, version, base game, starters, mechanics generation, level caps and source links. The app reads it to list and show the hack | Yes |
| `README.md` | Replace this file: what the hack is, where the data comes from, how to rebuild it | Yes |
| `parsers/` | Scripts that turn the hack's documentation into our JSON files | Yes |
| `examples/` | Tiny, valid examples of each output file. Delete it in your copy | Template only |
| `source/` | Files you downloaded from the hack's author | No (gitignored) |
| `trainers/`, `locations/`, `species/` | What your parsers produce | No (gitignored; you load them locally, a maintainer loads production) |

Check your output, then load it into your local database to see it in the app:

```bash
python scripts/validate_romhack.py src/data/rom_hacks/pokemon_my_hack
python src/backend/populate_romhack.py src/data/rom_hacks/pokemon_my_hack
```
