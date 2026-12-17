"""Fill a local database from PokeAPI and the scraped gym data.

The sample database (`make seed`) already has every Pokémon, move, ability,
item and type, so most people only need the `routes` step, which adds the
routes and wild encounters of any main-series game. Run from src/backend:

    python populate.py routes platinum       # routes and encounters for one game
    python populate.py sprites               # Pokémon sprites into assets/
    python populate.py --help                # every step

See docs/contributing/populating-data.md for what each step needs.
"""
import argparse
import requests
import os
import json
import io
from datetime import datetime
from PIL import Image
from sqlalchemy.orm import Session
from db import models, database
import utils, route

POKEAPI = "https://pokeapi.co/api/v2"


def populate_pokemon(db: Session, start: int = 1, sprites: bool = True):
    """Add every Pokémon from `start` until PokeAPI runs out, skipping ids already stored.

    Alternate forms (ids 10001 and up) are added by populate_forms_as_pokemon.py.
    """
    index = start - 1
    added = 0
    while True:
        index += 1
        if db.get(models.AllPokemon, index) is not None:
            continue
        response = requests.get(f"{POKEAPI}/pokemon/{index}", timeout=30)
        if response.status_code == 404:
            break
        try:
            response.raise_for_status()
            pokemon = response.json()
            name = pokemon["name"]
            forms = [form["name"] for form in pokemon["forms"]]
            species_name = pokemon["species"]["name"]
            if species_name not in forms:
                forms.insert(0, species_name)
            stats = [stat["base_stat"] for stat in pokemon["stats"]]
            sprite = pokemon["sprites"]["front_default"]
        except Exception as e:
            print(f"Error at {index}: {e}")
            continue

        evolution_data = []
        try:
            species = requests.get(f"{POKEAPI}/pokemon-species/{index}", timeout=30).json()
            chain_id = species["evolution_chain"]["url"].split("/")[-2]
            chain = requests.get(f"{POKEAPI}/evolution-chain/{chain_id}/", timeout=30).json()
            evolution_data = evolution_parse(chain, name).get("evolution_data", [])
        except Exception as evo_error:
            print(f"Evolution error at {index}: {evo_error}")

        if sprites and sprite:
            try:
                utils.convert_image_to_webp(sprite, name)
            except Exception as img_error:
                print(f"Sprite error for {name} (id {index}): {img_error}")

        db.add(models.AllPokemon(
            id=index,
            poke_id=index,
            name=name,
            forms=forms,
            types=[t["type"]["name"] for t in pokemon["types"]],
            past_types=get_past_types(pokemon),
            abilities=[a["ability"]["name"] for a in pokemon["abilities"]],
            weight=pokemon["weight"],
            base_hp=stats[0],
            base_attack=stats[1],
            base_defense=stats[2],
            base_special_attack=stats[3],
            base_special_defense=stats[4],
            base_speed=stats[5],
            evolution_data=evolution_data,
            past_base_stats=get_past_stats(pokemon),
            created_at=datetime.now(),
        ))
        db.commit()
        added += 1
        print(f"Added {name} ({index})")

    print(f"Added {added} Pokemon")
    return {"message": "Pokemon populated successfully"}


def populate_sprites(db: Session, overwrite: bool = False) -> int:
    """Download the PokeAPI sprite of every stored Pokémon into assets/sprites/pokemon/."""
    saved = 0
    for pokemon in db.query(models.AllPokemon).order_by(models.AllPokemon.id):
        path = os.path.join("assets", "sprites", "pokemon", f"{pokemon.name}.webp")
        if not overwrite and os.path.exists(path):
            continue
        try:
            data = requests.get(f"{POKEAPI}/pokemon/{pokemon.poke_id}", timeout=30).json()
            sprite = data["sprites"]["front_default"]
            if not sprite:
                print(f"No sprite for {pokemon.name}")
                continue
            utils.convert_image_to_webp(sprite, str(pokemon.name))
            saved += 1
        except Exception as e:
            print(f"Sprite error for {pokemon.name}: {e}")
    print(f"Saved {saved} sprites to assets/sprites/pokemon/")
    return saved

def get_past_types(pokemon: dict):
    """The types a Pokémon had before a change, e.g. {"generation": 5, "past_types": ["normal"]}."""
    types = []
    generation = None
    try:
        for data in pokemon.get("past_types", []):
            generation = data["generation"]["url"].split("/")[-2]
            for type_slot in data["types"]:
                types.append(type_slot["type"]["name"])
    except Exception:
        return {}
    result = {"generation": generation, "past_types": types}
    return result


def _roman_to_int(roman: str) -> int:
    roman_map = {"i": 1, "ii": 2, "iii": 3, "iv": 4, "v": 5, "vi": 6, "vii": 7, "viii": 8, "ix": 9}
    return roman_map.get(roman.lower(), 0)


def get_past_stats(pokemon: dict):
    """Extract and normalize past_stats from PokeAPI pokemon data.

    Returns a list of dicts like:
    [{"generation": 1, "stats": {"special": 50}},
     {"generation": 5, "stats": {"defense": 30, "special_defense": 40}}]
    """
    raw = pokemon.get("past_stats", [])
    if not raw:
        return None

    STAT_NAME_MAP = {
        "hp": "hp",
        "attack": "attack",
        "defense": "defense",
        "special-attack": "special_attack",
        "special-defense": "special_defense",
        "speed": "speed",
        "special": "special",
    }

    result = []
    for entry in raw:
        gen_name = entry["generation"]["name"]  # e.g. "generation-i"
        gen_num = _roman_to_int(gen_name.split("-")[-1])

        stats = {}
        for stat_entry in entry["stats"]:
            api_name = stat_entry["stat"]["name"]
            normalized = STAT_NAME_MAP.get(api_name, api_name.replace("-", "_"))
            stats[normalized] = stat_entry["base_stat"]

        result.append({"generation": gen_num, "stats": stats})

    return result if result else None


def evolution_parse(chain: dict, name: str):
 # format of 'chain' in pokemon_attributes:
    # "evolution_data": 
    # [
    #     {
    #         "evolves_to": {
    #             "species": "vaporeon", 
    #             "evolution_details": [{"min_level": 16}, {"trigger": {"name": "level-up"}}]
    #         }
    #     }
    # ]
    data = {"name": name, "evolution_data": []}

    try:
        if(len(chain["chain"]["evolves_to"]) > 0):
            # stage 1 --> stage 2
            if(str(chain["chain"]["species"]["name"]) == str(data["name"])):
                for evo in chain["chain"]["evolves_to"]:
                    data["evolution_data"].append({
                        "evolves_to": {
                            "species": evo["species"]["name"],
                            "evolution_details": [{"min_level": evo["evolution_details"][0]["min_level"], "trigger": {"name": evo["evolution_details"][0]["trigger"]["name"]}}]
                        }
                    })
        # stage 2 --> stage 3
            if(str(chain["chain"]["evolves_to"][0]["species"]["name"]) == str(data["name"])):
                for evo in chain["chain"]["evolves_to"][0]["evolves_to"]:
                    data["evolution_data"].append({
                        "evolves_to": {
                            "species": evo["species"]["name"],
                            "evolution_details": [{"min_level": evo["evolution_details"][0]["min_level"], "trigger": {"name": evo["evolution_details"][0]["trigger"]["name"]}}]
                        }
                    })
    except Exception as e:
        print(e)

    return data


# Version groups whose walkthrough is set in another generation's region.
_VERSION_GROUP_REGIONS = {
    "heartgold-soulsilver": "johto",
    "firered-leafgreen": "kanto",
    "omega-ruby-alpha-sapphire": "hoenn",
    "brilliant-diamond-shining-pearl": "sinnoh",
}


def walkthrough_order(version_group_name: str, generation_region: str) -> tuple[str, list[str]]:
    """The region and walkthrough order utils.py keeps for a PokeAPI version group.

    Raises ValueError when utils.py has no list for the group.
    """
    region_name = _VERSION_GROUP_REGIONS.get(version_group_name, generation_region)
    list_name = version_group_name.replace("-", "_").upper() + "_LOCATIONS_ORDERED"
    return region_name, utils.get_region_locations_ordered(list_name, region_name)


def populate_generation(generation_id: int, db: Session):
    if db.get(models.Generation, generation_id) is not None:
        print(f"Generation {generation_id} is already stored")
        return {"message": "Generation already populated"}
    response = requests.get(f"{POKEAPI}/generation/{generation_id}", timeout=30)
    generation = response.json()
    pokemon_list = []
    for pokemon in generation["pokemon_species"]:
        pokemon_list.append(pokemon["name"])

    version_groups = []
    for version in generation["version_groups"]:
        version_name = version["name"]
        if(not version_name.endswith("japan")):
            version_groups.append(version_name)

    region_details = generation["main_region"]
    region_name = region_details["name"]
    region_url = region_details["url"]
    
    region_response = requests.get(region_url).json()
    region_id = region_response["id"]
    regional_cities =[]

    for loc in region_response["locations"]:
        regional_cities.append(loc["name"])

    generation = models.Generation(
        generation_id = generation_id,
        pokemon = pokemon_list,
        region_id = region_id,
        region_name = region_name,
        regional_cities = regional_cities,
        version_groups = version_groups
        )
    

    db.add(generation)
    db.commit()
    db.close()

    return {"message": "Generation populated successfully"}

def populate_versions(generation_id: int, db: Session):

    gen = db.query(models.Generation).filter(models.Generation.generation_id == generation_id).first()
    if not gen:
        raise LookupError(f"Generation {generation_id} not found in database.")

    version_groups = gen.version_groups
    # proportinate to generation; all versions unique to a generation
    for version_group in version_groups:
        url = requests.get((f"https://pokeapi.co/api/v2/version-group/{version_group}")).json()
 
        version_group_name = url["name"]

        version_names = []
        version_ids = []
        for version in url["versions"]:
            vers_id = version["url"].split("/")[-2]
            
            exists = db.query(models.Version).filter(models.Version.version_id == vers_id).first()
            if exists:
                continue

            version_names.append(version["name"])
            version_ids.append(vers_id)
       
        try:
            region_name, locations_ordered = walkthrough_order(version_group_name, str(gen.region_name))
        except ValueError:
            continue

        
        for i in range(len(version_names)):
            version = models.Version(
                generation_id = gen.generation_id,
                version_id = version_ids[i],
                version_name = version_names[i],
                region_name = region_name,
                locations_ordered = locations_ordered
            )
            db.add(version)
    db.commit()
    db.close()
    return {"message": "Versions populated successfully"}



def populate_route(version_id: int, db: Session):
    # First check if the version exists
    version = db.query(models.Version).filter(models.Version.version_id == version_id).first()
    if not version:
        raise LookupError(f"Version with ID {version_id} not found in database. Please populate the region first.")
    #check if generation exists
    generation = db.query(models.Generation).filter(models.Generation.generation_id == version.generation_id).first()
    if not generation:
        raise LookupError(f"Generation with ID {version.generation_id} not found in database. Please populate the region first.")
    
    resolution_index = route.build_route_resolution_index(str(version.region_name))
    resolution_cache: dict[str, route.RouteResolution | None] = {}
    request_cache: dict = {}
    metrics = {
        "resolved": 0,
        "inserted": 0,
        "no_encounters": 0,
        "unresolved": 0,
        "api_errors": 0,
        "already_exists": 0,
    }

    # Resolve everything first so a location never absorbs a sub-area that is
    # itself a separate walkthrough entry -- Saffron City must leave Silph Co.
    # and the Fighting Dojo to their own entries rather than duplicating them.
    reserved_areas: set[str] = set()
    for loc in version.locations_ordered:
        loc_lower = loc.lower()
        if loc_lower not in resolution_cache:
            resolution_cache[loc_lower] = route.resolve_route_name(
                loc_lower, str(version.region_name), resolution_index
            )
        resolved = resolution_cache[loc_lower]
        if resolved is not None and resolved.is_sub_area:
            reserved_areas.add(resolved.resolved_name)

    for loc in version.locations_ordered:
        loc_lower = loc.lower()

        existing_route = (
            db.query(models.Route)
            .filter(
                models.Route.version_id == version.version_id,
                models.Route.name == loc_lower,
            )
            .first()
        )
        if existing_route:
            metrics["already_exists"] += 1
            continue

        if loc_lower in resolution_cache:
            resolution = resolution_cache[loc_lower]
        else:
            resolution = route.resolve_route_name(loc_lower, str(version.region_name), resolution_index)
            resolution_cache[loc_lower] = resolution

        if resolution is None:
            metrics["unresolved"] += 1
            continue

        metrics["resolved"] += 1
        try:
            inserted_count = route.get_encounters(
                route=loc_lower,
                region_name=str(version.region_name),
                version_name=str(version.version_name),
                db=db,
                resolution=resolution,
                resolution_index=resolution_index,
                request_cache=request_cache,
                version_id=version.version_id,
                region_id=generation.region_id,
                reserved_areas=reserved_areas,
            )
            metrics["inserted"] += inserted_count
        except route.RouteNoEncountersError:
            metrics["no_encounters"] += 1
        except route.RouteApiError:
            metrics["api_errors"] += 1
        except route.RouteResolutionError:
            metrics["unresolved"] += 1
        except Exception:
            metrics["api_errors"] += 1

    db.commit()
    db.close()
    return {"message": "Route encounters populated successfully", "metrics": metrics}


def get_trainer_data_filename_from_game_name(game_name: str) -> str:
    """
    Map game_name to the corresponding trainer_data JSON filename.
    Uses naming convention from scrape/trainer_data directory.
    """
    game_name_lower = game_name.lower()
    
    # Map game names to trainer_data filenames based on actual file names
    trainer_data_map = {
        'red': 'red-blue_trainers.json',
        'blue': 'red-blue_trainers.json',
        'yellow': 'yellow_trainers.json',
        'gold': 'gold-silver_trainers.json',
        'silver': 'gold-silver_trainers.json',
        'crystal': 'crystal_trainers.json',
        'ruby': 'ruby-sapphire_trainers.json',
        'sapphire': 'ruby-sapphire_trainers.json',
        'emerald': 'ruby-sapphire_trainers.json',
        'firered': 'firered-leafgreen_trainers.json',
        'leafgreen': 'firered-leafgreen_trainers.json',
        'diamond': 'diamond-pearl_trainers.json',
        'pearl': 'diamond-pearl_trainers.json',
        'platinum': 'platinum_trainers.json',
        'heartgold': 'heartgold-soulsilver_trainers.json',
        'soulsilver': 'heartgold-soulsilver_trainers.json',
        'black': 'black-white_trainers.json',
        'white': 'black-white_trainers.json',
        'black-2': 'black-white-2_trainers.json',
        'white-2': 'black-white-2_trainers.json',
        # Handle PokeAPI naming variations
        'heart-gold': 'heartgold-soulsilver_trainers.json',
        'soul-silver': 'heartgold-soulsilver_trainers.json',
        'fire-red': 'firered-leafgreen_trainers.json',
        'leaf-green': 'firered-leafgreen_trainers.json',
        # Gen 6
        'x': 'x-y_trainers.json',
        'y': 'x-y_trainers.json',
        'omega-ruby': 'omega-ruby-alpha-sapphire_trainers.json',
        'alpha-sapphire': 'omega-ruby-alpha-sapphire_trainers.json',
        # Gen 7
        'sun': 'sun-moon_trainers.json',
        'moon': 'sun-moon_trainers.json',
        'ultra-sun': 'ultra-sun-ultra-moon_trainers.json',
        'ultra-moon': 'ultra-sun-ultra-moon_trainers.json',
        # Gen 8
        'brilliant-diamond': 'brilliant-diamond-shining-pearl_trainers.json',
        'shining-pearl': 'brilliant-diamond-shining-pearl_trainers.json',
    }
    
    return trainer_data_map.get(game_name_lower, f'{game_name_lower}_trainers.json')


def populate_gyms(db: Session):
    """Populate gym table from trainer_data JSON files."""
    import os

    # Get all versions from database
    versions = db.query(models.Version).all()
    
    if not versions:
        raise LookupError("No versions found in database. Please populate versions first.")
    
    trainer_data_dir = os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
        "backend",
        "scrape",
        "trainer_data"
    )

    # Clear existing gym data for a clean repopulate, but only for games this
    # endpoint rebuilds from trainer_data. ROM hack gyms come from their own
    # populate_*.py scripts and must survive a mainline re-run.
    managed_games = [
        str(v.version_name) for v in versions
        if os.path.exists(os.path.join(trainer_data_dir, get_trainer_data_filename_from_game_name(str(v.version_name))))
    ]
    deleted = db.query(models.Gym).filter(
        models.Gym.game_name.in_(managed_games)
    ).delete(synchronize_session=False)
    db.commit()
    if deleted:
        print(f"Cleared {deleted} existing Gym rows.")
    
    # Map to track which files we've processed
    processed_files = {}
    
    for version in versions:
        # Get trainer data filename for this version using naming convention
        game_name = str(version.version_name)
        filename = get_trainer_data_filename_from_game_name(game_name)
        
        # Skip if we've already processed this file for another version
        if filename in processed_files:
            # Use the same gym data but create entries for this version
            gym_data = processed_files[filename]
            for gym_entry in gym_data:
                # Check if gym already exists for this game_name
                existing = db.query(models.Gym).filter(
                    models.Gym.game_name == game_name,
                    models.Gym.gym_number == gym_entry['gym_number']
                ).first()
                
                if not existing:
                    gym = models.Gym(
                        game_name=game_name,
                        gym_number=gym_entry['gym_number'],
                        gym_path=f"data/badges/{game_name}_{gym_entry['gym_number']}.webp",
                        badge_path=f"data/badges/{game_name}_{gym_entry['gym_number']}.webp",
                        location=gym_entry['location'],
                        trainer_name=gym_entry['trainer_name'],
                        trainer_image=gym_entry['trainer_image'],
                        badge_name=gym_entry['badge_name'],
                        badge_type=gym_entry['badge_type'],
                        pokemon=gym_entry['pokemon']
                    )
                    db.add(gym)
            continue
        
        # Load trainer data file
        file_path = os.path.join(trainer_data_dir, filename)
        
        if not os.path.exists(file_path):
            print(f"Warning: Trainer data file not found: {file_path}")
            continue
        
        try:
            with open(file_path, 'r', encoding='utf-8') as f:
                all_trainers = json.load(f)
        except Exception as e:
            print(f"Error loading {filename}: {e}")
            continue
        
        # Filter for gyms only (exclude Elite Four and Champion)
        gym_trainers = [
            trainer for trainer in all_trainers 
            if trainer.get('location') not in ['Elite Four', 'Champion'] 
            and trainer.get('gym_number') 
            and trainer.get('gym_number') != ''
        ]
        
        # Group by gym_number and create gym entries
        gyms_by_number = {}
        for trainer in gym_trainers:
            gym_num = int(trainer.get('gym_number'))
            
            if gym_num not in gyms_by_number:
                # First trainer for this gym - use their data
                gyms_by_number[gym_num] = {
                    'gym_number': gym_num,
                    'location': trainer.get('location', ''),
                    'trainer_name': trainer.get('trainer_name', ''),
                    'trainer_image': trainer.get('trainer_image', ''),
                    'badge_name': trainer.get('badge_name', ''),
                    'badge_type': trainer.get('badge_type', ''),
                    'pokemon': trainer.get('pokemon', [])
                }
            else:
                # Additional trainer for this gym - combine pokemon
                existing_pokemon = gyms_by_number[gym_num]['pokemon']
                new_pokemon = trainer.get('pokemon', [])
                # Add pokemon that aren't already in the list
                for poke in new_pokemon:
                    if poke not in existing_pokemon:
                        existing_pokemon.append(poke)
        
        # Store processed file data
        processed_files[filename] = list(gyms_by_number.values())
        
        # Create Gym entries for this version
        for gym_entry in gyms_by_number.values():
            # Check if gym already exists
            existing = db.query(models.Gym).filter(
                models.Gym.game_name == game_name,
                models.Gym.gym_number == gym_entry['gym_number']
            ).first()
            
            if existing:
                continue  # Skip if already exists
            
            gym = models.Gym(
                game_name=game_name,
                gym_number=gym_entry['gym_number'],
                gym_path=f"data/badges/{game_name}_{gym_entry['gym_number']}.webp",
                badge_path=f"data/badges/{game_name}_{gym_entry['gym_number']}.webp",
                location=gym_entry['location'],
                trainer_name=gym_entry['trainer_name'],
                trainer_image=gym_entry['trainer_image'],
                badge_name=gym_entry['badge_name'],
                badge_type=gym_entry['badge_type'],
                pokemon=gym_entry['pokemon']
            )
            db.add(gym)

    db.commit()

    # Resolve trainer_id for each gym (maps to Trainer table by name + pokemon)
    try:
        try:
            from gym_trainer_resolver import resolve_all_gym_trainers
        except ImportError:
            from backend.gym_trainer_resolver import resolve_all_gym_trainers
        updated = resolve_all_gym_trainers(db)
        if updated:
            print(f"Resolved trainer_id for {updated} gym(s).")
    except Exception as e:
        print(f"Note: Could not resolve gym trainers: {e}")

    db.close()
    return {"message": "Gyms populated successfully"}


_KAHUNA_NAMES = {"Hala", "Olivia", "Nanu", "Hapu"}

_USUM_VERSION_OVERRIDES = {
    "ultra-moon": {
        1: {
            "pokemon": [
                {"name": "Raticate", "id": 20, "level": 12},
                {"name": "Rattata", "id": 19, "level": 11}
            ]
        }
    }
}


def populate_gen7_gyms(db: Session):
    """Populate Gen 7 gym table with trials and kahunas from trainer_data JSONs."""
    import os

    data_dir = os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        "scrape", "trainer_data"
    )

    deleted = db.query(models.Gym).filter(
        models.Gym.game_name.in_(["sun", "moon", "ultra-sun", "ultra-moon"])
    ).delete(synchronize_session=False)
    db.commit()
    if deleted:
        print(f"Cleared {deleted} existing Gen 7 Gym rows.")

    results = []

    for json_file, game_names, overrides in [
        ("sun-moon_trainers.json", ["sun", "moon"], {}),
        ("ultra-sun-ultra-moon_trainers.json", ["ultra-sun", "ultra-moon"], _USUM_VERSION_OVERRIDES),
    ]:
        file_path = os.path.join(data_dir, json_file)
        if not os.path.exists(file_path):
            results.append(f"Skipped {json_file}: file not found")
            continue

        with open(file_path, 'r', encoding='utf-8') as f:
            all_entries = json.load(f)

        gym_entries = [e for e in all_entries if e.get("gym_number")]

        for entry in gym_entries:
            gym_number = int(entry["gym_number"])
            trainer_name = entry["trainer_name"]
            trainer_image = entry.get("trainer_image", "")
            location = entry["location"]
            badge_name = entry.get("badge_name", "")
            badge_type = entry.get("badge_type", "")
            pokemon = entry.get("pokemon", [])

            subtype = "kahuna" if trainer_name in _KAHUNA_NAMES else "trial"

            z_slug = badge_name.strip().lower().replace(" ", "-")
            badge_path = f"assets/sprites/items/{z_slug}.webp" if z_slug else f"data/badges/{game_names[0]}_{gym_number}.webp"

            for game_name in game_names:
                game_overrides = overrides.get(game_name, {})
                entry_pokemon = pokemon
                if gym_number in game_overrides:
                    override = game_overrides[gym_number]
                    if "pokemon" in override:
                        entry_pokemon = override["pokemon"]

                existing = db.query(models.Gym).filter(
                    models.Gym.game_name == game_name,
                    models.Gym.gym_number == gym_number
                ).first()

                if not existing:
                    gym = models.Gym(
                        game_name=game_name,
                        gym_number=gym_number,
                        gym_path=badge_path,
                        badge_path=badge_path,
                        location=location,
                        trainer_name=trainer_name,
                        trainer_image=trainer_image,
                        badge_name=badge_name,
                        badge_type=badge_type,
                        gym_subtype=subtype,
                        pokemon=entry_pokemon,
                    )
                    db.add(gym)

        results.append(f"Populated {json_file} -> {game_names} ({len(gym_entries)} entries each)")

    db.commit()

    try:
        try:
            from gym_trainer_resolver import resolve_trainer_for_gym
        except ImportError:
            from backend.gym_trainer_resolver import resolve_trainer_for_gym
        from api.routers.gyms import get_trainer_data_filename, get_game_names_for_trainer_data
        gen7_gyms = db.query(models.Gym).filter(
            models.Gym.game_name.in_(["sun", "moon", "ultra-sun", "ultra-moon"]),
            models.Gym.trainer_id.is_(None),
        ).all()
        resolved = 0
        for gym in gen7_gyms:
            filename = get_trainer_data_filename(gym.game_name)
            shared = get_game_names_for_trainer_data(filename)
            tid = resolve_trainer_for_gym(
                db, gym.trainer_name, gym.game_name, gym.pokemon or [], shared,
                gym_subtype=gym.gym_subtype,
            )
            if tid is not None:
                gym.trainer_id = tid
                resolved += 1
        if resolved:
            db.commit()
        results.append(f"Resolved {resolved} gym-trainer links")
    except Exception as e:
        results.append(f"Note: Could not resolve gym trainers: {e}")

    db.close()
    return {"message": "Gen 7 gyms populated", "details": results}


def populate_types(db: Session):
    listing = requests.get(f"{POKEAPI}/type/", timeout=30).json()
    stored = {name for (name,) in db.query(models.Type.type_name)}
    next_id = (db.query(models.Type.id).order_by(models.Type.id.desc()).limit(1).scalar() or 0) + 1
    for entry in listing["results"]:
        if entry["name"] in stored:
            continue
        name, generation, damage_relations, past_damage_relations = populate_type(entry["url"])
        db.add(models.Type(
            id=next_id,
            type_name=name,
            generation_introduction=generation,
            current_damage_relations=damage_relations,
            past_damage_relations=past_damage_relations,
        ))
        next_id += 1
        print(f"Added type {name}")
    db.commit()
    return {"message": "Types populated successfully!"}


def populate_type(url):
    url = requests.get(url).json()

    type_name = url["name"]
    generation_introduction = url["generation"]["url"].split("/")[-2]

    damage_relations = get_damage_relations(url["damage_relations"])
    try:
        all_past_damage_relations = []

        past_damage_relations_list = url["past_damage_relations"]

        if past_damage_relations_list:  # make sure list is not empty
            
            

            for past_relation in past_damage_relations_list:
                past_damage = get_damage_relations(past_relation["damage_relations"])
                past_damage["on_and_backwards"] = past_relation["generation"]["url"].split("/")[-2]  # fixed assignment
                all_past_damage_relations.append(past_damage)
        else:
            all_past_damage_relations = []

    except (KeyError, IndexError, TypeError):
        all_past_damage_relations = []

    
    return (type_name, generation_introduction, damage_relations, all_past_damage_relations)
    

# {"double_damage_from": [x,x,x], ...}
def get_damage_relations(relations_dict: dict):
    # relations_dict is a dict like damage_relations

    try:
        for key, relation_list in relations_dict.items():  # loop over "double_damage_from", etc.
            for relation in relation_list:
                relation.pop("url", None)
    except Exception:
        pass
    return relations_dict


def populate_abilities(db: Session):
    """Populate ability table from PokeAPI."""
    offset = 0
    limit = 100
    total_inserted = 0

    while True:
        listing = requests.get(f"https://pokeapi.co/api/v2/ability?offset={offset}&limit={limit}").json()
        if not listing or not listing.get("results"):
            break

        for entry in listing["results"]:
            detail = requests.get(entry["url"]).json()
            ability_id = detail["id"]

            existing = db.query(models.Ability).filter(models.Ability.id == ability_id).first()
            if existing:
                continue

            description = None
            for ef in detail.get("effect_entries", []):
                if ef["language"]["name"] == "en":
                    description = ef.get("short_effect")
                    break

            ability = models.Ability(
                id=ability_id,
                name=detail["name"],
                description=description,
            )
            db.add(ability)
            total_inserted += 1

            if total_inserted % 50 == 0:
                db.commit()
                print(f"Committed {total_inserted} abilities so far")

        if not listing.get("next"):
            break
        offset += limit

    db.commit()
    db.close()
    return {"message": f"Abilities populated successfully! ({total_inserted} inserted)"}


HOLDABLE_ATTRS = {"holdable-passive", "holdable-active"}
# PokeAPI doesn't flag these battle items as holdable (Memories, Drives, Gems,
# Pixie Plate, Soul Dew...). Non-battle items saves can hold (potions, balls,
# TMs, fossils) come from scripts/add_missing_items.py instead.
HOLDABLE_CATEGORIES = {
    "mega-stones", "z-crystals", "memories", "species-specific", "jewels", "plates",
    "held-items", "training",
}

def populate_items(db: Session):
    """Populate item table with held items from PokeAPI. Converts sprites to WebP."""
    backend_dir = os.path.dirname(os.path.abspath(__file__))
    sprites_dir = os.path.join(backend_dir, "assets", "sprites", "items")
    os.makedirs(sprites_dir, exist_ok=True)

    holdable_urls: set[str] = set()
    for attr_name in HOLDABLE_ATTRS:
        resp = requests.get(f"https://pokeapi.co/api/v2/item-attribute/{attr_name}").json()
        for item_ref in resp.get("items", []):
            holdable_urls.add(item_ref["url"])
    for cat_name in HOLDABLE_CATEGORIES:
        resp = requests.get(f"https://pokeapi.co/api/v2/item-category/{cat_name}").json()
        for item_ref in resp.get("items", []):
            holdable_urls.add(item_ref["url"])
    print(f"Found {len(holdable_urls)} holdable items to process")

    total_inserted = 0

    for url in sorted(holdable_urls):
        try:
            detail = requests.get(url).json()
            item_id = detail["id"]

            if db.query(models.Item).filter(models.Item.id == item_id).first():
                print(f"Skipping {detail['name']} (id={item_id}) — already exists")
                continue

            description = None
            for ef in detail.get("effect_entries", []):
                if ef["language"]["name"] == "en":
                    description = ef.get("short_effect")
                    break

            clean_name = detail["name"].removesuffix("--held")

            sprite_filename = None
            sprite_url = (detail.get("sprites") or {}).get("default")
            if sprite_url:
                try:
                    r = requests.get(sprite_url, timeout=10)
                    if r.status_code == 200:
                        img = Image.open(io.BytesIO(r.content)).convert("RGBA")
                        webp_path = os.path.join(sprites_dir, f"{clean_name}.webp")
                        img.save(webp_path, "WEBP")
                        sprite_filename = f"{clean_name}.webp"
                except Exception as e:
                    print(f"Sprite error for {clean_name}: {e}")

            db.add(models.Item(
                id=item_id,
                name=clean_name,
                description=description,
                sprite=sprite_filename,
            ))
            total_inserted += 1
            print(f"Inserted item: {clean_name} (id={item_id})")

            if total_inserted % 50 == 0:
                db.commit()
                print(f"Committed {total_inserted} items so far")

        except Exception as e:
            print(f"Error processing item '{url}': {e}")
            continue

    db.commit()
    return {"message": f"Items populated! ({total_inserted} held items inserted)"}


def populate_moves(db: Session):
    listing = requests.get("https://pokeapi.co/api/v2/move?limit=1000").json()
    if listing is None:
        raise LookupError("Moves listing not found!")

    try:
        for move_entry in listing["results"]:
            move_data = requests.get(move_entry["url"]).json()
            move_id = move_data["id"]

            # skip if already exists
            existing = db.query(models.Move).filter(models.Move.id == move_id).first()
            if existing:
                continue

            # Extract English short_effect
            effect = None
            for entry in move_data.get("effect_entries", []):
                if entry["language"]["name"] == "en":
                    effect = entry["short_effect"]
                    if "$effect_chance%" in effect:
                        effect = effect.replace("$effect_chance%", str(move_data["effect_chance"]) + "%")
                    break

            move = models.Move(
                id=move_id,
                name=move_data["name"],
                type_name=move_data["type"]["name"],
                power=move_data["power"],
                pp=move_data["pp"],
                accuracy=move_data["accuracy"],
                damage_class=move_data["damage_class"]["name"],
                effect=effect,
                generation=int(move_data["generation"]["url"].split("/")[-2]),
                priority=move_data["priority"],
            )
            db.add(move)

            if move_id % 50 == 0:
                db.commit()
                print(f"Committed moves up to ID {move_id}")

    except Exception as e:
        raise LookupError(f"Error parsing moves: {e}")

    db.commit()
    db.close()
    return {"message": "Moves populated successfully!"}




def populate_game_routes(game: str, db: Session, refresh_order: bool = True) -> dict:
    """Add the routes and wild encounters of one main-series game.

    `game` is a version name ("platinum") or PokeAPI version id. The sample
    database leaves the walkthrough order empty or cut short for most games, so
    it is filled in from utils.py first unless refresh_order is False.
    """
    if game.isdigit():
        version = db.get(models.Version, int(game))
    else:
        version = db.query(models.Version).filter(models.Version.version_name == game.lower()).first()
    if version is None:
        raise LookupError(
            f"No version {game!r} in the database. Add its generation first: "
            "python populate.py generation <id> && python populate.py versions <id>"
        )

    if refresh_order:
        generation = db.get(models.Generation, version.generation_id)
        group = requests.get(f"{POKEAPI}/version/{version.version_id}", timeout=30).json()["version_group"]["name"]
        try:
            _, order = walkthrough_order(group, str(generation.region_name if generation else version.region_name))
        except ValueError:
            order = []
        if len(order) > len(version.locations_ordered or []):
            version.locations_ordered = order
            db.commit()
            print(f"Set the walkthrough order of {version.version_name} ({len(order)} places)")

    result = populate_route(int(version.version_id), db)
    print(result["metrics"])
    return result


def main() -> None:
    parser = argparse.ArgumentParser(description="Fill a local database from PokeAPI.")
    steps = parser.add_subparsers(dest="step", required=True, metavar="step")

    step = steps.add_parser("routes", help="routes and wild encounters for one game (PokeAPI)")
    step.add_argument("game", help="version name, such as platinum or x, or its PokeAPI id")
    step.add_argument("--keep-order", action="store_true",
                      help="use the walkthrough order already in the database")

    step = steps.add_parser("sprites", help="Pokemon sprites into assets/sprites/pokemon/ (PokeAPI)")
    step.add_argument("--overwrite", action="store_true", help="download sprites that already exist too")

    step = steps.add_parser("pokemon", help="every Pokemon not stored yet (PokeAPI)")
    step.add_argument("--start", type=int, default=1, help="first PokeAPI id (default 1)")
    step.add_argument("--no-sprites", action="store_true", help="skip downloading sprites")

    step = steps.add_parser("forms", help="alternate forms such as Alolan and Mega (PokeAPI ids 10001+)")
    step.add_argument("--start", type=int, default=10001)
    step.add_argument("--end", type=int, default=10325)

    for name, singular in (("types", "type"), ("abilities", "ability"), ("items", "item"), ("moves", "move")):
        steps.add_parser(name, help=f"every {singular} not stored yet (PokeAPI)")

    step = steps.add_parser("generation", help="one generation row (PokeAPI)")
    step.add_argument("id", type=int)
    step = steps.add_parser("versions", help="the versions of a stored generation (PokeAPI)")
    step.add_argument("id", type=int)

    steps.add_parser("gyms", help="gyms from scrape/trainer_data (run the scraper first)")
    steps.add_parser("gen7-gyms", help="Sun/Moon trials and kahunas from scrape/trainer_data")

    args = parser.parse_args()
    models.Base.metadata.create_all(bind=database.engine)
    db = database.SessionLocal()
    try:
        if args.step == "routes":
            populate_game_routes(args.game, db, refresh_order=not args.keep_order)
        elif args.step == "sprites":
            populate_sprites(db, overwrite=args.overwrite)
        elif args.step == "pokemon":
            populate_pokemon(db, start=args.start, sprites=not args.no_sprites)
        elif args.step == "forms":
            from populate_forms_as_pokemon import populate_range
            print(populate_range(args.start, args.end, db))
        elif args.step == "generation":
            populate_generation(args.id, db)
        elif args.step == "versions":
            populate_versions(args.id, db)
        else:
            step_fn = {
                "types": populate_types,
                "abilities": populate_abilities,
                "items": populate_items,
                "moves": populate_moves,
                "gyms": populate_gyms,
                "gen7-gyms": populate_gen7_gyms,
            }[args.step]
            print(step_fn(db))
    except LookupError as e:
        raise SystemExit(str(e))
    finally:
        db.close()


if __name__ == "__main__":
    main()
