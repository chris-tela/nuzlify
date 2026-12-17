"""Tests for multi-area location fan-out in route.py.

Regression coverage for locations whose primary PokeAPI area is named
``<location>-area``.  Those resolve to a location-area (not a location), so
``get_location`` never runs and every sibling area is silently dropped --
e.g. Kanto Route 4's gift Magikarp, which lives in
``kanto-route-4-pokemon-center`` rather than ``kanto-route-4-area``.
"""
import pytest

import route


def _encounter(pokemon, method, chance=100, min_level=5, max_level=5,
               version="firered", conditions=None):
    """Build one PokeAPI ``pokemon_encounters`` entry."""
    return {
        "pokemon": {"name": pokemon},
        "version_details": [{
            "version": {"name": version},
            "max_chance": chance,
            "encounter_details": [{
                "chance": chance,
                "method": {"name": method},
                "min_level": min_level,
                "max_level": max_level,
                "condition_values": [{"name": c} for c in (conditions or [])],
            }],
        }],
    }


def _area(location, encounters):
    return {"location": {"name": location}, "pokemon_encounters": encounters}


# Mirrors the real PokeAPI shape for these resources.
FAKE_API = {
    # Route 4: two areas, gift Magikarp in the Pokemon Center
    "location-area/kanto-route-4-area": _area(
        "kanto-route-4",
        [_encounter("rattata", "walk", chance=35, min_level=8, max_level=12),
         _encounter("ekans", "walk", chance=25, min_level=6, max_level=12)],
    ),
    "location-area/kanto-route-4-pokemon-center": _area(
        "kanto-route-4", [_encounter("magikarp", "gift")],
    ),
    "location/kanto-route-4": {
        "areas": [{"name": "kanto-route-4-area"},
                  {"name": "kanto-route-4-pokemon-center"}],
    },

    # Route 1: the ordinary single-area case, must stay untouched
    "location-area/kanto-route-1-area": _area(
        "kanto-route-1",
        [_encounter("pidgey", "walk", chance=55, min_level=2, max_level=5)],
    ),
    "location/kanto-route-1": {"areas": [{"name": "kanto-route-1-area"}]},

    # A sibling area with no data for this version: must be skipped
    "location-area/celadon-city-area": _area(
        "celadon-city", [_encounter("grimer", "walk", chance=10)],
    ),
    "location-area/celadon-city-prize-corner": _area(
        "celadon-city", [_encounter("abra", "gift", version="emerald")],
    ),
    "location/celadon-city": {
        "areas": [{"name": "celadon-city-area"},
                  {"name": "celadon-city-prize-corner"}],
    },

    # Primary area empty for this version, siblings are not
    # Saffron City has no wild encounters in FRLG, but the Fighting Dojo does.
    "location-area/saffron-city-area": _area(
        "saffron-city", [_encounter("abra", "walk", version="heartgold")],
    ),
    "location-area/saffron-city-fighting-dojo": _area(
        "saffron-city", [_encounter("hitmonlee", "gift", min_level=25, max_level=25)],
    ),
    # Silph Co.'s own area has nothing; the gift Lapras is on 7F.
    "location-area/saffron-city-silph-co": _area(
        "saffron-city", [_encounter("ditto", "walk", version="heartgold")],
    ),
    "location-area/saffron-city-silph-co-7f": _area(
        "saffron-city", [_encounter("lapras", "gift", min_level=25, max_level=25)],
    ),
    "location-area/saffron-city-magnet-train-station": _area(
        "saffron-city", [_encounter("porygon", "gift")],
    ),
    "location/saffron-city": {
        "areas": [{"name": "saffron-city-area"},
                  {"name": "saffron-city-fighting-dojo"},
                  {"name": "saffron-city-silph-co"},
                  {"name": "saffron-city-silph-co-7f"},
                  {"name": "saffron-city-magnet-train-station"}],
    },

    # Nothing anywhere for this version
    "location-area/lavender-town-area": _area(
        "lavender-town", [_encounter("gastly", "walk", version="heartgold")],
    ),
    "location/lavender-town": {"areas": [{"name": "lavender-town-area"}]},
}


@pytest.fixture
def stored(monkeypatch):
    """Capture _store_route_encounters calls and stub out the network."""
    calls = []

    def fake_request(url, timeout_seconds=20):
        key = url.split("/api/v2/")[-1]
        if key not in FAKE_API:
            raise route.RouteApiError(f"404 for {key}")
        return FAKE_API[key]

    def fake_store(route_name, version_name, encounter_data, derived_from="",
                   db=None, version_id=None, region_id=None):
        calls.append({
            "name": route_name,
            "derives_from": derived_from,
            "pokemon": [e[0]["name"] for e in encounter_data],
        })
        return True

    monkeypatch.setattr(route, "_request_json", fake_request)
    monkeypatch.setattr(route, "_store_route_encounters", fake_store)
    return calls


def _area_resolution(name):
    return route.RouteResolution(resolved_name=name,
                                 resource_type="location-area",
                                 alias_used=name)


class TestMultiAreaFanOut:
    def test_route_4_keeps_own_row_and_gains_gift_magikarp(self, stored):
        """Route 4 must keep its own row *and* gain the Pokemon Center child."""
        inserted = route.get_encounters(
            route="kanto-route-4", region_name="kanto", version_name="firered",
            resolution=_area_resolution("kanto-route-4-area"),
            version_id=10, region_id=1,
        )

        by_name = {c["name"]: c for c in stored}

        # The ordered-list name is preserved -- nothing is renamed.
        assert "kanto-route-4" in by_name
        assert by_name["kanto-route-4"]["derives_from"] == ""
        # sorted by min_level, per parse_route_area_encounters
        assert by_name["kanto-route-4"]["pokemon"] == ["ekans", "rattata"]

        # The missing area is added as a derived child.
        assert "kanto-route-4-pokemon-center" in by_name
        child = by_name["kanto-route-4-pokemon-center"]
        assert child["derives_from"] == "kanto-route-4"
        assert child["pokemon"] == ["magikarp"]

        assert inserted == 2

    def test_gift_method_survives_rate_computation(self):
        """The gift slot must not be filtered out as a conditional encounter."""
        data = route.parse_route_area_encounters(
            FAKE_API["location-area/kanto-route-4-pokemon-center"],
            "firered", "kanto",
        )
        assert data[0][5] == [{"method": "gift", "rates": {"default": 100},
                               "special": False, "special_condition": None}]

    def test_sibling_without_version_data_is_skipped(self, stored):
        """A sibling area with no encounters for this version inserts nothing."""
        route.get_encounters(
            route="celadon-city", region_name="kanto", version_name="firered",
            resolution=_area_resolution("celadon-city-area"),
            version_id=10, region_id=1,
        )
        assert [c["name"] for c in stored] == ["celadon-city"]


class TestEmptyPrimaryArea:
    def test_siblings_still_stored_when_primary_area_is_empty(self, stored):
        """An empty primary area must not abandon siblings that do have data."""
        inserted = route.get_encounters(
            route="saffron-city", region_name="kanto", version_name="firered",
            resolution=_area_resolution("saffron-city-area"),
            version_id=10, region_id=1,
        )
        # No row for the empty primary -- same shape as mt-moon today.
        names = [c["name"] for c in stored]
        assert "saffron-city-area" not in names
        assert "saffron-city-fighting-dojo" in names
        assert all(c["derives_from"] == "saffron-city" for c in stored)
        assert inserted == len(stored) > 0

    def test_raises_when_neither_primary_nor_siblings_have_data(self, stored):
        """Genuinely empty locations must still report no encounters."""
        with pytest.raises(route.RouteNoEncountersError):
            route.get_encounters(
                route="lavender-town", region_name="kanto",
                version_name="firered",
                resolution=_area_resolution("lavender-town-area"),
                version_id=10, region_id=1,
            )
        assert stored == []

    def test_derived_call_with_empty_area_still_raises(self, stored):
        """get_location relies on the raise to skip empty child areas."""
        with pytest.raises(route.RouteNoEncountersError):
            route.get_encounters(
                route="saffron-city-area", region_name="kanto",
                version_name="firered", derived_from="saffron-city",
                resolution=_area_resolution("saffron-city-area"),
                version_id=10, region_id=1,
            )
        assert stored == []


class TestSingleAreaUnchanged:
    def test_single_area_route_writes_exactly_one_row(self, stored):
        """The common case must be byte-for-byte unchanged."""
        inserted = route.get_encounters(
            route="kanto-route-1", region_name="kanto", version_name="firered",
            resolution=_area_resolution("kanto-route-1-area"),
            version_id=10, region_id=1,
        )
        assert stored == [{"name": "kanto-route-1", "derives_from": "",
                           "pokemon": ["pidgey"]}]
        assert inserted == 1


def _sub_area(resolved_name, alias):
    return route.RouteResolution(resolved_name=resolved_name,
                                 resource_type="location-area",
                                 alias_used=alias, is_sub_area=True)


class TestSubAreaEntriesDoNotAbsorbSiblings:
    def test_sub_area_entry_does_not_pull_in_its_parents_other_areas(self, stored):
        """The Fighting Dojo must not adopt Saffron City's other areas.

        Those belong to Saffron City's own entry; sweeping them in here would
        duplicate their encounters under the wrong parent.
        """
        route.get_encounters(
            route="fighting-dojo", region_name="kanto", version_name="firered",
            resolution=_sub_area("saffron-city-fighting-dojo", "fighting-dojo"),
            version_id=10, region_id=1,
        )
        assert [c["name"] for c in stored] == ["fighting-dojo"]
        assert stored[0]["derives_from"] == ""

    def test_sub_area_entry_absorbs_areas_nested_under_it(self, stored):
        """Silph Co.'s own area is empty in FireRed; its 7F holds the Lapras."""
        route.get_encounters(
            route="silph-co", region_name="kanto", version_name="firered",
            resolution=_sub_area("saffron-city-silph-co", "silph-co"),
            version_id=10, region_id=1,
        )
        by_name = {c["name"]: c for c in stored}
        assert "saffron-city-silph-co-7f" in by_name
        assert by_name["saffron-city-silph-co-7f"]["derives_from"] == "silph-co"
        assert by_name["saffron-city-silph-co-7f"]["pokemon"] == ["lapras"]
        # It must not have swallowed the Fighting Dojo next door.
        assert "saffron-city-fighting-dojo" not in by_name

    def test_parent_leaves_reserved_sub_areas_to_their_own_entries(self, stored):
        """Saffron City must skip areas that are separate walkthrough entries."""
        route.get_encounters(
            route="saffron-city", region_name="kanto", version_name="firered",
            resolution=_area_resolution("saffron-city-area"),
            version_id=10, region_id=1,
            reserved_areas={"saffron-city-fighting-dojo", "saffron-city-silph-co"},
        )
        names = [c["name"] for c in stored]
        assert "saffron-city-fighting-dojo" not in names
        # silph-co-7f nests under a reserved area, so it is reserved too.
        assert "saffron-city-silph-co-7f" not in names
        assert names == ["saffron-city-magnet-train-station"]

    def test_parent_still_absorbs_unreserved_sub_areas(self, stored):
        """With nothing reserved, the parent keeps its existing behaviour."""
        route.get_encounters(
            route="saffron-city", region_name="kanto", version_name="firered",
            resolution=_area_resolution("saffron-city-area"),
            version_id=10, region_id=1,
        )
        assert "saffron-city-fighting-dojo" in [c["name"] for c in stored]


class TestNoDoubleFanOut:
    def test_children_of_get_location_do_not_fan_out_again(self, stored):
        """get_location's children already carry derives_from; they must not recurse."""
        route.get_encounters(
            route="kanto-route-4-area", region_name="kanto",
            version_name="firered", derived_from="kanto-route-4",
            resolution=_area_resolution("kanto-route-4-area"),
            version_id=10, region_id=1,
        )
        # Only the area itself -- no sibling sweep from a derived call.
        assert [c["name"] for c in stored] == ["kanto-route-4-area"]


class TestGetLocation:
    def test_location_fans_out_to_each_area(self, stored):
        inserted = route.get_location(
            "kanto-route-4", "kanto", "firered", version_id=10, region_id=1,
        )
        assert [c["name"] for c in stored] == [
            "kanto-route-4-area", "kanto-route-4-pokemon-center",
        ]
        assert all(c["derives_from"] == "kanto-route-4" for c in stored)
        assert inserted == 2

    def test_location_skips_reserved_areas(self, stored):
        route.get_location(
            "saffron-city", "kanto", "firered", version_id=10, region_id=1,
            reserved_areas={"saffron-city-fighting-dojo", "saffron-city-silph-co"},
        )
        assert [c["name"] for c in stored] == ["saffron-city-magnet-train-station"]
