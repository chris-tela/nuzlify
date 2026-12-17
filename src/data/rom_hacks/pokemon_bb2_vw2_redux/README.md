# Pokemon Blaze Black 2 / Volt White 2 Redux dataset

Data for [BB2/VW2 Redux v1.4.1](https://smilingzero.github.io/BlazeBlack2ReduxWiki/)
(AphexCubed + Drayano) in the shape the tracker stores for the mainline games.

Two independent axes:

| Axis | Values | Tracker model |
|---|---|---|
| Difficulty | Easy / Normal / Challenge | `trainer.difficulty` / `gym.difficulty` like Unbound. Easy is derived from Normal. |
| Species patch | Complete / Classic | Overlay like Renegade Platinum. Wiki is Complete only. Classic is Gen 8 lookup. |

## Regenerating

Clone the wiki, then run the parsers:

```
cd src/data/rom_hacks/pokemon_bb2_vw2_redux
git clone --depth 1 https://github.com/SmilingZero/BlazeBlack2ReduxWiki.git source/wiki
cd parsers
python parse_all.py
cd ../../../../backend && python populate_bb2_vw2_redux.py
```

## Conventions

* Slugs `blaze-black-2-redux` and `volt-white-2-redux`; generation 14 / region 15 / version ids 104 and 105.
* Mechanics generation is **8**. Complete overlay sits in front of that.
* Route names are lowercase with spaces (`route 20`, `castelia sewers`).
* Season rates use `season-spring` / `season-summer` / `season-autumn` / `season-winter` when they differ; identical seasons collapse to `default`.
* Dark grass is a separate method (`dark-grass`), not merged with walk.
* Version exclusives (Basculin, Zangoose/Seviper, Rufflet/Vullaby) are not merged into one slot.
* Gym badge art is reused from Black 2.
* Colress's custom machines (F-00, MT, UFO, MT2) are kept on the trainer card but have no `all_pokemon` row, so damage-calc stats are missing for those slots.
* Some legendary locations in `legendary.md` are prose-only and land as empty `location`; they still appear in specials JSON.
