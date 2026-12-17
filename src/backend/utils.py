import requests
import re
from PIL import Image
import io

# locations orderd in a playthrough format (scraped from bulbapedia)

YELLOW_LOCATIONS_ORDERED = ["Pallet Town", "Route 1", "Viridian City", "Pallet Town (revisited)", "Route 2 (West)",
"Viridian Forest", "Pewter City", "Pewter Gym", "Route 3", "Mt. Moon", "Route 4", "Cerulean City", "Cerulean Gym", "Route 24", "Route 25", "Route 5",
"Route 6", "Vermilion City", "S.S. Anne", "Vermilion Gym", "Route 11", "Diglett's Cave", "Route 2 (East)", "Pewter Museum of Science", "Route 9", "Route 10 (North)",
"Rock Tunnel", "Route 10 (South)", "Lavender Town", "Route 8", "Route 7",
"Celadon City", "Celadon Gym", "Rocket Hideout", "Pokémon Tower", "Saffron City", "Silph Co.", "Saffron Gym",
"Route 16", "Route 17", "Route 18", "Fuchsia City", "Fuchsia Gym", "Safari Zone", "Route 12", "Route 13", "Route 14", "Route 15", "Route 19", "Route 20 (East)", "Seafoam Islands", "Route 20 (West)",
"Cinnabar Island", "Pokémon Lab", "Pokémon Mansion", "Cinnabar Gym", "Route 21", "Power Plant", "Viridian Gym",
"Route 22", "Route 23", "Victory Road", "Indigo Plateau", "Cerulean Cave"]

RED_BLUE_LOCATIONS_ORDERED = ["Pallet Town", "Route 1", "Viridian City", "Pallet Town (Revisited)", "Route 2 (West)",
"Viridian Forest", "Pewter City", "Pewter Gym", "Route 3","Mt. Moon", "Route 4", "Cerulean City", "Cerulean Gym", "Route 24", "Route 25", "Route 5", "Route 6",
"Vermilion City", "S.S. Anne", "Vermilion Gym", "Route 11", "Diglett's Cave", "Route 2 (East)", "Pewter Museum of Science","Route 9", "Route 10 (North)",
"Rock Tunnel", "Route 10 (South)", "Lavender Town", "Route 8", "Underground Path (Routes 7-8)","Route 7",
"Celadon City", "Celadon Gym","Rocket Hideout", "Pokémon Tower", "Saffron City", "Silph Co.", "Saffron Gym",
"Route 16","Route 17", "Route 18", "Fuchsia City", "Fuchsia Gym", "Safari Zone", "Route 12", "Route 13", "Route 14", "Route 15", "Route 19", "Route 20 (East)", "Seafoam Islands", "Route 20 (West)",
"Cinnabar Island", "Pokémon Lab", "Pokémon Mansion", "Cinnabar Gym", "Route 21", "Power Plant", "Viridian Gym",
"Route 22", "Route 23", "Victory Road", "Indigo Plateau", "Cerulean Cave"]

FIRERED_LEAFGREEN_LOCATIONS_ORDERED = ["Pallet Town", "Route 1", "Viridian City", "Pallet Town (Revisited)", "Route 2 (West)", "Viridian Forest", "Pewter City", "Pewter Gym",
"Route 3", "Mt. Moon", "Route 4", "Cerulean City", "Cerulean Gym", "Route 24", "Route 25", "Route 5", "Route 6", "Vermilion City", "S.S. Anne", "Vermilion Gym",
"Route 11", "Diglett's Cave", "Route 2 (East)", "Pewter Museum of Science", "Route 9", "Route 10 (North)",
"Rock Tunnel", "Route 10 (South)", "Lavender Town", "Route 8", "Route 7", "Celadon City","Celadon Gym", "Rocket Hideout", "Pokémon Tower",
"Route 12", "Route 13", "Route 14", "Route 15", "Fuchsia City", "Fuchsia Gym", "Safari Zone", "Route 18", "Route 17", "Route 16",
"Saffron City", "Silph Co.", "Fighting Dojo", "Saffron Gym", "Route 19", "Route 20 (East)", "Seafoam Islands", "Route 20 (West)",
"Cinnabar Island", "Pokémon Lab", "Pokémon Mansion", "Cinnabar Gym", "Sevii Islands", "One Island", "Two Island", "Three Island",
"Route 21", "Power Plant", "Viridian Gym", "Route 22", "Route 23", "Victory Road", "Indigo Plateau", "Sevii Islands", "Four Island", "Six Island",
"Sevii Islands", "Five Island", "Seven Island", "Cerulean Cave"]

GOLD_SILVER_LOCATIONS_ORDERED = [
"New Bark Town", "Route 29","Route 46", "Cherrygrove City", "Route 30", "Mr. Pokémon's House","Professor Elm's Lab",
"Route 31", "Violet City", "Sprout Tower", "Violet Gym", "Route 32", "Ruins of Alph", "Union Cave", "Route 33",
"Azalea Town","Slowpoke Well", "Azalea Gym", "Ilex Forest", "Route 34", "Goldenrod City", "Goldenrod Gym",
"Route 35", "National Park","Route 36", "Route 37", "Ecruteak City", "Burned Tower", "Ecruteak Gym", "Route 38", "Route 39",
"Olivine City", "Route 40", "Route 41", "Cianwood City", "Cianwood Gym", "Olivine Gym", "Route 42", "Mt. Mortar",
"Mahogany Town", "Route 43", "Lake of Rage", "Rocket Hideout", "Mahogany Gym", "Goldenrod Radio Tower", "Goldenrod Underground", "Route 44", "Ice Path",
"Blackthorn City", "Blackthorn Gym", "Dragon's Den", "Route 45", "Dark Cave","Route 46", "[region:kanto]", "Route 27", "Route 26", "Victory Road",
"Indigo Plateau", "S.S. Aqua", "Vermilion City", "Vermilion Gym", "Route 6", "Saffron City","Saffron Gym", "Route 8", "Lavender Town", 
"Route 10", "Rock Tunnel", "Route 9","Power Plant", "Cerulean City", "Route 24", "Route 25", "Cerulean Gym", "Route 5",
"Route 7", "Celadon City", "Celadon Gym", "Route 16", "Route 17", "Route 18", "Fuchsia City", "Fuchsia Gym",
"Route 15", "Route 14", "Route 13", "Route 12", "Route 11", "Diglett's Cave", "Route 2", "Pewter City", "Pewter Gym",
"Route 3", "Mt. Moon", "Route 4", "Viridian City", "Route 1", "Pallet Town", "Route 21", "Cinnabar Island", "Route 20", "Cinnabar Gym","Route 19",
"Viridian Gym", "Professor Oak's Lab", "Route 22", "Route 28", "Mt. Silver", "Tin Tower", "Whirl Islands", "Mt. Mortar (Revisited)"
]

CRYSTAL_LOCATIONS_ORDERED = ["New Bark Town", "Route 29", "Cherrygrove City", "Route 30", "Mr. Pokémon's House", "Professor Elm's Lab",
"Route 31", "Violet City", "Sprout Tower", "Violet Gym", "Route 32", "Ruins of Alph", "Union Cave", "Route 33",
"Azalea Town", "Slowpoke Well", "Azalea Gym", "Ilex Forest", "Route 34", "Goldenrod City", "Goldenrod Gym",
"Route 35", "National Park", "Route 36", "Route 37", "Ecruteak City", "Burned Tower", "Ecruteak Gym", "Route 38", "Route 39",
"Olivine City", "Route 40", "Route 41", "Cianwood City", "Cianwood Gym", "Olivine Gym", "Route 42", "Mt. Mortar",
"Mahogany Town", "Route 43", "Lake of Rage", "Rocket Hideout", "Mahogany Gym", "Goldenrod Radio Tower", "Goldenrod Underground", "Tin Tower (1F)", "Route 44", "Ice Path",
"Blackthorn City", "Blackthorn Gym", "Dragon's Den", "Route 45", "Dark Cave", "Route 46", "[region:kanto]", "Route 27", "Route 26", "Victory Road",
"Indigo Plateau", "S.S. Aqua", "Vermilion City", "Vermilion Gym", "Route 6", "Saffron City", "Saffron Gym",
"Route 8", "Lavender Town", "Route 10", "Rock Tunnel", "Route 9", "Power Plant", "Cerulean City", "Route 24", "Route 25", "Cerulean Gym", "Route 5",
"Route 7", "Celadon City", "Celadon Gym", "Route 16", "Route 17", "Route 18", "Fuchsia City", "Fuchsia Gym",
"Route 15", "Route 14", "Route 13", "Route 12", "Route 11", "Diglett's Cave", "Route 2", "Pewter City", "Pewter Gym",
"Route 3", "Mt. Moon", "Route 4", "Viridian City", "Route 1", "Pallet Town", "Route 21", "Cinnabar Island", "Route 20", "Cinnabar Gym", "Route 19",
"Viridian Gym", "Professor Oak's Lab", "Route 22", "Route 28", "Mt. Silver", "Tin Tower (Revisited)", "Whirl Islands", "Mt. Mortar (Revisited)"]

DIAMOND_PEARL_LOCATIONS_ORDERED = ["Twinleaf Town", "Verity Lakefront", "Lake Verity", "Route 201", "Sandgem Town", "Sandgem Beach", "Route 202", "Jubilife City", "Route 204", "Ravaged Path", "Route 203", "Oreburgh Gate", "Oreburgh City",
"Route 207", "Oreburgh Mine", "Oreburgh Gym", "Route 204 (South)", "Route 204 (North)", "Floaroma Town", "Route 205 (Parts 1-2)", "Valley Windworks", "Floaroma Meadow (South)", "Eterna Forest",
"Route 205 (Part 3)", "Eterna City", "Route 211 (West)", "Mt. Coronet (Northern Area Part 1)", "Eterna Gym", "Old Chateau", "Galactic Eterna Building", "Route 206", "Wayward Cave (Main part)", "Mt. Coronet (Southern Area Part 1)", "Route 208",
"Hearthome City", "Amity Square", "Route 209", "Lost Tower", "Solaceon Town", "Solaceon Ruins", "Route 210 (South)", "Route 215", "Veilstone City", "Veilstone Gym",
"Route 214", "Valor Lakefront", "Hotel Grand Lake", "Route 213", "Pastoria City", "Great Marsh", "Pastoria Gym", "Route 212", "Route 210 (North)", "Celestic Town", "Route 211 (East)", "Hearthome Gym",
"Fuego Ironworks", "Floaroma Meadow (North)", "Sandgem Beach", "Route 219", "Route 220", "Route 221", "Route 218", "Canalave City", "Iron Island", "Canalave Gym",
"Wayward Cave (Basement)", "Canalave Library", "Lake Valor", "Mt. Coronet (Northern Area Part 2)", "Route 216", "Route 217", "Acuity Lakefront", "Snowpoint City", "Snowpoint Gym", "Lake Acuity",
"Galactic HQ", "Galactic Warehouse", "Mt. Coronet (Southern Area Part 2)", "Mt. Coronet (Mountainside)", "Mt. Coronet (Upper Caverns)", "Spear Pillar", "Route 222", "Sunyshore City", "Vista Lighthouse",
"Sunyshore Gym", "Route 223", "Sinnoh Victory Road", "Sinnoh Pokémon League", "Twinleaf Town", "Pokémon Research Lab", "Route 224", "Pokémon Mansion", "Fullmoon Island", 
"Survival Area", "Route 226", "Route 227", "Stark Mountain", "Route 228", "Route 229", "Resort Area", "Route 230"]

BRILLIANT_DIAMOND_SHINING_PEARL_LOCATIONS_ORDERED = [
    "Twinleaf Town", "Verity Lakefront", "Lake Verity", "Route 201", "Sandgem Town", "Route 202",
    "Jubilife City", "Route 204 (South)", "Ravaged Path", "Route 203", "Oreburgh Gate", "Oreburgh City",
    "Route 207", "Oreburgh Mine", "Oreburgh Gym", "Route 204 (North)", "Floaroma Town",
    "Route 205 (Southwest)", "Valley Windworks", "Floaroma Meadow", "Eterna Forest", "Route 205 (Northeast)",
    "Eterna City", "Eterna Gym", "Galactic Eterna Building", "Old Chateau",
    "Route 211 (West)", "Mt. Coronet (North)", "Route 206", "Wayward Cave",
    "Mt. Coronet (South)", "Route 208", "Hearthome City", "Amity Square",
    "Route 209", "Lost Tower", "Solaceon Town", "Solaceon Ruins",
    "Route 210 (South)", "Route 215", "Veilstone City", "Veilstone Gym",
    "Route 214", "Valor Lakefront", "Hotel Grand Lake", "Route 213",
    "Pastoria City", "Great Marsh", "Pastoria Gym", "Route 212",
    "Pokémon Mansion", "Trophy Garden", "Route 210 (North)", "Celestic Town",
    "Route 211 (East)", "Hearthome Gym",
    "Fuego Ironworks", "Route 219", "Route 220", "Route 221",
    "Route 218", "Canalave City", "Iron Island", "Canalave Gym",
    "Canalave Library", "Lake Valor", "Lake Verity",
    "Mt. Coronet (North)", "Route 216", "Route 217", "Acuity Lakefront",
    "Snowpoint City", "Snowpoint Gym", "Lake Acuity",
    "Team Galactic HQ", "Mt. Coronet (South)", "Spear Pillar",
    "Route 222", "Sunyshore City", "Vista Lighthouse", "Sunyshore Gym",
    "Route 223", "Sinnoh Victory Road", "Sinnoh Pokémon League",
    "Ramanas Park", "Route 224", "Fullmoon Island", "Snowpoint Temple",
    "Spring Path", "Sendoff Spring", "Turnback Cave",
    "Fight Area", "Route 225", "Survival Area", "Route 226",
    "Route 227", "Stark Mountain", "Route 228", "Route 229", "Resort Area", "Route 230",
]

PLATINUM_LOCATIONS_ORDERED = ["Twinleaf Town", "Route 201", "Lake Verity", "Sandgem Town", "Route 202", "Jubilife City", "Route 203", "Oreburgh Gate", "Oreburgh City", "Oreburgh Mine",
"Oreburgh Gym", "Jubilife City", "Route 204 (south)", "Ravaged Path", "Route 204 (north)", "Floaroma Town", "Floaroma Meadow", "Valley Windworks", "Route 205 (south)", "Eterna Forest", "Route 205 (east)", "Eterna City", "Eterna Gym",
"Eterna City", "Old Chateau", "Route 206", "Wayward Cave", "Route 207", "Mt. Coronet (south)", "Route 208", "Hearthome City", "Hearthome Gym", "Route 209",
"Solaceon Town", "Solaceon Ruins", "Lost Tower", "Route 210 (south)", "Route 215", "Veilstone City", "Veilstone Gym", "Route 214", "Maniac Tunnel", "Valor Lakefront", "Route 213", "Pastoria City",
"Pastoria Gym", "Route 212", "Valor Lakefront", "Route 210", "Celestic Town", "Fuego Ironworks", "Route 213", "Route 219", "Route 220", "Route 221", "Route 218", "Canalave City",
"Iron Island", "Canalave Gym", "Canalave City", "Lake Valor", "Lake Verity", "Route 211", "Mt. Coronet (north)", "Route 216", "Route 217", "Acuity Lakefront", "Snowpoint City", "Snowpoint Gym", "Lake Acuity", "Veilstone City",
"Mt. Coronet (south)", "Spear Pillar", "Distortion World", "Sendoff Spring", "Lake Verity", "Lake Valor", "Lake Acuity", "Route 222", "Sunyshore City",
"Sunyshore Gym", "Route 223", "Pokémon League (south)", "Victory Road", "Pokémon League (north)", "Twinleaf Town", "Sandgem Town", "Eterna City", "Great Marsh",
"Trophy Garden", "Pal Park", "Fullmoon Island", "Snowpoint Temple", "Spear Pillar", "Turnback Cave", "Distortion World", "Victory Road", "Route 224",
"Fight Area", "Route 225", "Survival Area", "Route 226", "Route 227", "Stark Mountain", "Survival Area", "Stark Mountain", "Route 228", "Route 229", "Resort Area", "Route 230"]

HEARTGOLD_SOULSILVER_LOCATIONS_ORDERED = ["New Bark Town", "Route 29", "Cherrygrove City", "Route 30", "Mr. Pokémon's House", "Professor Elm's Lab",
"Route 31", "Violet City", "Sprout Tower", "Violet Gym", "Route 32", "Ruins of Alph", "Union Cave", "Route 33",
"Azalea Town", "Slowpoke Well", "Azalea Gym", "Ilex Forest", "Route 34", "Goldenrod City", "Goldenrod Gym",
"Route 35", "Pokéathlon Dome", "National Park", "Route 36", "Route 37", "Ecruteak City", "Burned Tower", "Ecruteak Gym", "Route 38", "Route 39",
"Olivine City", "Olivine Lighthouse", "Route 40", "Route 41", "Cianwood City", "Cianwood Gym", "Olivine Gym", "Route 42", "Mt. Mortar",
"Mahogany Town", "Route 43", "Lake of Rage", "Team Rocket HQ", "Mahogany Gym", "Goldenrod Radio Tower", "Goldenrod Tunnel", "Route 44", "Ice Path",
"Blackthorn City", "Blackthorn Gym", "Dragon's Den", "Route 45", "Dark Cave", "Route 46", "Ecruteak Dance Theater", "Bellchime Trail", "Bell Tower", "Whirl Islands",
"[region:kanto]", "Route 27", "Tohjo Falls", "Route 26", "Victory Road", "Indigo Plateau", "S.S. Aqua", "Vermilion City", "Vermilion Gym", "Route 6", "Saffron City", "Saffron Gym",
"Route 8", "Lavender Town", "Route 10", "Rock Tunnel", "Route 9", "Power Plant", "Cerulean City", "Route 24", "Route 25", "Cerulean Gym", "Route 5",
"Route 7", "Celadon City", "Celadon Gym", "Route 16", "Route 17", "Route 18", "Fuchsia City", "Fuchsia Gym",
"Route 15", "Route 14", "Route 13", "Route 12", "Route 11", "Diglett's Cave", "Route 2", "Viridian Forest", "Pewter City", "Pewter Gym",
"Route 3", "Mt. Moon", "Route 4", "Viridian City", "Route 1", "Pallet Town", "Route 21", "Cinnabar Island", "Route 20", "Cinnabar Gym", "Seafoam Islands", "Route 19",
"Viridian Gym", "Professor Oak's Lab", "Route 22", "Route 28", "Mt. Silver", "Cerulean Cave", "Oak's Lab", "Silph Co.", "Mr. Pokémon's house",
"[region:johto]", "Cliff Edge Gate", "Route 47", "Cliff Cave", "Embedded Tower", "Route 48", "Safari Zone Gate", "Safari Zone", "Frontier Access", "Battle Frontier"]

BLACK_WHITE_LOCATIONS_ORDERED = ["Nuvema Town", "Juniper's Lab", "Route 1", "Accumula Town", "Route 2", "Striaton City", "The Dreamyard", "Striaton Gym",
                           "Route 3", "Wellspring Cave", "Nacrene City", "Nacrene Gym", "Pinwheel Forest", "Skyarrow Bridge", "Castelia City", "Castelia Gym",
                           "Route 4", "Desert Resort", "Relic Castle", "Nimbasa City", "Nimbasa Gym", "Anville Town", "Route 5", "Driftveil Drawbridge", "Driftveil City", "Cold Storage", "Driftveil Gym",
                           "Route 6", "Chargestone Cave", "Mistralton City", "Route 7", "Celestial Tower", "Mistralton Gym", "Route 17", "Route 18", "P2 Laboratory", "Mistralton Cave", "Rumination Field",
                           "Twist Mountain", "Icirrus City", "Icirrus Gym", "Dragonspiral Tower", "Nacrene Museum", "Route 8", "Moor of Icirrus", "Tubeline Bridge", "Route 9",
                           "Opelucid City", "Opelucid Gym", "Route 10", "Victory Road", "Opelucid City", "Opelucid Gym", "Victory Road",
                           "Nuvema Town", "The Dreamyard", "The Royal Unova", "Nimbasa City", "Driftveil City", "Twist Mountain", "Challenger's Cave", "Opelucid City",
                           "Route 11", "Village Bridge", "Route 12", "Lacunosa Town", "Route 13", "Giant Chasm", "Undella Town", "Undella Bay", "Abyssal Ruins", "Route 14", "Abundant Shrine",
                           "Black City", "White Forest", "Route 15", "Poké Transfer Lab", "Marvelous Bridge", "Route 16", "Lostlorn Forest"
                           ]

BLACK_2_WHITE_2_LOCATIONS_ORDERED = ["Aspertia City", "Route 19", "Floccesy Town", "Route 20", "Floccesy Ranch", "Pledge Grove", "Aspertia Gym",
                        "Virbank City", "Virbank Complex", "Virbank Gym", "Pokéstar Studios", "Castelia City", "Castelia Sewers", "Castelia Gym",
                        "Route 4", "Desert Resort", "Relic Castle", "Join Avenue", "Nimbasa City", "Nimbasa Gym", "Anville Town", "Route 16", "Lostlorn Forest",
                        "Route 5", "Driftveil Drawbridge", "Driftveil City", "Driftveil Gym", "Pokémon World Tournament", "Plasma Frigate", "Relic Passage",
                        "Route 6", "Mistralton Cave", "Chargestone Cave", "Mistralton City", "Route 7", "Celestial Tower", "Mistralton Gym",
                        "Lentimas Town", "Strange House", "Reversal Mountain", "Undella Town", "Undella Bay", "Route 13", "Lacunosa Town", "Route 12", "Village Bridge", "Route 11",
                        "Opelucid City", "Route 9", "Opelucid Gym", "Marine Tube", "Humilau City", "Humilau Gym", "Route 22", "Route 21", "Seaside Cave", "Plasma Frigate", "Giant Chasm",
                        "Route 23", "Victory Road", "The Pokémon League"]

RUBY_SAPPHIRE_LOCATIONS_ORDERED = ["Littleroot Town", "Route 101", "Oldale Town", "Route 103 (West)", "Route 102", "Petalburg City", "Route 104", "Petalburg Woods",
"Rustboro City", "Rustboro Gym", "Route 116", "Rusturf Tunnel", "Route 105", "Route 106", "Dewford Town", "Dewford Gym", "Granite Cave", "Route 107", "Route 108",
"Route 109", "Slateport City", "Oceanic Museum", "Route 110", "Trick House", "Mauville City", "Mauville Gym", "Route 117", "Verdanturf Town", "Rusturf Tunnel (Revisited)",
"Route 111 (South)", "Route 112 (South)", "Fiery Path", "Route 112 (North)", "Route 111 (North)", "Route 113", "Fallarbor Town", "Route 114", "Meteor Falls", "Route 115",
"Route 112 (South, Revisited)", "Mt. Chimney", "Jagged Pass", "Lavaridge Town", "Lavaridge Gym", "Route 111 (Desert)", "Petalburg Gym", "New Mauville", "Route 118",
"Route 119", "Weather Institute", "Fortree City", "Fortree Gym", "Route 120", "Scorched Slab", "Route 121", "Safari Zone", "Route 122", "Mt. Pyre", "Route 123",
"Slateport Harbor", "Lilycove City", "Team Magma Hideout/Team Aqua Hideout", "Route 124", "Mossdeep City", "Mossdeep Gym", "Route 125", "Shoal Cave", "Route 127",
"Route 128", "Seafloor Cavern", "Route 126", "Sootopolis City", "Cave of Origin", "Sootopolis Gym", "Route 129", "Route 130", "Mirage Island", "Route 131", "Pacifidlog Town",
"Route 132", "Route 133", "Route 134", "Sealed Chamber", "Route 105", "Island Cave", "Route 107", "Route 108", "Abandoned Ship", "Desert Ruins", "Ancient Tomb",
"Ever Grande City", "Victory Road", "The Pokémon League", "S.S. Tidal", "Battle Tower", "Sky Pillar"]

EMERALD_LOCATIONS_ORDERED = ["Littleroot Town", "Route 101", "Oldale Town", "Route 103", "Route 102", "Petalburg City", "Route 104", "Petalburg Woods", "Rustboro City", "Rustboro Gym", "Route 116", "Rusturf Tunnel",
"Route 105", "Route 106", "Dewford Town", "Dewford Gym", "Granite Cave", "Route 107", "Route 108", "Route 109", "Slateport City", "Oceanic Museum", "Route 110", "Trick House",
"Mauville City", "Mauville Gym", "Route 117", "Verdanturf Town", "Rusturf Tunnel (Revisited)", "Route 111 (South)", "Route 112 (South)", "Fiery Path", "Route 112 (North)", "Route 111 (North)", "Route 113", "Fallarbor Town", "Route 114",
"Meteor Falls", "Route 115", "Mt. Chimney", "Jagged Pass", "Lavaridge Town", "Lavaridge Gym", "Route 111 (Desert)", "Mirage Tower", "Petalburg Gym", "Route 115", "Route 105", "Route 107", "Route 108",
"Abandoned Ship","New Mauville", "Route 118", "Route 119","Weather Institute", "Fortree City","Route 120", "Fortree Gym", "Route 121", "Safari Zone", "Route 122",
"Mt. Pyre","Route 123", "Jagged Pass", "Team Magma Hideout", "Slateport City", "Lilycove City", "Team Aqua Hideout",
"Route 124", "Mossdeep City", "Space Center", "Route 125", "Shoal Cave","Route 127", "Route 128", "Seafloor Cavern",
"Route 126", "Sootopolis City", "Cave of Origin", "Route 129", "Route 130", "Route 131", "Pacifidlog Town",
"Route 132", "Route 133", "Route 134", "Desert Ruins", "Island Cave", "Ancient Tomb", "Sky Pillar", "Sootopolis City",
"Sky Pillar", "Ever Grande City", "Victory Road", "The Pokémon League",
"Littleroot Town", "Safari Zone", "Altering Cave", "Desert Underpass","Terra Cave","Marine Cave", "Meteor Falls","Trainer Hill"]

X_Y_LOCATIONS_ORDERED = [
    "Vaniville Town", "Route 1", "Aquacorde Town", "Vaniville Town (Revisited)",
    "Route 2", "Santalune Forest", "Route 3", "Santalune City", "Santalune Gym", "Route 4",
    "Lumiose City (South)", "Route 5", "Camphrier Town",
    "Route 7 (East)", "Route 6", "Parfum Palace", "Route 7 (West)", "Connecting Cave",
    "Route 8 (Upper)", "Ambrette Town", "Route 9", "Glittering Cave", "Route 8 (Lower)", "Cyllage City", "Cyllage Gym",
    "Route 10", "Geosenge Town", "Route 11", "Reflection Cave", "Shalour City", "Shalour Gym", "Tower of Mastery",
    "Route 12", "Azure Bay", "Coumarine City", "Coumarine Gym", "Route 13", "Kalos Power Plant",
    "Lumiose City", "Lumiose Gym",
    "Route 14", "Laverre City", "Laverre Gym", "Poké Ball Factory", "Route 15", "Lost Hotel", "Route 16",
    "Dendemille Town", "Frost Cavern", "Route 17", "Anistar City", "Anistar Gym",
    "Lysandre Labs", "Geosenge Town", "Team Flare Secret HQ",
    "Route 18", "Couriway Town", "Route 19",
    "Snowbelle City", "Route 20", "Pokémon Village", "Snowbelle Gym",
    "Route 21", "Route 22", "Victory Road",
    "The Pokémon League",
]

OMEGA_RUBY_ALPHA_SAPPHIRE_LOCATIONS_ORDERED = [
    "Littleroot Town", "Route 101", "Oldale Town", "Route 103", "Route 102", "Petalburg City",
    "Route 104", "Petalburg Woods", "Rustboro City", "Rustboro Gym", "Route 116", "Rusturf Tunnel", "Devon Corporation",
    "Route 105", "Route 106", "Dewford Town", "Dewford Gym", "Granite Cave", "Route 107", "Route 108",
    "Route 109", "Slateport City", "Oceanic Museum", "Contest Spectacular Hall", "Route 110", "Trick House",
    "Mauville City", "Mauville Gym",
    "Route 117", "Verdanturf Town", "Route 116", "Rusturf Tunnel (Revisited)", "Devon Corporation (Revisited)",
    "Route 111 (South)", "Route 112 (South)", "Fiery Path", "Route 112 (North)", "Route 111 (North)", "Route 113",
    "Fallarbor Town", "Route 114", "Meteor Falls", "Route 115",
    "Route 112 (South, Revisited)", "Mt. Chimney", "Jagged Pass", "Lavaridge Town", "Lavaridge Gym",
    "Route 111 (Desert)", "Petalburg Gym", "Route 118", "Southern Island",
    "Route 119", "Weather Institute", "Fortree City", "Fortree Gym",
    "Route 120", "Route 121", "Safari Zone", "Route 122", "Mt. Pyre", "Route 123",
    "Slateport Harbor", "Lilycove City",
    "Team Magma Hideout", "Team Aqua Hideout", "Route 124",
    "Mossdeep City", "Mossdeep Gym", "Route 125", "Shoal Cave", "Route 127",
    "Route 128", "Seafloor Cavern",
    "Route 126", "Sootopolis City", "Cave of Origin", "Sootopolis Gym",
    "Mauville Hills", "New Mauville", "Route 129", "Route 130", "Route 131", "Pacifidlog Town",
    "Route 132", "Route 133", "Route 134", "Sealed Chamber", "Island Cave", "Desert Ruins", "Ancient Tomb",
    "Sea Mauville", "Scorched Slab", "Mirage spots",
    "Ever Grande City", "Victory Road",
    "The Pokémon League",
]

SUN_MOON_LOCATIONS_ORDERED = [
    "Route 1 (Hau'oli Outskirts)", "Iki Town", "Mahalo Trail",
    "Route 1", "Iki Town Festival", "Professor Kukui's Lab", "Trainers' School",
    "Hau'oli City",
    "Route 2", "Hau'oli Cemetery", "Berry Fields", "Verdant Cavern",
    "Route 3", "Melemele Meadow", "Seaward Cave", "Kala'e Bay",
    "Ten Carat Hill", "Hau'oli City (Shopping Mall)",
    "Heahea City", "Route 4", "Paniola Town", "Paniola Ranch", "Pokémon Nursery",
    "Route 5 (South)", "Brooklet Hill", "Route 6",
    "Royal Avenue", "Battle Royal Dome", "Thrifty Megamart", "Route 7", "Wela Volcano Park",
    "Route 8", "Fossil Restoration Center", "Lush Jungle", "Route 5 (North)",
    "Dimensional Research Lab", "Diglett's Tunnel", "Route 9", "Konikoni City",
    "Memorial Hill", "Akala Outskirts", "Ruins of Life", "Hano Grand Resort", "Hano Beach",
    "Aether Paradise", "Docks", "Conservation Area",
    "Malie City", "Malie Garden", "Outer Cape",
    "Route 10", "Mount Hokulani", "Hokulani Observatory",
    "Route 11", "Route 12", "Blush Mountain", "Secluded Shore", "Route 13",
    "Tapu Village", "Aether House", "Route 14", "Abandoned Megamart",
    "Route 15", "Route 16", "Ula'ula Meadow", "Route 17",
    "Po Town", "Shady House",
    "Aether Paradise (Revisited)", "Secret Labs", "Lusamine's Mansion",
    "Seafolk Village", "Poni Wilds", "Ancient Poni Path", "Poni Breaker Coast",
    "Ruins of Hope", "Exeggutor Island",
    "Vast Poni Canyon", "The Captainless Trial",
    "Altar of the SunneS / Altar of the MooneM", "Ultra Space",
    "Mount Lanakila",
    "The Pokémon League",
]

ULTRA_SUN_ULTRA_MOON_LOCATIONS_ORDERED = [
    "Route 1 (Hau'oli Outskirts)", "Route 1", "Iki Town", "Mahalo Trail",
    "Route 1", "Iki Town Festival", "Professor Kukui's Lab", "Trainers' School", "Hau'oli City",
    "Route 2", "Hau'oli Cemetery", "Berry Fields", "Big Wave Beach", "Verdant Cavern",
    "Route 3", "Melemele Meadow", "Seaward Cave", "Kala'e Bay",
    "Ten Carat Hill", "Farthest Hollow", "Hau'oli City (Shopping Mall)", "Big Wave Beach",
    "Trainer's School Mysteries",
    "Heahea Beach", "Heahea City", "Route 4", "Pikachu Valley", "Paniola Town", "Paniola Ranch",
    "Route 5 (South)", "Brooklet Hill", "Route 6",
    "Royal Avenue", "Thrifty Megamart", "Battle Royal Dome", "Route 7", "Wela Volcano Park", "Melemele Sea", "Seaward Cave", "Kala'e Bay", "Sandy Cave",
    "Dividing Peak Tunnel", "Route 8", "Fossil Restoration Center", "Lush Jungle", "Route 5 (North)",
    "Dimensional Research Lab", "Diglett's Tunnel", "Route 9", "Konikoni City",
    "Memorial Hill", "Akala Outskirts", "Ruins of Life", "Hau'oli City (Police Station & Shopping Mall)",
    "Hano Beach", "Hano Grand Resort",
    "Aether Paradise", "Docks", "Conservation Area",
    "Malie City", "Malie Garden", "Outer Cape",
    "Route 10", "Mount Hokulani", "Hokulani Observatory",
    "Route 11", "Route 12", "Blush Mountain", "Ula'ula Beach", "Route 13",
    "Tapu Village", "Aether House", "Route 14", "Abandoned Megamart", "Haina Desert",
    "Route 15", "Route 16", "Ula'ula Meadow", "Lake of the MooneUS / Lake of the SunneUM", "Route 17",
    "Po Town", "Shady House", "Aether House",
    "Aether Paradise (Revisited)", "Secret Labs", "Lusamine's Mansion",
    "Seafolk Village", "Poni Beach", "Poni Wilds", "Ancient Poni Path",
    "Poni Breaker Coast", "Ruins of Hope", "Exeggutor Island",
    "Vast Poni Canyon", "The Captainless Trial",
    "Altar of the SunneUS / Altar of the MooneUM", "Ultra Warp Ride", "Ultra Megalopolis", "Megalo Tower",
    "Seafolk Village (Revisited)", "Mina's Trial", "Exeggutor Island (Revisited)",
    "Mount Lanakila",
    "The Pokémon League",
]



def normalize_location_slug(value: str) -> str:
    translation_table = str.maketrans({
        " ": "-",
        "'": "",
        ".": "",
        ",": "",
    })
    normalized = (value or "").lower().strip()
    normalized = normalized.translate(translation_table)
    normalized = re.sub(r"-{2,}", "-", normalized)
    return normalized


# goal: organize the locations by start of the game to finished in a walkthrough format
# parse cities to be readable by wrapper, and remove cities/locations that do not have any encounters
def get_region_locations_ordered(location_list: str, region: str) -> list[str]:
    # Get the actual list from globals using the string name
    actual_location_list = globals().get(location_list)
    if actual_location_list is None:
        raise ValueError(f"Location list '{location_list}' not found in globals")
    
    location_list = actual_location_list
    active_region = region.lower()

    cleaned_locations = []
    for loc in location_list:
        loc_lower = (loc or "").lower()

        # Region transition marker: "[region:kanto]", "[region:johto]", etc.
        marker_match = re.match(r"^\[region:(\w+)\]$", loc_lower)
        if marker_match:
            active_region = marker_match.group(1)
            continue

        # Revisits stay in the list: a route can gain new encounters once you
        # come back with Surf or a fishing rod.

        # if string contains parantheses, remove it
        if loc_lower.__contains__("(") and loc_lower.__contains__(")"):
            loc_lower = re.sub(r"\(.*?\)", "", loc_lower)
        # Handle route prefix
        if loc_lower.startswith("route"):
            loc_lower = loc_lower.replace("route", active_region + "-route")
        # Handle "victory road" prefix (add region when not already prefixed)
        elif loc_lower.startswith("victory road"):
            loc_lower = active_region + "-" + loc_lower

        if loc_lower.endswith(" "):
            loc_lower = loc_lower[:-1]
        cleaned_locations.append(normalize_location_slug(loc_lower))

    return cleaned_locations







def convert_image_to_webp(sprite_url, pokemon_name: str):

    if not sprite_url:
        raise ValueError(f"Sprite URL is None or empty for {pokemon_name}")
    
    try:
        response = requests.get(sprite_url, timeout=10)
        response.raise_for_status()  # Raise an exception for bad status codes
        
        # Check if the response is actually an image
        content_type = response.headers.get('content-type', '')
        if not content_type.startswith('image/'):
            raise ValueError(f"URL does not point to an image. Content-Type: {content_type}")
        
        png_bytes = response.content
        if not png_bytes:
            raise ValueError(f"Downloaded image is empty for {pokemon_name}")
        
        img = Image.open(io.BytesIO(png_bytes))
        
        # Ensure the directory exists
        import os
        os.makedirs("assets/sprites/pokemon", exist_ok=True)
        
        webp_buffer = io.BytesIO()
        img.save(webp_buffer, format="WEBP", quality=80)
        webp_bytes = webp_buffer.getvalue()

        with open(f"assets/sprites/pokemon/{pokemon_name}.webp", "wb") as f:
            f.write(webp_bytes)
    except requests.RequestException as e:
        raise ValueError(f"Failed to download image from {sprite_url}: {e}")
    except Exception as e:
        raise ValueError(f"Failed to convert image to WebP for {pokemon_name}: {e}")



# encounters = get_encounters("union-cave", "johto", "heartgold")
# print(json.dumps(encounters, indent=4))
