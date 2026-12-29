# Nuzlify

**A free tracker for Pokémon Nuzlocke runs.** Log every encounter, keep your
team and fainted Pokémon in order, scout trainers before you fight them, and
import your progress straight from a save file. It runs at
**[nuzlify.com](https://nuzlify.com)** and installs on your phone as an app.

This repository holds the code for the website and its API. It's open source
under the [AGPL-3.0](LICENSE), and contributions are welcome: see
[Contributing](#contributing), or say hi on [Discord](https://discord.gg/6SWTENNcaM).

## Contents

- [Features](#features)
- [Supported games](#supported-games)
- [How the code and data are split](#how-the-code-and-data-are-split)
- [Quick start](#quick-start)
- [How the data works](#how-the-data-works)
- [Project structure](#project-structure)
- [Running the tests](#running-the-tests)
- [Configuration](#configuration)
- [API](#api)
- [Contributing](#contributing)
- [Deploying your own copy](#deploying-your-own-copy)
- [Licence](#licence)

## Features

- **Runs and encounters.** Keep several runs going at once. For each route you
  see what can still be caught and log what you got. The dupes clause and
  evolution families are handled for you.
- **Save file import.** Drop in a save (`.sav`, `.dsv`, `.srm`, `.sa1` and
  other emulator formats) from a Gen 1 to Gen 7 game, and Nuzlify fills in your
  team, boxes, badges and progress. You check a preview before anything is
  saved.
- **Trainer scouting.** Every trainer's team in walkthrough order, with
  levels, moves, items and abilities, plus level caps for each gym.
- **Damage calculator.** Built on [@smogon/calc](https://github.com/smogon/damage-calc)
  and filled in from your own team and the trainer you're about to fight.
- **Team tools.** Type coverage and weaknesses for your party, and an IV and EV
  calculator.
- **Region maps.** Every route on an interactive map, with what you've caught
  and what's left.
- **Public guides and maps.** Nuzlocke guides and encounter maps for every
  supported game, readable without an account.
- **Offline play.** Once a run is open, its routes, trainers and gyms are
  saved on your device, so you can keep playing without a connection. Catches,
  edits, evolutions, swaps, route progress and badges are queued and sync when
  you're back online.
- **Accounts optional.** Continue as a guest with your runs stored in the
  browser, or sign in with Google or a username to sync across devices.
- **Installs as an app** on Android and iOS (a progressive web app).

## Supported games

| | Games |
|---|---|
| **Gen 1–2** | Red, Blue, Yellow, Gold, Silver, Crystal |
| **Gen 3** | Ruby, Sapphire, Emerald, FireRed, LeafGreen |
| **Gen 4** | Diamond, Pearl, Platinum, HeartGold, SoulSilver |
| **Gen 5** | Black, White, Black 2, White 2 |
| **Gen 6** | X, Y, Omega Ruby, Alpha Sapphire |
| **Gen 7** | Sun, Moon, Ultra Sun, Ultra Moon |
| **Gen 8** | Brilliant Diamond, Shining Pearl |
| **Rom hacks** | Unbound, Heart & Soul, Emerald Kaizo, Run & Bun, Renegade Platinum, Blaze Black 2 Redux, Volt White 2 Redux, Odyssey |

Want another rom hack? You can add it yourself: see
[Adding a rom hack](docs/contributing/adding-a-rom-hack.md).

## How the code and data are split

Nuzlify lives in two repositories:

| Repository | What's in it | Who can see it |
|---|---|---|
| **nuzlify** (this one) | All the code: the web app, the API, the save file parsers, the rom hack parsers, tests, and a small sample of game data | Everyone |
| **nuzlify-data** | The full game data: trainer rosters for every game, walkthrough order, route maps, rom hack data, and the Pokémon artwork | Maintainers |

The artwork belongs to Nintendo and isn't ours to license (see
[NOTICE.md](NOTICE.md)).

As a contributor:

- You can run the whole app and every test with the sample data: all of
  Pokémon Red, Blue and Yellow, the routes and trainers of every other
  Generation 2 to 5 game up to its second gym, the important trainers (gym
  leaders, Elite Four, rivals, bosses) and gyms of every game and rom hack,
  plus every Pokémon, move, ability, item and type.
- You can change any code, including the rom hack parsers.
- Data fixes come in as [Data fix issues](https://github.com/chris-tela/nuzlify/issues/new?template=data-fix.yml)
  and a maintainer applies them.
- New rom hacks come in as parsers; a maintainer runs them and stores the
  output.
- Tests that need data outside the sample are skipped, and a maintainer runs
  them against the full data.

## Quick start

You need [Python 3.12+](https://www.python.org/downloads/),
[Node.js 22](https://nodejs.org/) and [Docker](https://docs.docker.com/get-docker/)
(for PostgreSQL). On Windows, use WSL for the `make` commands, or follow
[Without make](#without-make).

```bash
git clone https://github.com/chris-tela/nuzlify.git
cd nuzlify

make setup   # creates .venv, installs Python and npm packages, copies .env.example to .env, copies in the sample data
make seed    # starts PostgreSQL in Docker, creates the tables, loads the sample data
make api     # the API, on http://localhost:8000
```

Then, in a second terminal:

```bash
make web     # the web app, on http://localhost:5173
```

Open <http://localhost:5173>, choose **Continue as Guest**, and start a Red or
Blue run. The API's interactive docs are at <http://localhost:8000/docs>.

Pokémon sprites and badges aren't in this repository. In development, the web
app serves each image from your disk when it's there and fetches it from
nuzlify.com when it isn't, so pages always show images. `python populate.py
sprites` puts the Pokémon sprites on your disk (see
[Adding more data](docs/contributing/populating-data.md)), and
`NUZLIFY_ART_URL` sends every image request somewhere else (see
[Configuration](#configuration)).

### Without make

```bash
python -m venv .venv
source .venv/bin/activate            # Windows: .venv\Scripts\activate
pip install -r requirements-dev.txt
cp .env.example .env                 # Windows: copy .env.example .env
python scripts/sync_data.py pull     # copies the sample data into place

docker compose up -d db              # or use your own PostgreSQL and edit .env
python scripts/dev_seed.py           # creates the tables and loads the sample data

PYTHONPATH=src/backend uvicorn src.backend.api.main:app --port 8000
# Windows (PowerShell): $env:PYTHONPATH="src/backend"; uvicorn src.backend.api.main:app --port 8000

cd src/frontend
npm ci
npm run dev
```

On Windows, don't add `--reload` to uvicorn; it doesn't reload the app
reliably there.

### Starting over

`python scripts/dev_seed.py --reset` (or `make reseed`) drops every table,
including your local accounts and runs, and loads the sample again.

## How the data works

Private data files sit at the same paths in both repositories, so the code
reads them from the same place whichever data you have. This repository
gitignores those paths, and a script copies data into them.

- **[`private-data.txt`](private-data.txt)** lists every private path, as glob
  patterns. It's the single source of truth: the `.gitignore` block, the copy
  script and the CI check all come from it.
- **[`sample-data/`](sample-data/)** holds the public sample, laid out at the
  same paths. [Its README](sample-data/README.md) explains what's in it.
- **[`scripts/sync_data.py`](scripts/sync_data.py)** copies data into place:

  ```bash
  python scripts/sync_data.py pull            # from sample-data/, or from $NUZLIFY_DATA_DIR if it's set
  python scripts/sync_data.py pull --clean    # remove private files first, then copy
  python scripts/sync_data.py status          # which data you have and where it came from
  python scripts/sync_data.py gitignore       # rewrite the .gitignore block after editing private-data.txt
  ```

- **Game data in the database** (Pokémon, moves, routes, trainers, gyms) comes
  from `sample-data/db/sample.sql`, which `scripts/dev_seed.py` loads. To add
  routes for more games, Pokémon sprites or gyms from public sources, see
  [Adding more data](docs/contributing/populating-data.md).

**Maintainers** with access to `nuzlify-data` point the script at their
checkout to get the full data:

```bash
git clone git@github.com:chris-tela/nuzlify-data.git ../nuzlify-data
NUZLIFY_DATA_DIR=../nuzlify-data python scripts/sync_data.py pull --clean
python scripts/dev_seed.py --reset --sql ../nuzlify-data/db-export/game-data-YYYY-MM-DD.sql.gz
```

To change private data, edit it in place, copy it back with
`python scripts/sync_data.py push --to ../nuzlify-data`, and commit it there.

## Project structure

```
nuzlify/
├── src/
│   ├── backend/                FastAPI app (Python)
│   │   ├── api/                  app entry point (main.py), routers/, schemas, save import, rate limits
│   │   ├── db/                   SQLAlchemy models, engine and session
│   │   ├── pokesave/             save file reader: detection, decryption and parsers for Gen 1-7
│   │   ├── populate*.py          loaders that fill the database from game data (maintainers)
│   │   └── tests/                pytest suite
│   ├── frontend/               React app (TypeScript, Vite)
│   │   ├── src/
│   │   │   ├── pages/            one file per page, plus guides/ and maps/
│   │   │   ├── features/         larger features: route map, public maps, catch flow
│   │   │   ├── components/       shared UI
│   │   │   └── platform/         browser storage, network and sign-in for the shared code
│   │   ├── edge/, middleware.ts  Vercel edge functions: site search, MCP server, Markdown pages
│   │   └── scripts/              build steps: prerendering guides and maps
│   ├── shared/                 logic for the web app and the coming mobile app, with no browser code:
│   │                             API client, data hooks, offline sync, damage calc, level caps, sprites
│   └── data/
│       └── rom_hacks/          one folder per rom hack: meta.json, README.md, parsers/
│           ├── _template/        start here to add a rom hack
│           └── schema/           JSON Schemas for rom hack data files
├── scripts/                    data tools: sync, seed, validation, generators and maintainer fixes
├── sample-data/                public sample data, copied into place by sync_data.py
├── docs/                       contributor guides, and the maintainers' full-data checks
├── private-data.txt            which paths are private
└── docker-compose.yml, Makefile, Dockerfile
```

## Running the tests

```bash
make test             # both suites
make test-backend     # python -m pytest src/backend/tests -q
make test-frontend    # cd src/frontend && npx vitest run
```

With the sample data, every test either passes or is **skipped** because it
needs data outside the sample. Pytest prints the skipped modules and the files
they need at the end of the run. The list lives in
[`src/backend/tests/private_data.py`](src/backend/tests/private_data.py); add
your test there if it needs private data.

Maintainers can run with `NUZLIFY_REQUIRE_FULL_DATA=1` to turn those skips into
failures, which catches files missing from the full data.

Other switches:

| Variable | Effect |
|---|---|
| `POKESAVE_REQUIRE_FIXTURES=1` | Save file tests fail instead of skipping when PKHeX or the real saves are missing |
| `POKESAVE_RUN_SLOW=1` | Run the long property-based save tests |
| `NUZLIFY_TEST_DATABASE_URL` | A local Postgres server (e.g. `postgresql://postgres:postgres@localhost:5432/postgres`). The rom hack loader tests create a scratch database on it, load the sample and drop it afterwards; without it they're skipped |

Save file tests marked `savegen` use PKHeX.Core; download it once with
`python scripts/fetch_pkhex.py`. On Linux and macOS this also needs
[Mono](https://www.mono-project.com/) or .NET.

Other checks CI runs:

```bash
make check-data                               # no private files committed, .gitignore up to date
python scripts/validate_romhack.py --all      # rom hack files match their schemas and use real species
cd src/frontend && npm run lint && npm run build
```

## Configuration

Settings are read from `.env` in the repository root (copy
[`.env.example`](.env.example)). The defaults work with `make db`.

| Variable | Default | What it does |
|---|---|---|
| `DATABASE_URL` | | Full PostgreSQL URL. When set, the `DATABASE_*` variables below are ignored |
| `DATABASE_HOSTNAME`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` | `localhost`, `5432`, `nuzlocketracker`, `postgres`, (empty) | Database connection |
| `ENVIRONMENT` | `development` | `production` turns on production checks (`SECRET_KEY` becomes required) |
| `SECRET_KEY` | | Signs login tokens. Generate one with `python -c "import secrets; print(secrets.token_hex(32))"` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` | | Google sign-in. Optional: guest accounts and username login work without it |
| `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` | | Sign in with Apple for the iOS app: the bundle ID, and the team, key ID and `.p8` contents from Apple. Optional |
| `FRONTEND_URL` | `http://localhost:5173` | Allowed origin for CORS, and where sign-in redirects back to |
| `DATA_RATE_LIMIT` | off | Rate limit for the public data endpoints, such as `60/minute` (see below) |
| `TRUST_PROXY_HEADERS` | off | `1` makes rate limits use `X-Forwarded-For`. Only behind a proxy you trust |
| `DATA_DAILY_GAME_LIMIT` | off | How many different games one client may load game data for per UTC day, such as `10` (see below) |
| `EDGE_SHARED_SECRET` | off | API: only serve game data to requests carrying this secret from Vercel. Web app (Vercel): the value it sends (see below) |
| `NUZLIFY_DATA_DIR` | | Path to a `nuzlify-data` checkout, for `sync_data.py pull` (maintainers) |
| `NUZLIFY_REQUIRE_FULL_DATA` | off (on for Vercel production builds) | `1` makes tests and the guide prerender fail, instead of skipping, when private data is missing |
| `VITE_API_BASE_URL` | | Web app only, set in `src/frontend/.env` or on Vercel: call the API at this URL instead of through the dev proxy |
| `NUZLIFY_ART_URL` | files on disk, then nuzlify.com | Web app dev server only, as an environment variable for `npm run dev`: send every sprite, badge and box art request to this URL instead |

### Rate limits

The endpoints that return bulk game data (trainers by game, important
trainers, route encounters, the route index and gyms by version) can be rate
limited per client with `DATA_RATE_LIMIT`. It takes
[slowapi limit strings](https://slowapi.readthedocs.io/) such as `60/minute`
or `1000/day;60/minute`. Leave it unset to turn the limits off, which is the
default for local work.

Behind a reverse proxy (Vercel, Railway, nginx), every request reaches the API
from the proxy's address, so per-client limits only work with
`TRUST_PROXY_HEADERS=1`. Only set that when the proxy overwrites
`X-Forwarded-For`; otherwise clients can pick their own key. Signup and login
have their own fixed limits.

`DATA_DAILY_GAME_LIMIT` caps how many *different* games one client can load
trainers, gyms and routes for in a UTC day. Trainers, gyms and routes of one
game count once, and a game the client already loaded today always loads
again. Past the cap the API answers `429` with `Retry-After` set to the
seconds until 00:00 UTC, and the web app says so instead of showing an error.
The count is kept in PostgreSQL (table `data_game_access`, created on first
use) so it holds across API workers. Clients are stored as a hash salted with
`SECRET_KEY` and the day, never as an address, and rows older than two days
are deleted. Signed-in players get the same cap, since guest accounts are free.

When the API host is reachable directly (as a `*.up.railway.app` domain is),
anyone can send their own `X-Forwarded-For` there. Set the same random value
as `EDGE_SHARED_SECRET` on both Vercel and the API: Vercel then adds it to
every `/api` request as the `x-nuzlify-edge-secret` header (a `routes`
transform in `vercel.json`), and the API only trusts `X-Forwarded-For`, and
only serves game data, on requests that carry it. Other requests for game
data get a `403`.

## API

The API is a FastAPI app under `/api`. Run it locally and open
<http://localhost:8000/docs> to see every endpoint with its parameters and
responses. The main groups:

| Prefix | What it covers |
|---|---|
| `/api/auth` | Sign up, log in, guest accounts, Google and Apple sign-in |
| `/api/users` | The signed-in user: profile, password, deleting the account |
| `/api/game-files` | Runs: create, update, delete; team, routes, gyms and trainers for a run; save file import |
| `/api/versions` | Supported games and their walkthrough order |
| `/api/routes` | Wild encounters by route |
| `/api/trainers`, `/api/gyms` | Trainer rosters and gym leaders |
| `/api/pokemon`, `/api/moves`, `/api/abilities`, `/api/items` | Reference data |

## Contributing

Bug fixes, features, docs, data fixes, new rom hacks and guides (new ones or
rewrites of existing ones) are all welcome.
[CONTRIBUTING.md](CONTRIBUTING.md) has the details. The short version:

1. **Find or open an issue** so nobody doubles up. Issues labelled
   `good first issue` are a good place to start.
2. **Set up** with the [Quick start](#quick-start).
3. **Make your change** on a branch, with tests.
4. **Run** `make test` and `make check-data`.
5. **Sign off your commits** with `git commit -s`. Nuzlify uses the
   [Developer Certificate of Origin](https://developercertificate.org/)
   instead of a CLA: the sign-off says you have the right to contribute the
   change under the AGPL.
6. **Open a pull request.** CI runs the tests, the build and the private data
   check, and the maintainer reviews it.

| You want to... | Start here |
|---|---|
| Fix wrong game data | [Data fix issue](https://github.com/chris-tela/nuzlify/issues/new?template=data-fix.yml), with a source |
| Add a rom hack | [Adding a rom hack](docs/contributing/adding-a-rom-hack.md) |
| Write or improve a guide | [Writing a guide](docs/contributing/writing-a-guide.md). Rewrites of existing guides are welcome too |
| Report a bug | [Bug report](https://github.com/chris-tela/nuzlify/issues/new?template=bug.yml) |
| Suggest a feature | [Feature request](https://github.com/chris-tela/nuzlify/issues/new?template=feature.yml) |
| Report a security problem | [SECURITY.md](SECURITY.md) (privately, please) |

Everyone taking part follows the [code of conduct](CODE_OF_CONDUCT.md).

## Deploying your own copy

nuzlify.com runs the web app on Vercel (`src/frontend`, with
[`vercel.json`](src/frontend/vercel.json) forwarding `/api` and art requests to
the API) and the API on Railway from the [`Dockerfile`](Dockerfile), with
PostgreSQL on Supabase.

The Docker image and the web build only contain the data that's on disk when
they're built, so run `python scripts/sync_data.py pull` first. With only the
sample data, your copy has Red, Blue and Yellow, the Generation 2 to 5
games up to their second gym, and the important trainers of every other game.
(nuzlify.com's own builds download the full data instead: both run
[`scripts/fetch_data.py`](scripts/fetch_data.py), which needs a
`NUZLIFY_DATA_TOKEN` with access to the private data and does nothing without
one.) Set `ENVIRONMENT=production`, `SECRET_KEY` and `FRONTEND_URL` for any
public deployment.

To slow down bulk copying of the game data (all off by default; see
[Rate limits](#rate-limits)):

1. Generate a secret with `python -c "import secrets; print(secrets.token_hex(32))"`
   and set it as `EDGE_SHARED_SECRET` on Vercel, then redeploy the web app.
   Until the API has it too, the API ignores the header.
2. On the API, set `TRUST_PROXY_HEADERS=1`, `EDGE_SHARED_SECRET` (the same
   value), `DATA_RATE_LIMIT=60/minute` and `DATA_DAILY_GAME_LIMIT=10`.

Only do this when the browser reaches the API through Vercel's `/api`
rewrite. A web build with `VITE_API_BASE_URL` pointing at the API host calls
it directly, without the secret, and every game-data request would get a
`403`. To rotate the secret, change it on Vercel and the API together.

Because the code is AGPL-3.0, if you run a modified copy for other people, you
need to offer them its source code.

## Licence

The code is licensed under the [GNU Affero General Public License v3.0](LICENSE).
Game data and artwork are not covered by that licence; see
[NOTICE.md](NOTICE.md). Nuzlify is a fan project and isn't affiliated with
Nintendo, The Pokémon Company, Creatures Inc. or GAME FREAK inc.
