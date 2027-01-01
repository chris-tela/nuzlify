"""Build special_encounters.json: gifts, eggs and one-time encounters.

Transcribed from Drayano's Special Event Guide (v1.05, link in meta.json), which
is prose. Level 0 means the guide gives none.
"""
from __future__ import annotations

from sgss_common import META, SG, SS, species_slug, write_json

BADGES = "Needs all 16 badges."
CHAMPION = "After the Elite Four."
QUIZ = "Pick one of three from the quiz in the Pokemon Center."

# (Pokémon, method, location, level, note[, game]). No location: it roams.
EVENTS = [
    *[(p, "gift", "new bark town", 5, "Starter; pick one of three.") for p in ("Chikorita", "Cyndaquil", "Totodile")],
    ("Eevee", "gift", "route 30", 5, "From Cynthia, outside Mr. Pokemon's house."),
    *[(p, "gift", "violet city", 0, QUIZ) for p in ("Bulbasaur", "Charmander", "Squirtle")],
    ("Togepi", "gift-egg", "violet city", 0, "Same as in HeartGold and SoulSilver."),
    *[(p, "gift", "azalea town", 0, QUIZ) for p in ("Treecko", "Torchic", "Mudkip")],
    ("Spiritomb", "static", "azalea town", 20, "Drop Cynthia's Odd Keystone into the well."),
    *[(p, "gift", "goldenrod city", 0, QUIZ) for p in ("Turtwig", "Chimchar", "Piplup")],
    ("Castform", "gift", "goldenrod city", 25, "From Bill, after meeting him in Ecruteak City."),
    ("Spearow", "gift", "goldenrod city", 0, "Same as in HeartGold and SoulSilver."),
    ("Rotom", "static", "new bark town", 20, "In the TV at home, after the Plain Badge."),
    ("Sudowoodo", "squirt-bottle", "route 36", 25, "Needs the SquirtBottle."),
    ("Lapras", "static", "union cave b2f", 25, "Fridays, after the Fog Badge."),
    ("Raikou", "static", None, 40, "Roams Johto after the Burned Tower."),
    ("Entei", "static", None, 40, "Roams Johto after the Burned Tower."),
    ("Shuckle", "gift", "cianwood city", 0, "Same as in HeartGold and SoulSilver."),
    ("Pikachu", "gift", "cianwood city", 0, "Knows Surf and Fly. Lead with a Pokemon at full friendship."),
    ("Riolu", "gift-egg", "mahogany town", 0, "From Riley."),
    ("Tyrogue", "gift", "mt mortar b1f", 0, "From the Karate King."),
    ("Gyarados", "static", "lake of rage", 40, "Shiny."),
    ("Dragonair", "gift", "dragons den", 45, "From the Elder. Knows Extreme Speed."),
    ("Ho-Oh", "static", "bell tower roof", 50, None, SG),
    ("Ho-Oh", "static", "bell tower roof", 70, "In Kanto.", SS),
    ("Lugia", "static", "whirl islands b3f", 50, None, SS),
    ("Lugia", "static", "whirl islands b3f", 70, "In Kanto.", SG),
    ("Regirock", "static", "mt mortar b1f", 40, CHAMPION),
    ("Regice", "static", "ice path b2f", 40, CHAMPION),
    ("Registeel", "static", "dark cave blackthorn side", 40, CHAMPION),
    ("Latias", "static", None, 35, "Roams Kanto.", SG),
    ("Latios", "static", None, 35, "Roams Kanto.", SS),
    ("Latios", "static", "vermilion city", 40, "Needs the Soul Dew. One chance.", SG),
    ("Latias", "static", "vermilion city", 40, "Needs the Soul Dew. One chance.", SS),
    ("Suicune", "static", "route 25", 40, "Last stop of its trail."),
    ("Snorlax", "pokeflute", "route 11", 60, "Needs the Kanto radio card."),
    *[(p, "static", "sinjoh ruins", 50, "Needs the Red Chain.") for p in ("Uxie", "Mesprit", "Azelf")],
    *[(p, "static", "tohjo falls", 60, f"{BADGES} Pick one of five on the radio. Shiny.")
      for p in ("Dragonite", "Tyranitar", "Salamence", "Metagross", "Garchomp")],
    ("Articuno", "static", "seafoam islands b4f", 60, None),
    ("Zapdos", "static", "route 10", 60, BADGES),
    ("Heatran", "static", "cinnabar island", 70, BADGES),
    ("Moltres", "static", "cinnabar gym", 60, f"{BADGES} Catch Heatran first."),
    ("Mewtwo", "static", "cerulean cave b1f", 75, BADGES),
    ("Mew", "static", "viridian forest", 45, BADGES),
    ("Celebi", "static", "ilex forest", 45, f"{BADGES} Needs the Azure Flute. One chance."),
    ("Jirachi", "static", "mt mortar b1f", 45, f"{BADGES} Needs the Azure Flute. One chance."),
    ("Shaymin", "static", "national park", 45, f"{BADGES} Needs the Azure Flute."),
    ("Deoxys", "static", "route 3", 60, f"{BADGES} Between midnight and 4 a.m."),
    ("Cresselia", "static", "mt moon outside", 50, BADGES),
    ("Darkrai", "static", "new bark town", 50, f"{BADGES} Needs the Lunar Wing."),
    ("Manaphy", "gift-egg", "route 40", 0, BADGES),
    ("Regigigas", "static", "mt silver 1f back room", 75, f"{BADGES} Bring Regirock, Regice and Registeel."),
    *[(p, "static", "sinjoh ruins", 70, f"{BADGES} Catch Uxie, Mesprit and Azelf first.")
      for p in ("Dialga", "Palkia", "Giratina")],
    ("Groudon", "static", "embedded tower", 50, "After Red."),
    ("Kyogre", "static", "embedded tower", 50, "After Groudon."),
    ("Rayquaza", "static", "embedded tower", 75, "After Kyogre."),
    ("Arceus", "static", "sinjoh ruins", 0, "Needs every other Pokemon and all 16 Plates. One chance."),
]


def entry(name: str, method: str, location: str | None, level: int, note: str | None, game: str | None = None) -> dict:
    return {
        "pokemon_name": name, "slug": species_slug(name),
        "category": "gift" if method.startswith("gift") else "static", "method": method,
        "location": location, "level": level, "note": note, "game_names": [game] if game else [SG, SS],
    }


def main() -> None:
    write_json("locations/special_encounters.json", {
        "game": META["game"], "source": META["sources"]["special_events"],
        "encounters": [entry(*e) for e in EVENTS],
    })


if __name__ == "__main__":
    main()
