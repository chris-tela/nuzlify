"""Build battle.json: the moves, abilities and Mega Evolutions Radical Red adds or changes.

A move is listed when the dex disagrees with the official data the app has
(sample-data/db/sample.sql). What a move or ability does to damage beyond its
numbers isn't in the dex; those rules come from the hack's own calculator
(https://calc.radicalred.net/, mechanics/gen789 and the RR_PATCH in data/moves).
"""
from __future__ import annotations

import json
import re

from rr_common import (HACK_DIR, ROOT, STATS, ability_name, dex, item_name, mega_forms, move_name, slugify, species_abilities,
                       species_slug, species_types, stat_table, type_name, write_json)

CATEGORIES = {0: "physical", 1: "special", 2: "status"}
SPREAD_TARGETS = {8, 32}
VARIABLE_POWER = 1  # Low Kick, Gyro Ball, ...: a formula decides
HIDDEN_POWER_BP = 60

# Move flags the hack changes (RR_PATCH). Kicks and bones are flags only this hack has.
KICKS = ["aqua-step", "blaze-kick", "double-kick", "high-horsepower", "high-jump-kick", "jump-kick", "low-kick",
         "low-sweep", "mega-kick", "pyro-ball", "rolling-kick", "stomp", "triple-arrows", "triple-axel",
         "triple-kick", "trop-kick"]
FLAGS = {
    "aerial-ace": {"slicing": False}, "cross-poison": {"slicing": False}, "false-swipe": {"slicing": True},
    "secret-sword": {"slicing": True}, "shadow-claw": {"slicing": True}, "sonic-slash": {"slicing": True, "wind": True},
    "armor-cannon": {"pulse": True}, "octazooka": {"pulse": True}, "flash-cannon": {"pulse": True, "bullet": True},
    "snipe-shot": {"pulse": True, "bullet": True}, "spike-cannon": {"bullet": True},
    "surging-strikes": {"punch": False}, "wicked-blow": {"punch": False}, "aqua-fang": {"contact": True, "bite": True},
}
HITS = {"beat-up": [2, 5]}
DRAINS = {"leech-fang"}
DOUBLES_ON_STATUS = {"bitter-malice"}
# Power when the user is slower than twice the target's Speed, at least twice, at least three times.
SPEED_POWER = {"sonic-slash": [80, 120, 140]}

# Official abilities that do something else here; the app shows the dex's text for them.
REWORKED = {
    "Bad Dreams", "Battle Bond", "Defeatist", "Flower Gift", "Ice Body", "Illuminate", "Illusion", "Liquid Voice",
    "Magma Armor", "Quick Feet", "Transistor", "Water Compaction",
}
# What they do to damage. "power" is the attacker's, "takes" the defender's.
ABILITY_RULES = {
    "blubber-defense": {"calc_as": "Multiscale"},
    "cash-splash": {"calc_as": "Water Bubble"},
    "fatal-precision": {"power": {"super_effective": True, "multiplier": 1.2}},
    "feline-prowess": {"power": {"category": "special", "multiplier": 2}},
    "liquid-voice": {"power": {"flag": "sound", "multiplier": 1.2}},
    "mountaineer": {"immune_to": ["rock"]},
    # The second hit does half damage.
    "oraoraoraora": {"power": {"flag": "punch", "multiplier": 1.5}},
    "primal-armor": {"takes": {"super_effective": True, "multiplier": 0.5}},
    "sage-power": {"power": {"category": "special", "multiplier": 1.5}},
    "striker": {"power": {"moves": KICKS, "multiplier": 1.3}},
    # 50%; the official ability gives 30%.
    "transistor": {"boost": {"types": ["electric"], "multiplier": round(1.5 / 1.3, 4)}},
    "water-compaction": {"takes": {"types": ["water"], "multiplier": 0.5}},
}

# Calyrex's two abilities share one name, so one text has to cover both.
ABILITY_TEXTS = {"as-one": "Unnerve, plus Chilling Neigh (Calyrex-Ice) or Grim Neigh (Calyrex-Shadow)."}

_MOVE_ROW = re.compile(r"\((\d+), '((?:[^']|'')*)', '([a-z]+)', (NULL|\d+), (NULL|\d+), (NULL|\d+), "
                       r"'(\w+)', (NULL|'(?:[^']|'')*'), \d+, (NULL|-?\d+)\)")


def official_moves() -> dict[str, dict]:
    sql = (ROOT / "sample-data" / "db" / "sample.sql").read_text(encoding="utf-8")

    def num(v: str) -> int | None:
        return int(v) if v not in ("NULL", "0") else None

    return {name: {"type": type_, "power": num(power), "pp": num(pp), "accuracy": num(acc), "category": cat,
                   "priority": num(pri) or 0}
            for _, name, type_, power, pp, acc, cat, _, pri in _MOVE_ROW.findall(sql)}


def official_abilities() -> set[str]:
    sql = (ROOT / "sample-data" / "db" / "sample.sql").read_text(encoding="utf-8")
    return {name for block in re.findall(r"^INSERT INTO public\.ability .*?;$", sql, re.M | re.S)
            for name in re.findall(r"^\t\(\d+, '([^']+)'", block, re.M)}


def official_items() -> set[str]:
    sql = (ROOT / "sample-data" / "db" / "sample.sql").read_text(encoding="utf-8")
    return {name for block in re.findall(r"^INSERT INTO public\.item .*?;$", sql, re.M | re.S)
            for name in re.findall(r"^\t\(\d+, '([^']+)'", block, re.M)}


def is_playable(move: dict) -> bool:
    """Leaves out placeholders, Struggle and the dex's own names for Z-Moves and Max Moves."""
    if move["name"] in ("-", "Placeholder", "Struggle") or str(move["type"]) not in dex()["types"]:
        return False
    return move["ID"] < first_z_move()


def first_z_move() -> int:
    return min(m["ID"] for m in dex()["moves"].values() if m["name"].startswith("Z-Move"))


def signed(priority: int) -> int:
    return priority - 256 if priority > 127 else priority


def move_row(move: dict) -> dict:
    category = CATEGORIES[move["split"]]
    variable = category != "status" and move["power"] <= VARIABLE_POWER
    return {
        "name": move_name(move["ID"]), "type": type_name(move["type"]), "category": category,
        "power": None if category == "status" or variable else move["power"],
        "accuracy": move["accuracy"] or None, "pp": move["pp"], "effect": move["description"].strip(),
        "priority": signed(move["priority"]),
    }


def is_changed(row: dict, official: dict) -> bool:
    keys = ["type", "category", "accuracy", "pp", "priority"]
    if row["power"] is not None:
        keys.append("power")
    return any(row[k] != official[k] for k in keys)


def build_moves() -> dict[str, dict]:
    official = official_moves()
    out = {}
    for move in dex()["moves"].values():
        if not is_playable(move):
            continue
        row = move_row(move)
        slug = slugify(row["name"])
        known = official.get(slug)
        if known and slug not in FLAGS and not is_changed(row, known):
            continue
        if known:
            row["extends"] = row["name"]
            if row["category"] != "status" and row["power"] is None:
                # The calculator finds its power formula by the official name.
                row |= {"power": known["power"], "calc_as": row["name"]}
        elif move["target"] in SPREAD_TARGETS:
            row["spread"] = True
        if slug in SPEED_POWER:
            row |= {"power": SPEED_POWER[slug][0], "speed_power": SPEED_POWER[slug]}
        if slug in HITS:
            row["hits"] = HITS[slug]
        if slug in FLAGS:
            row["flags"] = FLAGS[slug]
        if slug in DRAINS:
            row["drain"] = True
        if slug in DOUBLES_ON_STATUS:
            row["doubles_on_status"] = True
        if not row["priority"] and not (known and known["priority"]):
            del row["priority"]
        out[slug] = row
    return dict(sorted((out | hidden_powers()).items()))


def hidden_powers() -> dict[str, dict]:
    """Hidden Power once per type: the trainers' teams name the type theirs has."""
    base = move_row(next(m for m in dex()["moves"].values() if m["name"] == "Hidden Power"))
    del base["priority"]
    types = [t["name"].lower() for t in dex()["types"].values()]
    return {f"hidden-power-{t}": {**base, "name": f"Hidden Power {t.capitalize()}", "type": t,
                                  "power": HIDDEN_POWER_BP}
            for t in types if t not in ("normal", "fairy") and t.isalpha()}


def build_abilities() -> dict[str, dict]:
    official = official_abilities()
    reworked = {slugify(a) for a in REWORKED}
    out = {}
    for species in dex()["species"].values():
        for pair in species["abilities"]:
            name = ability_name(pair)
            slug = slugify(name or "")
            if not name or slug in out or (slug in official and slug not in reworked | set(ABILITY_RULES)):
                continue
            text = ABILITY_TEXTS.get(slug) or dex()["abilities"][str(pair[0])]["description"].strip()
            out[slug] = {"name": name, "effect": text, **ABILITY_RULES.get(slug, {})}
    missing = set(ABILITY_RULES) - set(out)
    if missing:
        raise SystemExit(f"no Pokémon in the dex has {sorted(missing)}")
    return dict(sorted(out.items()))


# Items that do something else in Radical Red, after the dex's descriptions.
REWORKED_ITEMS = {
    "electirizer": "Held by Electivire: boosts its Fighting-type moves.",
    "magmarizer": "Held by Magmortar: its Fire-type moves lower the target's Speed and cover it in tar.",
    "reaper-cloth": "Held by Dusknoir: its moves can't miss.",
    "up-grade": "Held by Porygon-Z: raises its Speed, but it can't use the same move twice in a row.",
    "burnt-seed": "Held by Sunflora: boosts its Fire-type moves.",
    "leek": "Held by Farfetch'd: raises its critical-hit ratio and its Speed.",
    "soul-dew": "Held by Latios or Latias: boosts its Psychic- and Dragon-type moves.",
}
# Held items the app's own list doesn't have.
NEW_ITEMS = {
    "booster-energy": "Held: activates Protosynthesis or Quark Drive without sun or Electric Terrain. Used up.",
    "punching-glove": "Held: boosts punching moves and stops them making contact.",
    "loaded-dice": "Held: moves that hit several times hit more often.",
    "silver-powder": "Held: boosts Bug-type moves.",
    "bright-powder": "Held: lowers the accuracy of moves aimed at the holder.",
    "utility-umbrella": "Held: protects the holder from the effects of weather.",
    "room-service": "Held: lowers the holder's Speed when Trick Room starts.",
    "jaboca-berry": "Held: hurts an attacker that hits the holder with a physical move. Used up.",
    "kee-berry": "Held: raises Defense when a physical move hits the holder. Used up.",
    "maranga-berry": "Held: raises Special Defense when a special move hits the holder. Used up.",
    "teal-mask": "Held by Ogerpon: keeps it in its Grass-type form.",
    "wellspring-mask": "Held by Ogerpon: makes it Grass and Water and boosts its moves by 20%.",
    "hearthflame-mask": "Held by Ogerpon: makes it Grass and Fire and boosts its moves by 20%.",
    "cornerstone-mask": "Held by Ogerpon: makes it Grass and Rock and boosts its moves by 20%.",
    "rusted-sword": "Held by Zacian: turns it into its Crowned Sword form.",
    "rusted-shield": "Held by Zamazenta: turns it into its Crowned Shield form.",
    "red-orb": "Held by Groudon: turns it into Primal Groudon.",
    "eternamax-orb": "Held by Eternatus: turns it into its Eternamax form.",
}


def build_items(megas: list[dict], held: set[str]) -> dict[str, dict]:
    """Held items the app's list lacks, or that the hack changed."""
    official, text = official_items(), {**NEW_ITEMS, **REWORKED_ITEMS}
    stones: dict[str, list[str]] = {}
    for mega in megas:
        stones.setdefault(mega["item"], []).append(mega["species"])
    out = {}
    for item in dex()["items"].values():
        name = item_name(item["name"])
        slug = slugify(name)
        if slug in official and slug not in REWORKED_ITEMS:
            continue
        if slug in text:
            effect = text[slug]
        elif slug in stones:
            who = " or ".join(s.replace("-", " ").title() for s in sorted(set(stones[slug]))[:1])
            effect = f"Held by {who}: lets it Mega Evolve."
        elif slug in held or name.endswith(" Z"):
            effect = item["description"].strip()
        else:
            continue
        out[slug] = {"name": name, "effect": effect}
    missing = {slugify(h) for h in held} - official - set(out)
    if missing:
        raise SystemExit(f"items without a description: {sorted(missing)}")
    return dict(sorted(out.items()))


# Forms an item gives in battle. Arceus, Silvally and Ogerpon only change type, and are species of their own.
NOT_MEGAS = {"Arceus", "Silvally", "Ogerpon"}


def build_megas() -> list[dict]:
    out = []
    for species in dex()["species"].values():
        if species["name"] in NOT_MEGAS:
            continue
        for stone, form in mega_forms(species):
            if stone is None:
                continue  # Rayquaza's needs a move, not an item
            stats = stat_table(form["stats"])
            out.append({
                "item": slugify(item_name(stone)), "species": species_slug(species), "form": species_slug(form),
                "types": species_types(form), "ability": species_abilities(form)[0],
                "base_stats": {k: stats[k] for k in STATS},
            })
    return out


def type_chart() -> dict[str, dict[str, float]]:
    """attacker -> defender -> multiplier, leaving out the neutral ones."""
    multipliers = {20: 2, 5: 0.5, 1: 0}
    ids = [t for t, v in dex()["types"].items() if any(v["matchup"])]
    return {type_name(int(a)): {type_name(int(d)): multipliers[dex()["types"][a]["matchup"][int(d)]] for d in ids
                                if dex()["types"][a]["matchup"][int(d)] in multipliers}
            for a in ids}


def fight_effects(trainers: list[dict]) -> list[dict]:
    """The rules of single fights, from the trainers parse_trainers.py wrote."""
    return [{"battle_order": t["battle_order"], **({"difficulty": t["difficulty"]} if t["difficulty"] else {}),
             "effect": t["fight_label"]} for t in trainers if t["fight_label"]]


def main() -> None:
    trainers = json.loads((HACK_DIR / "trainers" / "trainers.json").read_text(encoding="utf-8"))["trainers"]
    moves, abilities, megas = build_moves(), build_abilities(), build_megas()
    items = build_items(megas, {p["item"] for t in trainers for p in t["pokemon"] if p["item"]})
    write_json("battle.json", {
        "note": "Generated by parsers/parse_battle.py. The type chart is the official one.",
        "replaces_type": {}, "type_chart": type_chart(), "moves": moves, "abilities": abilities,
        "items": items, "megas": megas,
        "fight_effects": fight_effects(trainers),
    })
    print(f"  {len(moves)} moves, {len(abilities)} abilities, {len(items)} items, {len(megas)} Mega Evolutions")


if __name__ == "__main__":
    main()
