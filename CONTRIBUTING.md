# Contributing to Nuzlify

Thanks for helping out. This page covers how to get set up, what you can work
on, and how changes get merged. If anything here is unclear, ask on
[Discord](https://discord.gg/6SWTENNcaM) or in an issue.

## Ways to help

| You want to... | Do this |
|---|---|
| Report a bug | Open a [Bug report](https://github.com/chris-tela/nuzlify/issues/new?template=bug.yml) |
| Fix wrong game data (a trainer's team, an encounter, a route's order) | Open a [Data fix](https://github.com/chris-tela/nuzlify/issues/new?template=data-fix.yml) issue. Data isn't edited by pull request; see below |
| Write a new guide, or rewrite or improve an existing one | Read [Writing a guide](docs/contributing/writing-a-guide.md), then open a [Guide](https://github.com/chris-tela/nuzlify/issues/new?template=guide.yml) issue. Rewrites of existing guides are as welcome as new ones |
| Add a rom hack | Read [Adding a rom hack](docs/contributing/adding-a-rom-hack.md), then open a [New rom hack](https://github.com/chris-tela/nuzlify/issues/new?template=new-rom-hack.yml) issue |
| Fix a bug or build a feature | Comment on the issue so nobody doubles up, then open a pull request |
| Improve docs | Open a pull request straight away |

Issues labelled `good first issue` are small and well described.

## Getting set up

Follow the [Quick start](README.md#quick-start) in the README. In short:

```bash
make setup   # Python venv, npm packages, .env, sample data
make seed    # starts Postgres in Docker and loads the sample data
make api     # API on http://localhost:8000
make web     # web app on http://localhost:5173 (second terminal)
```

You'll be working with the **sample data**: all of Pokémon Red, Blue and
Yellow, the routes and trainers of every other Generation 2 to 5 game up to
its second gym, the important trainers (gym leaders, Elite Four, rivals,
bosses) and gyms of every game and rom hack, plus every Pokémon, move, item
and ability. That's enough to work on almost anything in
the app. See [sample-data/README.md](sample-data/README.md). To add the routes
of any main-series game, Pokémon sprites and more from PokeAPI, see
[Adding more data](docs/contributing/populating-data.md).

## What you can and can't change

The code is public. Most of the game data (trainer rosters, walkthrough
order, route maps, rom hack data, Nintendo artwork) lives in a separate private
repository and is gitignored here. The full list is in
[`private-data.txt`](private-data.txt).

That means:

- **Code changes:** go ahead, anywhere.
- **Data changes:** open a Data fix issue with the source. A maintainer applies
  it to the private data. A pull request that adds a private file fails the
  `check-data` CI job.
- **Rom hacks:** you write the parsers (public), a maintainer runs them and
  stores the output (private). See
  [Adding a rom hack](docs/contributing/adding-a-rom-hack.md).
- **Changes that only show with the full data** (say, a bug that only happens in
  Platinum): fix it against the code, describe how you checked it, and say in
  the pull request that it needs a full-data check. A maintainer runs it.

## Making a change

1. Fork the repository and create a branch from `main`.
2. Make your change. Keep a pull request to one thing; small ones get reviewed
   faster.
3. Add or update tests (see below).
4. Run `make test` and `make check-data`.
5. Commit with a sign-off (`git commit -s`, see below) and open a pull request.
   The template asks what you changed and how you tested it.

### Branches

There is one long-lived branch, `main`, and it is kept releasable. Everything
else is a short-lived branch for one pull request:

- Branch from the latest `main` and name it after the change, for example
  `fix-hgss-route-32` or `guide-emerald-kaizo`. The name doesn't need a prefix.
- Keep it up to date by merging or rebasing `main` into it. Either is fine.
- Nobody pushes to `main` directly. It only changes through pull requests, and
  it can't be force-pushed or deleted.
- A pull request is merged by the maintainer once its checks pass. The branch
  is deleted after it merges.

There are no `develop` or release branches.

CI runs the backend tests, the frontend lint, tests and build, and the private
data check on every pull request. The maintainer reviews every change.

A script also screens the diff against a list of patterns, such as network
access or new dependencies, and posts the matching lines as a "data-safety
screen" comment. Findings don't mean anything is wrong with your change. If it needs the full data, the maintainer
reviews it and runs the full-data tests on your exact commit. The results
(pass/fail and the names of failing tests, never logs) are posted on the pull
request. See [Full-data checks](docs/maintainers/full-data-pr-checks.md).

## Tests

```bash
make test-backend    # pytest, src/backend/tests
make test-frontend   # vitest, src/frontend
```

Some tests need data that isn't in the sample. They're **skipped**, not failed,
and pytest lists the skipped modules at the end of the run. The list of what
each test needs is in `src/backend/tests/private_data.py`. When you add a test
that needs private data, add it there too.

Save file tests have their own switches: `@pytest.mark.savegen` tests need
PKHeX (`python scripts/fetch_pkhex.py`), and `@pytest.mark.slow` tests run only
with `POKESAVE_RUN_SLOW=1`.

## Code style

- **Python:** follow the style of the file you're in. Type hints on new
  functions, and a docstring that says what a function is for.
- **TypeScript and React:** `npm run lint` (ESLint) and `npm run format`
  (Prettier) in `src/frontend`. The lint check has some older warnings, so CI
  reports lint results without failing on them for now; please don't add new
  ones.
- **Commit messages:** a short summary line in the imperative ("Fix level cap
  for Roxanne"), then a blank line and the why, if it isn't obvious.

## Sign your commits (DCO)

Nuzlify uses the [Developer Certificate of Origin](https://developercertificate.org/)
instead of a contributor licence agreement. By adding a `Signed-off-by` line to
a commit, you confirm you wrote the change (or have the right to submit it) and
that it can be shared under the project's licence, AGPL-3.0.

Add the line automatically with `-s`:

```bash
git commit -s -m "Fix level cap for Roxanne"
```

It uses the name and email from your git config. If you forgot, sign the last
commit with `git commit --amend -s --no-edit`, or every commit on your branch
with `git rebase --signoff main`.

## Licence

By contributing, you agree your contribution is licensed under the
[AGPL-3.0](LICENSE). Game data and artwork aren't covered by it; see
[NOTICE.md](NOTICE.md).

## Code of conduct

Be kind. The [code of conduct](CODE_OF_CONDUCT.md) applies everywhere the
project lives, including Discord.
