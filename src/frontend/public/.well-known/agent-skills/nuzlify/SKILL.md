---
name: nuzlify
description: Look up Pokémon Nuzlocke information on Nuzlify (nuzlify.com) - game guides with gym leader teams, level caps, guaranteed encounters and key encounters, region maps, and every route's wild Pokémon with levels and encounter rates, across 20+ official games and ROM hacks. Use when planning or playing a Nuzlocke run.
---

# Nuzlify

Nuzlify (https://nuzlify.com) is a free Pokémon Nuzlocke tracker. Its public pages cover:

- **Guides** (`/guides/<game>`): gym leaders, Elite Four, rivals, level caps, guaranteed encounters, key encounters and starter advice for each game.
- **Region maps** (`/maps/<game>`): every place in story order, with a page per route, town or cave.
- **Route pages** (`/maps/<game>/<place>`): every wild Pokémon there, with method, levels, rate and version.
- **Damage calculator** (`/damage-calculator`), **FAQ** (`/faq`).

Supported games include Red/Blue/Yellow through Ultra Sun/Ultra Moon and Brilliant Diamond/Shining Pearl, plus Pokémon Unbound, Heart & Soul, Emerald Kaizo, Run & Bun, Renegade Platinum, Blaze Black 2/Volt White 2 Redux, Odyssey, Radical Red and Sacred Gold/Storm Silver.

## How to look things up

1. **Search** instead of crawling:
   `GET https://nuzlify.com/.well-known/search?q=<query>` returns up to 10 Markdown results with URLs.
   Good queries name the game and the thing: `ralts emerald`, `heartgold gym leaders`, `emerald guaranteed encounters`, `route 1 red blue`.
2. **Read a page as Markdown** by requesting its URL with the header `Accept: text/markdown`.
   Route pages contain the full encounter table.
3. Or use the **MCP server** at `https://nuzlify.com/mcp` (Streamable HTTP, no auth) with the tools
   `search_site` and `get_page`.

## Tips

- For a certain catch, use the guide's `#guaranteed-encounters` section. It assumes the dupes clause, where an evolution line the player already owns doesn't count as an encounter. Follow the setup steps in order.
- Nuzlocke rules usually allow only the first encounter on each route; a route page lists everything that can appear there, so check the rates.
- Level caps are the level of the next gym leader's strongest Pokémon; the game's guide lists them in battle order.
- Running a tracked Nuzlocke (encounters, team, save import) needs the web app and an account, which agents cannot use on a user's behalf.
