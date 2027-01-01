# Notices

## Code

The code in this repository is licensed under the
[GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0), copyright the
Nuzlify contributors (maintained by [@chris-tela](https://github.com/chris-tela)).

In short: you can use, change and share it, but if you run a modified version
as a public website or service, you must offer your users the source code of
that version under the same licence.

## Game data and art are not covered

The AGPL covers the code only. It does **not** cover:

- **Pokémon names, sprites, badges, box art, maps and other artwork.** These
  belong to Nintendo, Creatures Inc. and GAME FREAK inc. Most of the artwork
  is kept out of this repository and served by the live site only.
- **Game data** (trainer teams, walkthrough order, wild encounters, gym
  details) compiled for Nuzlify. The full dataset is kept in a separate,
  private repository. The small sample in `sample-data/` is provided so you can
  run and test the code; it's not licensed for reuse as a dataset.
- **Rom hack data**, which comes from each hack author's own documentation.
  Credit for that data goes to the hack authors, listed in each hack's
  `meta.json` and `README.md` under `src/data/rom_hacks/`.

Nuzlify is a fan project. It is not affiliated with, endorsed or sponsored by
Nintendo, The Pokémon Company, Creatures Inc. or GAME FREAK inc. Pokémon and
Pokémon character names are trademarks of Nintendo.

## Sources and thanks

- [PokeAPI](https://pokeapi.co/): Pokémon, moves, abilities, items, types and
  encounter data for the main games.
- [pret](https://github.com/pret) decompilation projects: data for the main
  games and for hacks built on them.
- [PKHeX](https://github.com/kwsch/PKHeX) (GPL-3.0): the save file detection
  and parsing logic in `src/backend/pokesave/` follows PKHeX's documented
  formats. The test suite can also drive PKHeX.Core (see
  `scripts/fetch_pkhex.py`); it's downloaded on demand and never bundled.
- [Bulbapedia](https://bulbapedia.bulbagarden.net/) and
  [Pokémon Database](https://pokemondb.net/): reference for trainer and
  location details.
- [@smogon/calc](https://github.com/smogon/damage-calc) (MIT): the damage
  calculator engine.
- The authors of Pokémon Unbound, Heart & Soul, Emerald Kaizo, Run & Bun,
  Renegade Platinum and Blaze Black 2 / Volt White 2 Redux, for publishing
  their hacks' documentation.
- PacoScarso and the contributors to
  [Pokémon Odyssey](https://eeveeexpo.com/odyssey/), for the encounter, boss
  and Pokédex workbooks and the sea map its data comes from. Everyone credited
  on the hack's page is listed in
  [its README](src/data/rom_hacks/pokemon_odyssey/README.md#credits).
- soupercell and the Radical Red team for
  [Pokémon Radical Red](https://dex.radicalred.net/) and its boss and location
  sheets, JwowSquared for the
  [Pokédex](https://github.com/JwowSquared/Radical-Red-Pokedex) most of its data
  comes from, and Apecio for [collecting the documents](https://apescasio.fr/apecio/docs/).
  The cover art is a fan edit shared on Reddit. See
  [its README](src/data/rom_hacks/pokemon_radical_red/README.md#sources).
- Drayano, for Pokémon Sacred Gold and Storm Silver and their documentation,
  and the authors of [Dynamic Dex](https://ddex-chi.vercel.app/) and of the
  community trainer sheet linked in the hack's
  [meta.json](src/data/rom_hacks/pokemon_sacred_gold_storm_silver/meta.json).
