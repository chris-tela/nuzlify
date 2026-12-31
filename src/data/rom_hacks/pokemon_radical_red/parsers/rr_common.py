"""Shared helpers for the Radical Red parsers: the official dex dump, names and levels.

source/dex.js is the data file behind https://dex.radicalred.net/ (a JavaScript
object, taken from the ROM). Its records point at each other by number:

* A species' ``abilities`` are [hidden, first, second], each an [ability, name]
  pair, because some abilities have several names (Solid Rock / Filter).
* Stats, IVs and EVs are in the game's order: HP, Atk, Def, Speed, Sp. Atk, Sp. Def.
* ``areas`` give, for each table, the level cap it opens at (index into ``caps``).
* A trainer's level over 100 is relative to that fight's cap (LEVEL_OFFSETS).
"""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from functools import lru_cache
from pathlib import Path

HACK_DIR = Path(__file__).resolve().parents[1]
ROOT = HACK_DIR.parents[3]
META = json.loads((HACK_DIR / "meta.json").read_text(encoding="utf-8"))
SOURCE_DIR = HACK_DIR / "source"
GAME = META["slug"]
REGION = META["region_name"]

NORMAL, HARDCORE = "Normal", "Hardcore"
# Mode -> (the dex's key for its teams, its place in a cap's [normal, hardcore] pair).
MODES = {NORMAL: ("normal", 0), HARDCORE: ("hardcore", 1)}

# Level codes, relative to the player's highest level ("Highest Lv -1" in the boss sheets),
# written for a player at the cap.
LEVEL_OFFSETS = {101: -2, 102: -1, 103: 0, 104: -3}
# In Normal the same codes are lower until the post-game ("Highest Lv -2" where Hardcore has
# "Highest Lv"), except at the League, which the Normal sheet gives as a flat 85.
NORMAL_OFFSET = -2
MAX_LEVEL = 100

STATS = ("hp", "attack", "defense", "speed", "special_attack", "special_defense")

# Dex spelling -> PokeAPI slug, where turning it into a slug isn't enough.
SPECIES_ALIASES = {
    "oinkologne-f": "oinkologne-female", "meowstic-f": "meowstic-female", "indeedee-f": "indeedee-female",
    "basculegion-f": "basculegion-female", "minior-meteor": "minior-red-meteor", "minior": "minior-red",
    "necrozma-dusk-mane": "necrozma-dusk", "necrozma-dawn-wings": "necrozma-dawn",
    "darmanitan-galar": "darmanitan-galar-standard", "screamtail": "scream-tail",
    "tauros-paldea-combat": "tauros-paldea-combat-breed", "tauros-paldea-aqua": "tauros-paldea-aqua-breed",
    "tauros-paldea-blaze": "tauros-paldea-blaze-breed", "squawkabilly-white": "squawkabilly-white-plumage",
    "ogerpon-wellspring": "ogerpon-wellspring-mask", "ogerpon-hearthflame": "ogerpon-hearthflame-mask",
    "ogerpon-cornerstone": "ogerpon-cornerstone-mask", "toxtricity-mega": "toxtricity-amped-gmax",
    **{f"pikachu-{cap}": f"pikachu-{cap}-cap"
       for cap in ("original", "hoenn", "sinnoh", "unova", "kalos", "alola", "partner")},
}
# Names the game shortens to fit 16 letters, and typos.
ABILITY_ALIASES = {
    "neutralize-gas": "Neutralizing Gas", "supremeoverlord": "Supreme Overlord",
    "orichalcumpulse": "Orichalcum Pulse", "thermalexchange": "Thermal Exchange",
    "watercompaction": "Water Compaction", "electromrphosis": "Electromorphosis",
    "valiant-shield": "Dauntless Shield", "wandering-soul": "Wandering Spirit",
    "alchemic-power": "Power of Alchemy", "bone-zone": "Bone Zone",
}
MOVE_ALIASES = {
    "drain-kiss": "Draining Kiss", "disarm-cry": "Disarming Voice", "flower-guard": "Flower Shield",
    "crafty-guard": "Crafty Shield", "prism-laser": "Prismatic Laser", "inferno-parade": "Infernal Parade",
    "soupercell-slam": "Supercell Slam", "vise-grip": "Vice Grip",
}
ITEM_ALIASES = {
    "blastoisnite": "Blastoisinite", "charzardite-x": "Charizardite X", "charzardite-y": "Charizardite Y",
    "houndoomnite": "Houndoominite", "aerodactlite": "Aerodactylite", "kangaskanite": "Kangaskhanite",
    "necrozium-z": "Ultranecrozium Z", "leek-stick": "Leek", "fight-memory": "Fighting Memory",
    "rusty-sword": "Rusted Sword", "rusty-shield": "Rusted Shield", "silverpowder": "Silver Powder",
    "brightpowder": "Bright Powder", "upgrade": "Up-Grade",
    "jacoba-berry": "Jaboca Berry", "marang-berry": "Maranga Berry",
}


def write_json(rel: str, data: dict) -> None:
    path = HACK_DIR / rel
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"wrote {rel}")


def source_path(name: str) -> Path:
    path = SOURCE_DIR / name
    if not path.is_file():
        raise SystemExit(f"missing {path}: see README.md for the download links")
    return path


def load_workbook(name: str):
    import openpyxl

    return openpyxl.load_workbook(source_path(name), data_only=True, read_only=True)


_JS_TOKEN = re.compile(r"""'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|([{,]\s*)([A-Za-z_$][\w$]*|\d+)\s*:""")


def parse_js(text: str) -> dict:
    """A JavaScript object literal (bare keys, either kind of quote) as a dict."""
    def as_json(m: re.Match) -> str:
        if m.group(4) is not None:
            return f'{m.group(3)}"{m.group(4)}":'
        body = m.group(1) if m.group(1) is not None else m.group(2)
        return json.dumps(re.sub(r"\\(?:u([0-9a-fA-F]{4})|(.))",
                                 lambda e: chr(int(e.group(1), 16)) if e.group(1) else e.group(2), body))

    return json.loads(_JS_TOKEN.sub(as_json, text.strip().rstrip(";")))


@lru_cache(maxsize=1)
def dex() -> dict:
    return parse_js(source_path("dex.js").read_text(encoding="utf-8"))


def slugify(name: str) -> str:
    text = unicodedata.normalize("NFD", name.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", "-", re.sub(r"['’.:]", "", text)).strip("-")


# Species names

@lru_cache(maxsize=1)
def official_species() -> dict[str, str]:
    """Every PokeAPI species or form name -> the all_pokemon row that has it."""
    sys.path.insert(0, str(ROOT / "scripts"))
    import validate_romhack

    rows, forms = set(), {}
    sql = validate_romhack.SPECIES_SQL.read_text(encoding="utf-8")
    for block in re.findall(r"^INSERT INTO public\.all_pokemon .*?;$", sql, re.M | re.S):
        for line in block.splitlines():
            m = validate_romhack._ALL_POKEMON_ROW.match(line)
            if not m:
                continue
            name = m.group(1).replace("''", "'").lower()
            rows.add(name)
            for form in json.loads(m.group(2).replace("''", "'")):
                forms.setdefault(str(form).lower(), name)
    return {**forms, **{name: name for name in rows}}


def species_slug(record: dict) -> str:
    """PokeAPI slug of a dex species; the dex's own name for a form only this hack has."""
    slug = slugify(record["key"])
    slug = SPECIES_ALIASES.get(slug, slug)
    official = official_species()
    if slug not in official and slug.endswith("-mega"):
        # The hack turns Gigantamax forms into Mega Evolutions.
        slug = next((s for s in (slug[:-4] + "gmax",) if s in official), slug)
    return official.get(slug, slug)


def base_slug(record: dict) -> str | None:
    """The real species a hack-only form belongs to (Feebas-Sevii -> feebas)."""
    if species_slug(record) in official_species():
        return None
    return official_species().get(slugify(record["name"]))


def slug_of(species_id: int) -> str:
    return species_slug(dex()["species"][str(species_id)])


# Abilities

def ability_name(pair: list[int]) -> str | None:
    record = dex()["abilities"].get(str(pair[0]))
    return title_ability(record["names"][pair[1]]) if record else None


def title_ability(name: str) -> str:
    return ABILITY_ALIASES.get(slugify(name), name.strip())


def species_abilities(record: dict) -> list[str]:
    """First, second and hidden ability, without gaps or repeats."""
    hidden, first, second = record["abilities"]
    return list(dict.fromkeys(a for a in (ability_name(p) for p in (first, second, hidden)) if a))


def slot_ability(record: dict, slot: int) -> str | None:
    """The ability a trainer's Pokémon has: 0 hidden, 1 first, 2 second, 3 either ordinary one."""
    hidden, first, second = record["abilities"]
    wanted = {0: (hidden, first), 1: (first,), 2: (second, first), 3: (first,)}[slot]
    return next((a for a in (ability_name(p) for p in wanted) if a), None)


def move_name(move_id: int) -> str:
    name = dex()["moves"][str(move_id)]["name"]
    return MOVE_ALIASES.get(slugify(name), name)


def item_name(name: str) -> str:
    return ITEM_ALIASES.get(slugify(name), name)


# Types and stats

def type_name(type_id: int) -> str:
    return dex()["types"][str(type_id)]["name"].lower()


def species_types(record: dict) -> list[str]:
    return list(dict.fromkeys(type_name(t) for t in record["type"]))


def stat_table(values: list[int]) -> dict[str, int]:
    return dict(zip(STATS, values))


# Mega Evolutions

MEGA_METHOD, MEGA_BY_MOVE = 254, 2


def mega_forms(record: dict) -> list[tuple[str | None, dict]]:
    """(stone, dex species) of each Mega Evolution; the stone is None for one that needs a move."""
    out = []
    for method, what, target, how in record.get("evolutions") or []:
        if method == MEGA_METHOD:
            stone = None if how == MEGA_BY_MOVE else dex()["items"][str(what)]["name"]
            out.append((stone, dex()["species"][str(target)]))
    return out


# Level caps

def caps() -> list[tuple[str, int, int]]:
    """(key, Normal cap, Hardcore cap) in story order."""
    return [(key, *c["cap"]) for key, c in sorted(dex()["caps"].items(), key=lambda kv: kv[1]["ID"])]


def level_for(code: int, cap: int, offset: int = 0) -> int:
    """`offset` lowers the levels relative to the cap (see NORMAL_OFFSET), not the fixed ones."""
    return min(MAX_LEVEL, cap + LEVEL_OFFSETS[code] + offset if code in LEVEL_OFFSETS else code)
