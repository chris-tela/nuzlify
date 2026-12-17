import re
import unicodedata
from dataclasses import dataclass
from typing import Any, Optional

import requests
from fastapi import HTTPException
from sqlalchemy.orm import Session

from db import database, models
from route_area_names import merge_encounters, renamed_area, renamed_parent


class RouteResolutionError(Exception):
    pass


class RouteNoEncountersError(Exception):
    pass


class RouteApiError(Exception):
    pass


@dataclass(frozen=True)
class RouteResolution:
    resolved_name: str
    resource_type: str  # "location-area" or "location"
    alias_used: str
    # True when the walkthrough entry names a sub-area rather than the location
    # itself ("Fighting Dojo" -> saffron-city-fighting-dojo).  Such an entry
    # must not absorb its parent's other areas: those belong to the parent's
    # own walkthrough entry.
    is_sub_area: bool = False


_REGION_PREFIXES = frozenset({
    "kanto", "johto", "hoenn", "sinnoh", "unova",
    "kalos", "alola", "galar", "hisui", "paldea",
})

# Walkthrough labels PokeAPI knows under a different name, or not at all.
# Region-scoped, because the same label maps differently per game -- Kanto's
# Victory Road is kanto-victory-road-2 in RBY/FRLG but kanto-victory-road-1 in
# GSC/HGSS.  A None target means "deliberately unresolved": PokeAPI has no
# counterpart, and without the entry the generic fallbacks would happily match
# a same-named location belonging to a different region.
_LOCATION_OVERRIDES: dict[tuple[str, str], str | None] = {
    ("johto", "tin-tower"): "bell-tower",                     # renamed in HGSS
    ("johto", "goldenrod-radio-tower"): "radio-tower",
    ("johto", "rocket-hideout"): "team-rocket-hq",            # Mahogany hideout
    ("johto", "kanto-victory-road"): "kanto-victory-road-1",  # GSC/HGSS split
    ("kanto", "kanto-victory-road"): "kanto-victory-road-2",  # RBY/FRLG split
    ("kanto", "pokemon-lab"): "cinnabar-island-cinnabar-lab",
    ("kanto", "rocket-hideout"): None,   # Celadon hideout has no wild encounters
    ("sinnoh", "pokemon-mansion"): None,  # distinct from Kanto's pokemon-mansion
}


def _normalize_slug(name: str) -> str:
    # Transliterate first: "Pokémon Tower" must reach "pokemon-tower", not
    # "pokmon-tower", which is what dropping the accent outright produces.
    normalized = unicodedata.normalize("NFKD", name or "")
    normalized = normalized.encode("ascii", "ignore").decode("ascii")
    normalized = normalized.strip().lower()
    normalized = normalized.replace("_", "-")
    normalized = re.sub(r"\s+", "-", normalized)
    normalized = re.sub(r"[^a-z0-9\-]", "", normalized)
    normalized = re.sub(r"-{2,}", "-", normalized).strip("-")
    return normalized


def _toggle_sea_route(slug: str) -> str | None:
    """Swap between "<region>-route-N" and "<region>-sea-route-N".

    The region is read off the slug rather than taken from the game, so Kanto
    sea routes still toggle inside a Johto game (HGSS reaches Kanto).
    """
    match = re.match(r"^([a-z0-9]+)-sea-route-(.+)$", slug)
    if match and match.group(1) in _REGION_PREFIXES:
        return f"{match.group(1)}-route-{match.group(2)}"
    match = re.match(r"^([a-z0-9]+)-route-(.+)$", slug)
    if match and match.group(1) in _REGION_PREFIXES:
        return f"{match.group(1)}-sea-route-{match.group(2)}"
    return None


def _index_aliases(name: str) -> list[str]:
    """Keys a *real* PokeAPI name is filed under in the resolution index.

    Only literal forms belong here.  Speculative guesses (region prefixes, the
    sea-route toggle) are query-side concerns: filing them would let a guess
    that happens to collide with another region's real location outrank the
    genuine match.
    """
    normalized = _normalize_slug(name)
    if not normalized:
        return []
    paired = normalized[:-5] if normalized.endswith("-area") else f"{normalized}-area"
    return [normalized, paired] if paired else [normalized]


def _build_aliases(slug: str, region_name: str) -> list[str]:
    """Candidate PokeAPI names for a walkthrough label, most specific first.

    Order matters: a region-prefixed candidate must be tried before the bare
    name, or "The Pokemon League" in every region resolves to `pokemon-league`,
    which is Paldea's.
    """
    base = _normalize_slug(slug)
    region_slug = _normalize_slug(region_name)

    cores: list[str] = []
    for core in (base, base[4:] if base.startswith("the-") else ""):
        if core and core not in cores:
            cores.append(core)

    aliases: list[str] = []

    def add(value: str) -> None:
        if value and value not in aliases:
            aliases.append(value)

    def add_variants(core: str) -> None:
        if region_slug and not core.startswith(f"{region_slug}-"):
            add(f"{region_slug}-{core}")
            add(f"{region_slug}-{core}-area")
        add(core)
        add(core[:-5] if core.endswith("-area") else f"{core}-area")

    for core in cores:
        add_variants(core)
        toggled = _toggle_sea_route(core)
        if toggled:
            add_variants(toggled)

    return aliases


def build_route_resolution_index_from_names(
    location_area_names: list[str],
    location_names: list[str],
    region_name: str,
) -> dict[str, RouteResolution]:
    index: dict[str, RouteResolution] = {}

    for area_name in location_area_names:
        normalized_area_name = _normalize_slug(area_name)
        for alias in _index_aliases(normalized_area_name):
            index.setdefault(
                alias,
                RouteResolution(
                    resolved_name=normalized_area_name,
                    resource_type="location-area",
                    alias_used=alias,
                ),
            )

    for location_name in location_names:
        normalized_location_name = _normalize_slug(location_name)
        for alias in _index_aliases(normalized_location_name):
            if alias not in index:
                index[alias] = RouteResolution(
                    resolved_name=normalized_location_name,
                    resource_type="location",
                    alias_used=alias,
                )

    # Lowest priority: places qualified by their parent in PokeAPI are often
    # listed in the walkthrough under the bare name -- "Fighting Dojo" for
    # saffron-city-fighting-dojo, "Space Center" for mossdeep-space-center.
    #
    # Two guards keep this from guessing.  The remainder must be at least two
    # words, so generic tails ("area", "city", "hill") are never keys; and it
    # must identify exactly one place, with the region breaking ties so a Hoenn
    # game gets hoenn-route-119-weather-institute rather than Unova's.
    region_slug = _normalize_slug(region_name)
    suffix_candidates: dict[str, dict[str, str]] = {}
    catalogue = [(_normalize_slug(n), "location-area") for n in location_area_names]
    catalogue += [(_normalize_slug(n), "location") for n in location_names]

    for name, resource_type in catalogue:
        parts = name.split("-")
        # Stop one short of the end: a single trailing word is too generic.
        for split_at in range(1, len(parts) - 1):
            remainder = "-".join(parts[split_at:])
            if remainder.endswith("-area"):
                continue
            suffix_candidates.setdefault(remainder, {})[name] = resource_type

    for remainder, matches in suffix_candidates.items():
        if remainder in index:
            continue
        names = list(matches)
        if len(names) > 1 and region_slug:
            in_region = [n for n in names if n.startswith(f"{region_slug}-")]
            if len(in_region) == 1:
                names = in_region
        if len(names) != 1:
            continue
        index[remainder] = RouteResolution(
            resolved_name=names[0],
            resource_type=matches[names[0]],
            alias_used=remainder,
            is_sub_area=True,
        )

    return index


def build_route_resolution_index(region_name: str, timeout_seconds: int = 30) -> dict[str, RouteResolution]:
    try:
        area_list = requests.get(
            "https://pokeapi.co/api/v2/location-area?limit=20000",
            timeout=timeout_seconds,
        ).json()
        location_list = requests.get(
            "https://pokeapi.co/api/v2/location?limit=20000",
            timeout=timeout_seconds,
        ).json()
    except Exception as exc:
        raise RouteApiError(f"Unable to precompute route index: {exc}") from exc

    area_names = [_normalize_slug(entry.get("name", "")) for entry in area_list.get("results", [])]
    location_names = [_normalize_slug(entry.get("name", "")) for entry in location_list.get("results", [])]
    return build_route_resolution_index_from_names(area_names, location_names, region_name)


def resolve_route_name(
    route_name: str,
    region_name: str,
    index: dict[str, RouteResolution],
) -> RouteResolution | None:
    route_slug = _normalize_slug(route_name)
    region_slug = _normalize_slug(region_name)

    override_key = (region_slug, route_slug)
    if override_key in _LOCATION_OVERRIDES:
        target = _LOCATION_OVERRIDES[override_key]
        if target is None:
            return None
        resolved = index.get(target)
        if resolved is not None:
            return RouteResolution(
                resolved_name=resolved.resolved_name,
                resource_type=resolved.resource_type,
                alias_used=target,
                is_sub_area=resolved.is_sub_area,
            )

    for alias in _build_aliases(route_slug, region_slug):
        resolved = index.get(alias)
        if resolved is not None:
            return RouteResolution(
                resolved_name=resolved.resolved_name,
                resource_type=resolved.resource_type,
                alias_used=alias,
                is_sub_area=resolved.is_sub_area,
            )
    return None


def _stored_route_name(route_name: str) -> str:
    """Sea routes are stored under their land-route name."""
    return route_name.replace("sea-", "") if "sea-route" in route_name else route_name


def _request_json(url: str, timeout_seconds: int = 20) -> dict[str, Any]:
    response = requests.get(url, timeout=timeout_seconds)
    if response.status_code != 200:
        raise RouteApiError(f"Request failed ({response.status_code}) for {url}")
    return response.json()


def parse_route_area_encounters(route_area: dict[str, Any], version_name: str, region_name: str):
    encounters = route_area.get("pokemon_encounters", [])
    if not encounters:
        raise RouteNoEncountersError("Location contains no encounters")

    encounter_data = []
    for encounter in encounters:
        for version in encounter.get("version_details", []):
            if version.get("version", {}).get("name") != version_name:
                continue

            name = encounter.get("pokemon", {}).get("name")
            if not name:
                continue

            raw_details = version.get("encounter_details", [])
            if not raw_details:
                continue

            min_level = min(d.get("min_level", 100) for d in raw_details)
            max_level = max(d.get("max_level", 1) for d in raw_details)

            computed = compute_encounter_rates(raw_details)
            if computed:
                encounter_data.append(
                    [
                        {"name": name},
                        {"min_level": min_level},
                        {"max_level": max_level},
                        {"game_name": version_name},
                        {"region_name": region_name},
                        computed,
                    ]
                )

    if not encounter_data:
        raise RouteNoEncountersError("Location contains no encounters for this version")
    encounter_data.sort(key=lambda enc: enc[1]["min_level"])
    return encounter_data


def _store_route_encounters(
    route_name: str,
    version_name: str,
    encounter_data: list,
    derived_from: str = "",
    db: Optional[Session] = None,
    version_id: Optional[int] = None,
    region_id: Optional[int] = None,
) -> bool:
    session_provided = db is not None
    if db is None:
        db = database.SessionLocal()

    try:
        if version_id is None or region_id is None:
            version = db.query(models.Version).filter(models.Version.version_name == version_name).first()
            if version is None:
                raise RouteApiError(f"Version not found in database: {version_name}")
            version_id = version.version_id
            region_id = version.generation_id

        normalized_name = _stored_route_name(route_name)
        # Unnamed PokeAPI areas take their walkthrough name; several can share one.
        renamed = renamed_area(normalized_name)
        was_renamed = renamed != normalized_name
        if was_renamed:
            normalized_name = renamed
            derived_from = renamed_parent(renamed) or ""
        existing = (
            db.query(models.Route)
            .filter(
                models.Route.version_id == version_id,
                models.Route.name == normalized_name,
            )
            .first()
        )
        if existing:
            if was_renamed:
                existing.data = merge_encounters(existing.data, encounter_data)
                db.commit()
            return False

        route_encounter = models.Route(
            name=normalized_name,
            version_id=version_id,
            region_id=region_id,
            derives_from=derived_from,
            data=encounter_data,
        )
        db.add(route_encounter)
        db.commit()
        return True
    except HTTPException:
        raise
    except Exception as exc:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Error at {route_name}: {exc}") from exc
    finally:
        if not session_provided:
            db.close()


def _claimed_by_another_entry(
    area_name: str, primary_area: str, reserved_areas: set[str]
) -> bool:
    """Is this area spoken for by a *different* walkthrough entry?

    Silph Co. and the Fighting Dojo are areas of Saffron City, but they are also
    their own entries in the ordered list.  Saffron City must not absorb them,
    or the same encounters appear twice under two different parents.
    """
    for reserved in reserved_areas:
        if reserved == primary_area:
            continue  # this entry's own claim
        if area_name == reserved or area_name.startswith(f"{reserved}-"):
            return True
    return False


def _store_sibling_areas(
    primary_area: str,
    parent_location: str,
    parent_route_name: str,
    region_name: str,
    version_name: str,
    db: Optional[Session],
    cache: dict[str, Any],
    version_id: Optional[int],
    region_id: Optional[int],
    is_sub_area: bool = False,
    reserved_areas: Optional[set[str]] = None,
) -> int:
    """Store the areas belonging to this entry as routes derived from it.

    For an ordinary entry that is the location's *other* areas.  For an entry
    that is itself a sub-area ("Silph Co."), it is only the areas nested under
    it (silph-co-7f) -- never its siblings, which belong to the parent.

    Returns 0 for single-area locations, which is the overwhelming majority.
    """
    if not parent_location:
        return 0
    reserved = reserved_areas or set()

    location_cache_key = f"location:{parent_location}"
    if location_cache_key in cache:
        location = cache[location_cache_key]
    else:
        try:
            location = _request_json(f"https://pokeapi.co/api/v2/location/{parent_location}")
        except RouteApiError:
            return 0
        cache[location_cache_key] = location

    siblings = []
    for area in location.get("areas", []):
        normalized = _normalize_slug(area.get("name", ""))
        if not normalized or normalized == primary_area:
            continue
        # A sub-area entry owns only what nests beneath it.
        if is_sub_area and not normalized.startswith(f"{primary_area}-"):
            continue
        if _claimed_by_another_entry(normalized, primary_area, reserved):
            continue
        siblings.append(normalized)
    if not siblings:
        return 0

    stored_parent = _stored_route_name(parent_route_name)
    inserted_count = 0
    for sibling in siblings:
        sibling_cache_key = f"area:{sibling}:{version_name}:{region_name}"
        if sibling_cache_key in cache:
            encounter_data, _ = cache[sibling_cache_key]
        else:
            try:
                area = _request_json(f"https://pokeapi.co/api/v2/location-area/{sibling}")
                encounter_data = parse_route_area_encounters(area, version_name, region_name)
            except (RouteApiError, RouteNoEncountersError):
                # Sibling has no data for this version (or no longer exists).
                encounter_data = None
            cache[sibling_cache_key] = (encounter_data, parent_location)

        if encounter_data is None:
            continue

        if _store_route_encounters(
            route_name=sibling,
            version_name=version_name,
            encounter_data=encounter_data,
            derived_from=stored_parent,
            db=db,
            version_id=version_id,
            region_id=region_id,
        ):
            inserted_count += 1

    return inserted_count


def get_encounters(
    route: str,
    region_name: str,
    version_name: str,
    derived_from: str = "",
    db: Optional[Session] = None,
    resolution: Optional[RouteResolution] = None,
    resolution_index: Optional[dict[str, RouteResolution]] = None,
    request_cache: Optional[dict[str, Any]] = None,
    version_id: Optional[int] = None,
    region_id: Optional[int] = None,
    reserved_areas: Optional[set[str]] = None,
) -> int:
    cache = request_cache if request_cache is not None else {}

    if resolution is None:
        if resolution_index is None:
            raise RouteResolutionError("Route resolution index is required when no resolution is provided")
        resolution = resolve_route_name(route, region_name, resolution_index)
        if resolution is None:
            raise RouteResolutionError(f"No canonical match found for route: {route}")

    if resolution.resource_type == "location":
        return get_location(
            resolution.resolved_name,
            region_name,
            version_name,
            parent_route_name=route,
            db=db,
            resolution_index=resolution_index,
            request_cache=cache,
            version_id=version_id,
            region_id=region_id,
            reserved_areas=reserved_areas,
        )

    cache_key = f"area:{resolution.resolved_name}:{version_name}:{region_name}"
    if cache_key in cache:
        encounter_data, parent_location = cache[cache_key]
    else:
        route_area = _request_json(f"https://pokeapi.co/api/v2/location-area/{resolution.resolved_name}")
        parent_location = _normalize_slug(route_area.get("location", {}).get("name", ""))
        try:
            encounter_data = parse_route_area_encounters(route_area, version_name, region_name)
        except RouteNoEncountersError:
            # Defer: sibling areas may still have data for this version even
            # when the primary one doesn't (e.g. Saffron City in FireRed, whose
            # encounters live entirely in the Fighting Dojo).
            encounter_data = None
        cache[cache_key] = (encounter_data, parent_location)

    inserted_count = 0
    if encounter_data is not None and _store_route_encounters(
        route_name=route,
        version_name=version_name,
        encounter_data=encounter_data,
        derived_from=derived_from,
        db=db,
        version_id=version_id,
        region_id=region_id,
    ):
        inserted_count = 1

    # A location whose primary area is named "<location>-area" resolves to that
    # area rather than to the location, so get_location never runs and its other
    # areas are dropped (e.g. Route 4's gift Magikarp lives in
    # kanto-route-4-pokemon-center).  Pick them up as derived routes here,
    # leaving the primary row's name -- which locations_ordered refers to --
    # untouched.  Skipped when derived_from is set, since get_location has
    # already fanned this location out.
    if not derived_from:
        inserted_count += _store_sibling_areas(
            primary_area=resolution.resolved_name,
            parent_location=parent_location,
            parent_route_name=route,
            region_name=region_name,
            version_name=version_name,
            db=db,
            cache=cache,
            version_id=version_id,
            region_id=region_id,
            is_sub_area=resolution.is_sub_area,
            reserved_areas=reserved_areas,
        )

    if encounter_data is None and inserted_count == 0:
        raise RouteNoEncountersError("Location contains no encounters for this version")

    return inserted_count


def get_location(
    loc: str,
    region: str,
    version: str,
    parent_route_name: Optional[str] = None,
    db: Optional[Session] = None,
    resolution_index: Optional[dict[str, RouteResolution]] = None,
    request_cache: Optional[dict[str, Any]] = None,
    version_id: Optional[int] = None,
    region_id: Optional[int] = None,
    reserved_areas: Optional[set[str]] = None,
) -> int:
    cache = request_cache if request_cache is not None else {}
    loc_slug = _normalize_slug(loc)
    location_cache_key = f"location:{loc_slug}"
    if location_cache_key in cache:
        location = cache[location_cache_key]
    else:
        location = _request_json(f"https://pokeapi.co/api/v2/location/{loc_slug}")
        cache[location_cache_key] = location

    areas = location.get("areas", [])
    if not areas:
        raise RouteNoEncountersError("Location contains no areas")

    inserted_count = 0
    parent_name = parent_route_name or loc_slug
    for area in areas:
        area_name = _normalize_slug(area.get("name", ""))
        if not area_name:
            continue
        # Areas that are separate walkthrough entries belong to those entries.
        if _claimed_by_another_entry(area_name, loc_slug, reserved_areas or set()):
            continue

        area_resolution = RouteResolution(
            resolved_name=area_name,
            resource_type="location-area",
            alias_used=area_name,
        )
        try:
            inserted_count += get_encounters(
                route=area_name,
                region_name=region,
                version_name=version,
                derived_from=parent_name,
                db=db,
                resolution=area_resolution,
                resolution_index=resolution_index,
                request_cache=cache,
                version_id=version_id,
                region_id=region_id,
                reserved_areas=reserved_areas,
            )
        except RouteNoEncountersError:
            continue

    if inserted_count == 0:
        raise RouteNoEncountersError("Location areas contain no encounters")
    return inserted_count


# Encounter-rate computation (Bulbapedia-style totals)

# Conditions whose slots count toward the base encounter rate.
_BASE_CONDITIONS: set[str] = {"swarm-no", "radar-off", "slot2-none", "radio-off"}

# Slot2-specific cartridge conditions — these occupy the *same* physical table
# position as slot2-none, so they must NOT be summed into the base rate.
_SLOT2_SPECIFIC_PREFIX = "slot2-"

# Special conditions — the Pokemon *only* appears when the condition is active.
_SPECIAL_CONDITIONS: dict[str, str] = {
    "swarm-yes": "swarm",
    "radar-on": "radar",
    "radio-hoenn": "radio-hoenn",
    "radio-sinnoh": "radio-sinnoh",
    "slot2-ruby": "dual-slot (Ruby)",
    "slot2-sapphire": "dual-slot (Sapphire)",
    "slot2-emerald": "dual-slot (Emerald)",
    "slot2-firered": "dual-slot (FireRed)",
    "slot2-leafgreen": "dual-slot (LeafGreen)",
}

# Varying-condition categories.  Each maps a category name to the full set of
# member condition values that the game can cycle through.
_VARYING_CATEGORIES: dict[str, list[str]] = {
    "time": ["time-morning", "time-day", "time-night"],
    "season": ["season-spring", "season-summer", "season-autumn", "season-winter"],
}

# Reverse lookup: condition value -> category name
_CONDITION_TO_CATEGORY: dict[str, str] = {
    member: cat for cat, members in _VARYING_CATEGORIES.items() for member in members
}


def _classify_condition(condition_name: str) -> str:
    """Classify a single PokeAPI condition value.

    Returns one of: "base", "skip", "special", "varying", or "unknown".
    """
    if not condition_name or condition_name in _BASE_CONDITIONS:
        return "base"
    if condition_name in _SPECIAL_CONDITIONS:
        return "special"
    if condition_name in _CONDITION_TO_CATEGORY:
        return "varying"
    # Anything else (story-progress-*, etc.) treat as varying.
    return "varying"


def compute_encounter_rates(
    encounter_details: list[dict],
) -> list[dict]:
    """Compute Bulbapedia-style encounter rates from raw PokeAPI slots.

    Parameters
    ----------
    encounter_details:
        The raw ``encounter_details`` list from a single Pokemon's
        ``version_details[].encounter_details[]``.  Each element looks like::

            {
                "chance": 20,
                "method": {"name": "walk"},
                "min_level": 2,
                "max_level": 3,
                "condition_values": [{"name": "swarm-no"}],
            }

    Returns
    -------
    list[dict]
        One entry per encounter method with the shape::

            {
                "method": "walk",
                "rates": {"time-morning": 50, ...} or {"default": 39},
                "special": False,
                "special_condition": None,
            }
    """

    # Step 1: group slots by method name
    by_method: dict[str, list[dict]] = {}
    for slot in encounter_details:
        method = slot.get("method", {}).get("name", "unknown")
        by_method.setdefault(method, []).append(slot)

    results: list[dict] = []

    for method, slots in by_method.items():
        base_rate = 0
        # varying_bonuses: category -> {member_condition -> accumulated bonus}
        varying_bonuses: dict[str, dict[str, int]] = {}
        special_rate = 0
        special_condition: str | None = None

        for slot in slots:
            chance = int(slot.get("chance", 0))
            cv_list = slot.get("condition_values", [])
            cond_name = cv_list[0]["name"] if cv_list else ""

            classification = _classify_condition(cond_name)

            if classification == "base":
                base_rate += chance

            elif classification == "special":
                special_rate += chance
                special_condition = _SPECIAL_CONDITIONS.get(cond_name)

            elif classification == "varying":
                cat = _CONDITION_TO_CATEGORY.get(cond_name)
                if cat is None:
                    # Unknown varying (e.g. story-progress-*): treat the
                    # condition itself as a one-member category.
                    cat = cond_name
                varying_bonuses.setdefault(cat, {})
                varying_bonuses[cat][cond_name] = varying_bonuses[cat].get(cond_name, 0) + chance

            # classification == "skip" → do nothing

        # Step 3+: Build the rates dict
        if not base_rate and not varying_bonuses and special_rate:
            # Only special conditions exist
            results.append({
                "method": method,
                "rates": {"default": special_rate},
                "special": True,
                "special_condition": special_condition,
            })
            continue

        if not varying_bonuses:
            # Pure base, no varying conditions
            if base_rate <= 0:
                continue
            results.append({
                "method": method,
                "rates": {"default": base_rate},
                "special": False,
                "special_condition": None,
            })
            continue

        # Expand varying categories: rate[member] = base + bonus.get(member, 0)
        # When multiple categories are present we need to handle each, but
        # typically only one category applies per method.  We expand each
        # category independently and merge.

        # Start with fully expanded rates.  For a single category this is
        # straightforward; for multiple categories the rates multiply out
        # combinatorially, but in practice PokeAPI data only has one category
        # per method.  We handle the simple (single-category) case properly.

        total_category_members = 0
        if len(varying_bonuses) == 1:
            cat = next(iter(varying_bonuses))
            bonuses = varying_bonuses[cat]
            members = _VARYING_CATEGORIES.get(cat, list(bonuses.keys()))
            total_category_members = len(members)
            rates: dict[str, int] = {}
            for member in members:
                val = base_rate + bonuses.get(member, 0)
                if val > 0:
                    rates[member] = val
        else:
            # Multiple varying categories — rare edge case.  Fall back to a
            # flat dict keyed by each individual condition.
            rates = {}
            for cat, bonuses in varying_bonuses.items():
                cat_members = _VARYING_CATEGORIES.get(cat, list(bonuses.keys()))
                total_category_members += len(cat_members)
                for member in cat_members:
                    val = base_rate + bonuses.get(member, 0)
                    if val > 0:
                        rates[member] = val

        # Skip methods with no positive rates
        if not rates:
            continue

        # Only collapse to default if ALL category members are present
        # and have the same rate (i.e., no members were filtered out).
        # Otherwise the conditions carry meaning (e.g., night-only).
        unique_rates = set(rates.values())
        if len(unique_rates) == 1 and len(rates) == total_category_members:
            rates = {"default": unique_rates.pop()}

        results.append({
            "method": method,
            "rates": rates,
            "special": False,
            "special_condition": None,
        })

    return results


if __name__ == "__main__":
    db_session = database.SessionLocal()
    try:
        index = build_route_resolution_index("johto")
        resolution = resolve_route_name("johto-route-41", "johto", index)
        get_encounters(
            "johto-route-41",
            "johto",
            "heartgold",
            "",
            db_session,
            resolution=resolution,
            resolution_index=index,
        )
    finally:
        db_session.close()
