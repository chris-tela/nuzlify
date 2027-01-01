"""Build trainers.json and gyms.json from the community trainer spreadsheet.

A tab is a grid of team blocks. Each block starts at a "Pokemon:" label with the
team in the next six columns; the rows under it are labelled Level:, Ability:,
Item: and Moves: (four rows). The trainer's name is above, on the block's own
column. Variants of one fight sit side by side.
"""
from __future__ import annotations

import re

from sgss_common import META, SOURCE_DIR, ability_name, species_slug, write_json

TEAM = 6
JOHTO, LEAGUE = "Johto Gym Leaders", "Pokemon League"
KANTO, RIVALS, ROCKET = "Kanto Gym Leaders & PKMN Traine", "Rivals", "Team Rocket"

# Gen 4 spellings and the sheet's typos -> the app's move names.
MOVE_ALIASES = {
    "Faint Attack": "Feint Attack", "Hi Jump Kick": "High Jump Kick", "Mud Slap": "Mud-Slap",
    "DragonBreath": "Dragon Breath", "Selfdestruct": "Self-Destruct",
}
ITEM_ALIASES = {"Pasho Berry": "Passho Berry"}
# "Silver [Chikorita]" is the team built around Silver's own starter, which beats yours.
STARTER_BEATEN_BY = {"Chikorita": "Totodile", "Cyndaquil": "Chikorita", "Totodile": "Cyndaquil"}

BADGES = [
    ("Falkner", "Violet City", "Zephyr", "Flying"), ("Bugsy", "Azalea Town", "Hive", "Bug"),
    ("Whitney", "Goldenrod City", "Plain", "Normal"), ("Morty", "Ecruteak City", "Fog", "Ghost"),
    ("Chuck", "Cianwood City", "Storm", "Fighting"), ("Jasmine", "Olivine City", "Mineral", "Steel"),
    ("Pryce", "Mahogany Town", "Glacier", "Ice"), ("Clair", "Blackthorn City", "Rising", "Dragon"),
    ("Brock", "Pewter City", "Boulder", "Rock"), ("Misty", "Cerulean City", "Cascade", "Water"),
    ("Lt. Surge", "Vermilion City", "Thunder", "Electric"), ("Janine", "Fuchsia City", "Soul", "Poison"),
    ("Erika", "Celadon City", "Rainbow", "Grass"), ("Sabrina", "Saffron City", "Marsh", "Psychic"),
    ("Blaine", "Cinnabar Island", "Volcano", "Fire"), ("Blue", "Viridian City", "Earth", None),
]


def gym_fight(name: str) -> tuple:
    town = next(town for leader, town, _, _ in BADGES if leader == name)
    gym = town.rsplit(" ", 1)[0] + " Gym"
    tab = JOHTO if [b[0] for b in BADGES].index(name) < 8 else KANTO
    return (tab, name, f"Leader {name}", "Gym Leader", gym, gym.lower(), "gym_leader", f"hgss_{sprite_key(name)}")


def sprite_key(name: str) -> str:
    return re.sub(r"[^a-z]+", "_", name.lower()).strip("_")


def rival(heading: str, location: str, key: str) -> tuple:
    return (RIVALS, heading, "Rival Silver", "Rival", location, key, "rival", "hgss_silver")


def rocket(name: str, heading_place: str, location: str, key: str) -> tuple:
    return (ROCKET, f"{name} ({heading_place})", f"Executive {name}", "Team Rocket Executive", location, key,
            "evil_team_admin", f"hns_{name.lower()}_hns")


def league(name: str, title: str, tag: str, rematch: bool = False) -> tuple:
    heading = f"Champion {name}" if title == "Champion" else name
    return (LEAGUE, f"{heading} (Rematch)" if rematch else heading, f"{title} {name}", title, "Indigo Plateau",
            "indigo plateau", tag, f"hgss_{name.lower()}")


ELITE = [("Will", "Elite Four", "elite_four"), ("Koga", "Elite Four", "elite_four"),
         ("Bruno", "Elite Four", "elite_four"), ("Karen", "Elite Four", "elite_four"),
         ("Lance", "Champion", "champion")]
TOWER = ("Goldenrod Radio Tower", "goldenrod radio tower")

# Every fight in story order: (tab, heading in the sheet, name, class, location,
# location key, importance, sprite). The sheet groups fights by trainer and gives
# no order, so this follows HeartGold's story and the levels.
STORY = [
    rival("Passerby Boy (Cherrygrove City)", "Cherrygrove City", "cherrygrove city"),
    gym_fight("Falkner"),
    rocket("Proton", "Slowpoke Well", "Slowpoke Well", "slowpoke well"),
    rival("Silver (Azalea Town)", "Azalea Town", "azalea town"),
    gym_fight("Bugsy"), gym_fight("Whitney"),
    rival("Silver (Burned Tower)", "Burned Tower", "burned tower"),
    gym_fight("Morty"), gym_fight("Chuck"),
    rocket("Petrel", "Cliff Cave", "Cliff Cave", "cliff cave"),
    rocket("Ariana", "Route 47", "Route 47", "route 47"),
    rocket("Archer", "Safari Zone Gate", "Safari Zone Gate", "safari zone gate"),
    gym_fight("Jasmine"),
    rocket("Petrel", "Team Rocket HQ", "Team Rocket HQ", "team rocket hq"),
    rocket("Ariana", "Team Rocket HQ", "Team Rocket HQ", "team rocket hq"),
    gym_fight("Pryce"),
    rocket("Petrel", "Radio Tower", *TOWER),
    rival("Silver (Goldenrod City)", "Goldenrod City", "goldenrod tunnel"),
    rocket("Proton", "Radio Tower", *TOWER), rocket("Ariana", "Radio Tower", *TOWER),
    rocket("Archer", "Radio Tower", *TOWER),
    (ROCKET, "Rocket Boss Giovanni (Radio Tower)", "Rocket Boss Giovanni", "Rocket Boss", *TOWER,
     "evil_team_leader", "hns_giovanni_hns"),
    gym_fight("Clair"),
    rival("Silver (Victory Road)", "Victory Road", "victory road"),
    *[league(*member) for member in ELITE],
]
POST_GAME = [
    gym_fight("Brock"),
    rival("Silver (Mt. Moon)", "Mt. Moon", "mt moon"),
    *[gym_fight(name) for name in ("Misty", "Lt. Surge", "Janine", "Erika", "Sabrina", "Blaine", "Blue")],
    rival("Silver (Pokemon League) [Mondays & Wednesdays]", "Indigo Plateau", "indigo plateau"),
    *[league(*member, rematch=True) for member in ELITE],
    (KANTO, "PKMN Trainer Red", "PKMN Trainer Red", "PKMN Trainer", "Mt. Silver", "mt silver", "post_game", "hgss_red"),
    rival("Silver (Cerulean Cave)", "Cerulean Cave", "cerulean cave"),
]
OPTIONAL = {"Silver (Pokemon League) [Mondays & Wednesdays]", "Silver (Cerulean Cave)", "PKMN Trainer Red"}


def clean(value) -> str:
    return re.sub(r"\s+", " ", str(value)).strip() if value is not None else ""


def value_or_none(text: str) -> str | None:
    return None if text in ("", "None", "-") else text


def read_block(rows: list[list[str]], r: int, c: int) -> list[dict]:
    """The team whose "Pokemon:" label is at (r, c)."""
    labels: dict[str, int] = {}
    for i in range(r + 1, min(r + 9, len(rows))):
        label = rows[i][c]
        if label == "Pokemon:":
            break
        if label.endswith(":"):
            labels.setdefault(label[:-1].lower(), i)

    def cell(label: str, x: int, below: int = 0) -> str:
        return rows[labels[label] + below][x] if label in labels else ""

    team = []
    for x in range(c + 1, c + 1 + TEAM):
        name = rows[r][x]
        if not name:
            continue
        moves = [value_or_none(cell("moves", x, i)) for i in range(4)] if "moves" in labels else []
        team.append({
            "name": name, "lookup_name": species_slug(name), "level": int(float(cell("level", x))),
            "ability": ability_name(cell("ability", x)), "item": ITEM_ALIASES.get(cell("item", x), value_or_none(cell("item", x))), "nature": None,
            "moves": [MOVE_ALIASES.get(m, m) for m in moves if m], "ivs": None, "evs": None,
        })
    return team


def parse_tab(rows: list[list[str]]) -> dict[str, list[tuple[str, list[dict]]]]:
    """Heading -> [(label right above the team, team)], for every heading on a tab.

    Side by side blocks of one fight share the heading in the first column; blocks
    with their own heading (a rematch) are listed under it.
    """
    width = max(len(r) for r in rows) + TEAM + 1
    rows = [r + [""] * (width - len(r)) for r in rows]
    out: dict[str, list[tuple[str, list[dict]]]] = {}
    heading = ""
    previous = -1
    for r, cells in enumerate(rows):
        starts = [c for c, text in enumerate(cells) if text == "Pokemon:"]
        for c in starts:
            above = [rows[i][c] for i in range(previous + 1, r)
                     if rows[i][c] and not rows[i][c].endswith(":") and not rows[i][c].startswith("#")]
            label = above[-1] if above else ""
            if c == starts[0]:
                heading = above[0] if above else heading
            variant = "[" in label or label == "Silver"
            out.setdefault(heading if variant else label, []).append((label, read_block(rows, r, c)))
        if starts:
            previous = r
    return out


def fights(tabs: dict[str, dict], entry: tuple, post_game: bool) -> list[dict]:
    tab, heading, name, trainer_class, location, key, importance, sprite = entry
    if heading not in tabs[tab]:
        raise SystemExit(f"{tab}: no fight headed {heading!r}; found {sorted(tabs[tab])}")
    rematch = "(Rematch)" in heading
    out = []
    for label, team in tabs[tab][heading]:
        own = re.search(r"\[(Chikorita|Cyndaquil|Totodile)\]", label)
        yours = STARTER_BEATEN_BY[own.group(1)] if own else None
        ident = re.sub(r"[^A-Z0-9]+", "_", f"SGSS_{name}_{location}{'_REMATCH' if rematch else ''}"
                                           f"{'_' + yours if yours else ''}".upper()).strip("_")
        out.append({
            "id": ident, "trainer_name": name, "trainer_class": trainer_class,
            "sprite": f"data/sprites/{sprite}.webp", "location": location, "location_key": key,
            "is_double_battle": False, "starter_filter": yours, "fight_label": "Rematch" if rematch else None,
            "is_post_game": post_game, "is_rematch": rematch, "optional": rematch or heading in OPTIONAL,
            "importance": importance, "pokemon": team,
        })
    return out


def build(tabs: dict[str, dict]) -> list[dict]:
    out = [f for e in STORY for f in fights(tabs, e, False)] + [f for e in POST_GAME for f in fights(tabs, e, True)]
    for i, t in enumerate(out, 1):
        t["battle_order"] = i
    return out


def build_gyms(trainers: list[dict]) -> list[dict]:
    leaders = {t["trainer_name"]: t["id"] for t in trainers if t["importance"] == "gym_leader"}
    return [{
        "gym_number": i, "location": town, "location_key": town.lower(), "trainer_name": name,
        "leader_trainer_id": leaders[f"Leader {name}"], "badge_name": f"{badge} Badge",
        "badge_type": f"{type_} type Pokémon" if type_ else None, "badge_source": f"heartgold_{i}",
    } for i, (name, town, badge, type_) in enumerate(BADGES, 1)]


def load_tabs() -> dict[str, dict]:
    import openpyxl

    path = SOURCE_DIR / "trainers.xlsx"
    if not path.is_file():
        raise SystemExit(f"missing {path}: see README.md for the download links")
    wb = openpyxl.load_workbook(path, data_only=True, read_only=True)
    return {tab: parse_tab([[clean(v) for v in r] for r in wb[tab].iter_rows(values_only=True)])
            for tab in (JOHTO, LEAGUE, KANTO, RIVALS, ROCKET)}


def main() -> None:
    tabs = load_tabs()
    trainers = build(tabs)
    used = {(e[0], e[1]) for e in STORY + POST_GAME}
    unused = [(tab, h) for tab, found in tabs.items() for h in found if (tab, h) not in used]
    if unused:
        raise SystemExit(f"fights in the sheet that STORY and POST_GAME leave out: {unused}")
    write_json("trainers/trainers.json",
               {"game": META["game"], "source": META["sources"]["trainers"], "trainers": trainers})
    write_json("trainers/gyms.json", {"game": META["game"], "gyms": build_gyms(trainers)})
    print(f"  {len(trainers)} battles")


if __name__ == "__main__":
    main()
