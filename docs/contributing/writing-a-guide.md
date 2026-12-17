# Writing a guide

Nuzlify has a free Nuzlocke guide for every supported game at
[nuzlify.com/guides](https://nuzlify.com/guides). Guides are one of the easiest
things to contribute: if you know a game well, you can write or improve one
without touching the rest of the app.

**Rewrites and improvements are as welcome as new guides.** If an existing
guide has a mistake, weak strategy, unclear writing or a section missing, fix
it. If you think a guide should be written again from scratch, say so in an
issue and do it.

## Contents

- [What a guide is](#what-a-guide-is)
- [What makes a good guide](#what-makes-a-good-guide)
- [1. Claim it first](#1-claim-it-first)
- [2. Set up](#2-set-up)
- [3a. Writing a new guide](#3a-writing-a-new-guide)
- [3b. Rewriting or improving a guide](#3b-rewriting-or-improving-a-guide)
- [4. Preview it](#4-preview-it)
- [5. Writing standards](#5-writing-standards)
- [6. Test and open the pull request](#6-test-and-open-the-pull-request)

## What a guide is

A guide is a hand-written React page, one per game, in
[`src/frontend/src/pages/guides/`](../../src/frontend/src/pages/guides/). Each
has two files:

| File | What it holds |
|---|---|
| `<Game>GuidePage.tsx` | The page: page metadata, the text, and where each trainer card and route card goes |
| `<game>Data.ts` | The table of contents (section ids and titles), and for some games the level caps |

The text is yours. Two kinds of content come from the game data instead, so
you place them but don't type them out:

- **Trainer cards** (`<TrainerCard>`) show a boss's full team: levels, moves,
  items, abilities. The page loads them with `useImportantTrainers('<game>')`
  and picks one by name with `nthTrainer` or `trainersNamed`
  ([`guideTrainers.ts`](../../src/frontend/src/pages/guides/guideTrainers.ts)).
- **Route cards** (`<GuideRouteCard routeName="..." gameName="..." />`) show
  a route's wild encounters, collapsed until the reader opens them.

So a guide never has a team or an encounter table typed into it. If a team is
wrong, that's a [Data fix](https://github.com/chris-tela/nuzlify/issues/new?template=data-fix.yml),
not a guide change.

Guides are also **prerendered**: at build time, the full page is rendered to
static HTML so search engines and anything else that doesn't run JavaScript
gets the whole guide. That uses the files in [How the build renders a guide](#how-the-build-renders-a-guide).

The shared building blocks are in
[`GuideComponents.tsx`](../../src/frontend/src/pages/guides/GuideComponents.tsx):

| Component | Use it for |
|---|---|
| `SectionHeading` | Every `h2`. Takes the section `id` (matching the table of contents), the `title`, and optionally a `badge` ("Stone Badge") and a `levelCap` |
| `Paragraph` | Body text |
| `Tip` | A short callout, usually starting with a bold label: **Key encounters:**, **Key strategy:**, **Catch before this fight:** |
| `TypeBadgeInline` | A type badge inside a heading or sentence |
| `SpriteImg` | A Pokémon sprite (starter cards) |
| `StartNuzlockeButton` | The "Start This Nuzlocke" button under the contents |
| `BackToGuides`, `BackToTop`, `RelatedLinks` | Page furniture every guide has |

`StarterTypes` and `StarterVerdict` in
[`StarterBadges.tsx`](../../src/frontend/src/pages/guides/StarterBadges.tsx)
make the starter cards.

## What makes a good guide

Look at [Run & Bun](../../src/frontend/src/pages/guides/RunAndBunGuidePage.tsx)
for a long, thorough guide and [Red & Blue](../../src/frontend/src/pages/guides/RBGuidePage.tsx)
for a short, plain one. Most guides follow the same shape:

1. **Overview.** What's different about this game for a Nuzlocke: its
   mechanics (Gen 1's Special stat, Gen 4's physical/special split), and for a
   rom hack what it changes from the base game.
2. **Level caps** (rom hacks, and games with official caps). A table of each
   boss and its cap, plus a `levelCap` on each gym's `SectionHeading`. Run &
   Bun and Emerald Kaizo do this.
3. **Starter selection.** One card per starter with its types, a verdict
   (Recommended, Solid, Strong, Challenging) and one or two sentences on why:
   which early bosses it beats and which it struggles with.
4. **One section per gym**, in the order the player meets them. Each has a
   paragraph on what the leader's team does, a `Tip` naming the encounters
   that answer it and where to catch them, route cards for those places, and
   the leader's trainer card.
5. **Other bosses** that end runs: rivals, evil team admins, and in rom hacks
   any trainer harder than the gym before it.
6. **Elite Four and Champion**, one `h3` per member with their types, a
   paragraph on the threats, and their trainer card.
7. **Nuzlocke tips.** Five or so `Tip`s on mechanics and habits that save
   runs in this game.

What separates a good guide from an adequate one:

- **It's specific.** "Geodude and Onix take 4x damage from Water and Grass
  moves" beats "use a Water type". Name the moves and abilities that cause
  trouble, and the levels.
- **It names the encounters.** For each fight, which Pokémon the player can
  actually have by then, where to catch them, and when they evolve. A counter
  that's only available after the fight doesn't help.
- **It's honest about risk.** Say what a recommended counter is weak to on
  that team ("but Azumarill's Fairy moves are 4x effective on it").
- **It's for the version on the page.** Gen 3 Fire moves are special; Gen 4
  Fire Punch is physical. A rom hack's teams aren't the base game's.

## 1. Claim it first

Open a [Guide issue](https://github.com/chris-tela/nuzlify/issues/new?template=guide.yml)
before you start, for a new guide or a rewrite. Say which game, what you plan
to write or change, and your sources. A maintainer confirms nobody else is on
it and, for a new guide, agrees the URL slug with you.

For a typo or a one-sentence correction, skip the issue and open a pull
request straight away.

## 2. Set up

You don't need the API or a database to write a guide. You need Node.js 22 and
the sample data:

```bash
python scripts/sync_data.py pull     # copies the sample data into place
cd src/frontend
npm ci
```

If you have Docker and want the whole app running, follow the
[Quick start](../../README.md#quick-start) instead (`make setup`, `make seed`,
`make api`, `make web`); see [Preview it](#4-preview-it) for what that adds.

## 3a. Writing a new guide

### Copy a guide

Pick the existing guide closest to yours: the same generation, or for a rom
hack, one with level caps (Run & Bun, Emerald Kaizo) or difficulty modes
(Unbound, Blaze Black 2 Redux). Copy both of its files under new names:

```bash
cd src/frontend/src/pages/guides
cp RunAndBunGuidePage.tsx MyHackGuidePage.tsx
cp runAndBunData.ts myHackData.ts
```

Then, in the copy:

- Rename the component (`export function MyHackGuidePage`) and point the
  import at your data file.
- Set the game slug passed to `useImportantTrainers`, `GuideRouteCard` and
  `StartNuzlockeButton` (`red`, `emerald`, `run-and-bun`: the `game_name` the
  API uses).
- Fill in `usePageMeta`: title, description, `canonical`
  (`https://nuzlify.com/guides/<slug>`), `ogImage`, and the Article's
  `headline`, `description`, `datePublished` and `dateModified` (today).
  Update the `buildGuideBreadcrumb` call and `RelatedLinks currentSlug`.
- Write `TABLE_OF_CONTENTS`. Each `id` must match a `SectionHeading id` on the
  page.
- Replace the text, and place trainer cards and route cards.

**Finding trainer names.** Trainer cards match on `trainer_name`, and names
differ by game: `Brock` in Red, `Leader Roxanne` in Emerald, `Giovanni 3` for
the third Giovanni fight in Red. To see the names, look at the snapshot for
your game (see [Trainer snapshots](#trainer-snapshots)):

```bash
node -e "for (const t of require('./guide-data/red.json')) console.log(t.trainer_name, '@', t.location)"
```

Use `nthTrainer(trainers, 'Maxie', 2)` for the second fight against the same
name, and `trainersNamed(trainers, 'Rival 1', 'Pallet Town')` for every
variant of one fight (one per starter, or per version). A name that doesn't
match renders nothing, so check every card shows up.

**Finding route names.** `routeName` is the route's name in that game's data,
and the style differs by game (`viridian-forest` and `kanto-route-24` in Red,
`route 102` in Run & Bun). Copy names from another guide for the same game,
or look the place up on the game's route map at `/maps/<game>`. A route card
with an unknown name, or with no wild encounters, renders nothing.

### Register it

A guide is listed in six places. The
[`guideRegistration.test.ts`](../../src/frontend/src/pages/guides/guideRegistration.test.ts)
test checks the first five and tells you which one you missed.

| File | Add |
|---|---|
| `src/frontend/src/pages/guides/guideList.ts` | An entry in `GUIDES`: title, path, generation, region, cover image paths, year. The `/guides` page lists guides in this order |
| `src/frontend/src/App.tsx` | A lazy import (`named(() => import(...))`) next to the other guides, and a `<Route path="/guides/<slug>" ...>` |
| `src/frontend/src/ssr/guides.tsx` | An import and an entry in `GUIDES`: `'/guides/<slug>': { game: '<game>', Page: MyHackGuidePage }`. Add `difficulty` if the page picks one (see the file's comments) |
| `src/frontend/scripts/prerender.mjs` | A route with the page's title, description, canonical, `ogImage` and JSON-LD (copy a neighbour and keep it the same as `usePageMeta`), and a short `staticContent` summary. Also add the guide to the `/guides` route's `ItemList` and its `<ul>` |
| `src/frontend/public/sitemap.xml` | A `<url>` with the guide's address and today's date as `lastmod` |
| `src/frontend/src/features/publicMaps/guideMaps.ts` | The guide's slug and its map's id, if the game has a public map. This adds the "Route map" link at the bottom of the guide |

Two places link a player's run to its guide: `GAME_TO_GUIDE` in
`src/frontend/src/pages/DashboardPage.tsx` and
`src/frontend/src/pages/GameFilesPage.tsx`. Add your game's slug (every
version, such as `ruby` and `sapphire`) to both.

**Cover art** (`/images/games/<game>.webp`) is Nintendo artwork and private.
Don't add it to the repository; reference the path in `guideList.ts`,
`ogImage` and the hero `<img>`, and a maintainer adds the file to the private
data. In `npm run dev`, cover art you don't have loads from nuzlify.com.

### Trainer snapshots

The prerender can't call the API, so it reads each guide's trainers from a
snapshot: `src/frontend/guide-data/<game>.json`, or
`<game>.<difficulty>.json` for a guide that picks a difficulty. A snapshot is
what `GET /api/trainers/<game>/important` returns.
[`scripts/export-guide-trainers.mjs`](../../src/frontend/scripts/export-guide-trainers.mjs)
writes them:

```bash
cd src/frontend
node scripts/export-guide-trainers.mjs emerald                  # from nuzlify.com
GUIDE_API=http://localhost:8000 node scripts/export-guide-trainers.mjs red   # from your local API
```

Snapshots are **private data** (`src/frontend/guide-data/**` in
[`private-data.txt`](../../private-data.txt)). They're gitignored, and
`make check-data` fails a pull request that adds one. The sample data includes
snapshots for the games it covers (see
[sample-data/README.md](../../sample-data/README.md)); for other games you can
export one from nuzlify.com to preview locally, as above. It only reads the
same public endpoint the guide page calls in the browser. Don't commit it: a
maintainer refreshes the real snapshots from the full data.

### How the build renders a guide

`npm run build` runs, in order: the type check, the app build, a second build
of [`src/ssr/guides.tsx`](../../src/frontend/src/ssr/guides.tsx) into
`dist-ssr/guides.js`, and
[`scripts/prerender.mjs`](../../src/frontend/scripts/prerender.mjs). The
prerender uses
[`scripts/prerender-guides.mjs`](../../src/frontend/scripts/prerender-guides.mjs)
to render each guide with its snapshot standing in for the API, strips it down
to plain content, and writes it into `dist/guides/<slug>/index.html` (and a
Markdown copy, `index.md`).

**When a snapshot is missing**, the build doesn't fail. It prints

```
No guide-data/emerald.json: /guides/emerald keeps its short static summary.
```

and that page's static HTML gets only the `staticContent` summary from
`prerender.mjs`. With the sample data you'll see that line for every game
outside the sample; that's expected. Only Vercel production builds (or
`NUZLIFY_REQUIRE_FULL_DATA=1`) fail on a missing snapshot.

## 3b. Rewriting or improving a guide

All of these are welcome, from one sentence to the whole page:

- **Corrections:** a wrong type matchup, a move a Pokémon doesn't learn, an
  encounter that isn't on that route in that version.
- **Better strategy:** a counter the guide missed, a threat it doesn't warn
  about, encounters that are actually available before the fight.
- **Clearer writing:** shorter sentences, less jargon, a better order.
- **Missing sections:** level caps, rival fights, evil team bosses, a tips
  section.
- **Full rewrites,** when a guide needs more than edits. Open a
  [Guide issue](https://github.com/chris-tela/nuzlify/issues/new?template=guide.yml)
  first and say what you'd change, so the work isn't wasted.

Edit the guide's `<Game>GuidePage.tsx` and `<game>Data.ts` in place. Rules for
changes to an existing guide:

- **Keep the URL.** Don't rename the path, file or component. Other sites and
  search engines link to `/guides/<slug>`.
- **Keep section ids where you can.** Links point at `#gym-3`. If you split or
  merge sections, keep the gym ids (`gym-1` to `gym-8`, `elite-four`) as they
  are.
- **Update `dateModified`** in `usePageMeta` and in the guide's route in
  `prerender.mjs` for a substantive change, and bump `GUIDE_CONTENT_UPDATED`
  in `scripts/prerender-guides.mjs` and the guide's `lastmod` in
  `sitemap.xml`. Not for a typo.
- **Keep the title and description in step** between `usePageMeta` and
  `prerender.mjs` if you change them.

What the maintainer checks in a guide change:

- Facts against the sources you gave, especially for the game's generation or
  hack version.
- That every trainer card and route card still shows up.
- That the strategy is sound for a Nuzlocke (no "just overlevel", no
  counters the player can't have yet).
- That it reads like the other guides (see the standards below).
- That `npm run build` renders it in full with the full data.

## 4. Preview it

There are three ways to look at your guide, depending on what you have.

**Dev server, no API** (`npm run dev`, open
`http://localhost:5173/guides/<slug>`). Shows your text, headings, contents
and starter cards, with hot reload. Without the API running, **trainer cards
and route cards don't appear**, and the browser console shows failed `/api`
requests. That's expected; use it for writing, then check the cards with one
of the next two.

**Build output, no API.** With a snapshot for your game in `guide-data/`
(from the sample, or exported as above):

```bash
npm run build
```

Then read `dist/guides/<slug>/index.md`. It's the whole guide as Markdown,
including each trainer card as a table, so it's the quickest way to check that
every trainer name matched. Route cards aren't in it, because they load in the
browser.

**Dev server with the API** (`make seed`, `make api`, `make web`, which need
Docker). The full page with trainer cards and route cards, for the games in
the sample data. Other games aren't in the sample database, so their cards
stay empty locally; check those against the build output, and say in your
pull request that it needs a full-data check.

## 5. Writing standards

**Sources.** Every fact should be checkable. For mainline games, Bulbapedia,
Serebii and the game's data are good sources. For a rom hack, use the hack's
own documentation for that version: a trainer doc, mechanics changes list or
the decomp. Put your sources in the issue or pull request, not on the page.
Don't copy text from other guides or wikis; write it in your own words.

**Accuracy.** Check type matchups, abilities, and when a Pokémon learns a move
or evolves for that generation. Mechanics change between games: the
physical/special split (Gen 4), Fairy (Gen 6), abilities (Gen 3). When a
rom hack changes something, say so. If you aren't sure, leave it out.

**Spoilers.** A Nuzlocke guide is a planning tool, so boss teams, levels and
locations are the point. Avoid story spoilers that don't affect the run, such
as plot twists or a character's identity, beyond what a section heading
already gives away.

**Tone.** Plain, direct and specific, like the existing guides:

- Write "Pokemon" without the accent in guide text, as the other guides do,
  and capitalise move, Pokémon, type and place names (Thunder Wave, Route 24).
- Level numbers as digits: "Level 14".

**Accessibility.**

- Use `SectionHeading` for every section (`h2`) and an `h3` for a subsection
  such as an Elite Four member. Don't skip levels or use bold text as a
  heading.
- Give every image an `alt` that says what it shows ("Pokemon Red cover art");
  `SpriteImg` does this for you.
- Don't rely on colour alone: a type badge always has its name in it, and a
  verdict has its word.
- Tables need a header row (`<th>`), like the Run & Bun level cap table.
- Link text should make sense on its own: "the Run & Bun route map", not
  "click here".

**Images.** Don't commit Nintendo or Game Freak artwork: sprites, box art,
badges or screenshots of the games. All of it lives in the private data (see
[NOTICE.md](../../NOTICE.md)). Use `SpriteImg` and the existing
`/images/games/...` paths, which load from the private data. If your guide
needs an image that doesn't exist yet, describe it in the issue and a
maintainer adds it. Diagrams you made yourself, with no game art in them, are
fine.

## 6. Test and open the pull request

From `src/frontend`:

```bash
npx vitest run     # includes guideRegistration.test.ts
npm run lint       # don't add new warnings
npm run build      # type check, build and prerender
```

From the repository root, `make check-data` (or
`python scripts/check_no_private_data.py`) confirms you aren't committing a
snapshot or art.

Commit with a sign-off, as for any change (see
[Sign your commits](../../CONTRIBUTING.md#sign-your-commits-dco)):

```bash
git commit -s -m "Add a Pokemon Example Nuzlocke guide"
```

Checklist for the pull request:

- [ ] It links the Guide issue (`Fixes #123`).
- [ ] For a new guide, it's registered in all six places, and
      `guideRegistration.test.ts` passes.
- [ ] Every trainer card shows up (checked in `dist/guides/<slug>/index.md` or
      the running app), or you've said which you couldn't check.
- [ ] Your sources are listed in the pull request.
- [ ] No snapshot (`guide-data/`) or artwork is committed.
- [ ] `npx vitest run` and `npm run build` pass.
- [ ] Every commit is signed off (`git commit -s`).

After it's merged, a maintainer refreshes the trainer snapshots from the full
data, adds any cover art, and checks the deployed page.
