"""Tests for walkthrough-label -> PokeAPI name resolution in route.py.

The ordered walkthrough lists in utils.py use display names ("Pokémon Tower",
"The Dreamyard", "Victory Road") that have to be matched against PokeAPI's
slugs.  These cover the cases that previously fell through to `unresolved`.
"""

from route import (
    _build_aliases,
    _index_aliases,
    _normalize_slug,
    _toggle_sea_route,
    build_route_resolution_index_from_names,
    resolve_route_name,
)


def _index(areas, locations, region="kanto"):
    return build_route_resolution_index_from_names(areas, locations, region)


class TestNormalizeSlug:
    def test_accents_are_transliterated_not_dropped(self):
        """"Pokémon Tower" must reach pokemon-tower, not pokmon-tower."""
        assert _normalize_slug("Pokémon Tower") == "pokemon-tower"
        assert _normalize_slug("Pokéathlon Dome") == "pokeathlon-dome"
        assert _normalize_slug("Poké Ball Factory") == "poke-ball-factory"

    def test_ordinary_names_are_unaffected(self):
        assert _normalize_slug("Mt. Moon") == "mt-moon"
        assert _normalize_slug("  Route 4  ") == "route-4"
        assert _normalize_slug("S.S. Anne") == "ss-anne"


class TestSeaRouteToggle:
    def test_toggle_reads_region_from_the_slug(self):
        """HGSS is a Johto game but reaches Kanto's sea routes."""
        assert _toggle_sea_route("kanto-route-19") == "kanto-sea-route-19"
        assert _toggle_sea_route("kanto-sea-route-19") == "kanto-route-19"

    def test_non_region_prefixes_do_not_toggle(self):
        assert _toggle_sea_route("scenic-route-9") is None
        assert _toggle_sea_route("mt-moon") is None

    def test_kanto_sea_route_resolves_inside_a_johto_game(self):
        index = _index(["kanto-sea-route-19-area"], ["kanto-sea-route-19"], "johto")
        resolved = resolve_route_name("kanto-route-19", "johto", index)
        assert resolved is not None
        assert resolved.resolved_name == "kanto-sea-route-19-area"


class TestRegionPrefixPriority:
    def test_region_prefixed_name_beats_a_bare_foreign_one(self):
        """`pokemon-league` is Paldea's; each region has its own prefixed one."""
        index = _index([], ["pokemon-league", "hoenn-pokemon-league"], "hoenn")
        resolved = resolve_route_name("The Pokémon League", "hoenn", index)
        assert resolved is not None
        assert resolved.resolved_name == "hoenn-pokemon-league"

    def test_bare_name_still_used_when_no_prefixed_one_exists(self):
        index = _index(["accumula-town-area"], ["accumula-town"], "unova")
        resolved = resolve_route_name("accumula-town", "unova", index)
        assert resolved is not None
        # Regression: a speculative "unova-accumula-town" key in the index used
        # to outrank the real area and flip this to a `location`.
        assert resolved.resource_type == "location-area"
        assert resolved.resolved_name == "accumula-town-area"

    def test_index_holds_no_speculative_aliases(self):
        index = _index(["accumula-town-area"], ["accumula-town"], "unova")
        assert "unova-accumula-town" not in index
        assert "unova-accumula-town-area" not in index
        assert set(_index_aliases("accumula-town-area")) == {
            "accumula-town-area", "accumula-town",
        }


class TestThePrefix:
    def test_leading_the_is_optional(self):
        index = _index(["dreamyard-area"], ["dreamyard"], "unova")
        resolved = resolve_route_name("The Dreamyard", "unova", index)
        assert resolved is not None
        assert resolved.resolved_name == "dreamyard-area"


class TestSubAreaSuffix:
    def test_bare_sub_area_name_resolves_when_unambiguous(self):
        """"Fighting Dojo" is listed alone but lives under Saffron City."""
        index = _index(
            ["saffron-city-area", "saffron-city-fighting-dojo"],
            ["saffron-city"], "kanto",
        )
        resolved = resolve_route_name("fighting-dojo", "kanto", index)
        assert resolved is not None
        assert resolved.resolved_name == "saffron-city-fighting-dojo"

    def test_ambiguous_sub_area_name_is_never_guessed(self):
        """Two locations share a sub-area name -> refuse rather than pick one."""
        index = _index(
            ["kanto-route-3-pokemon-center", "kanto-route-4-pokemon-center"],
            ["kanto-route-3", "kanto-route-4"], "kanto",
        )
        assert "pokemon-center" not in index
        assert resolve_route_name("pokemon-center", "kanto", index) is None

    def test_primary_area_suffix_is_not_registered_as_a_bare_name(self):
        """"<location>-area" is the primary area, not a place called "area"."""
        index = _index(["viridian-city-area"], ["viridian-city"], "kanto")
        assert "area" not in index

    def test_locations_are_matched_by_suffix_too_not_just_areas(self):
        """"Space Center" is a location (mossdeep-space-center), not an area."""
        index = _index(["mossdeep-space-center-area"], ["mossdeep-space-center"], "hoenn")
        resolved = resolve_route_name("space-center", "hoenn", index)
        assert resolved is not None
        assert resolved.resolved_name == "mossdeep-space-center"

    def test_region_breaks_a_suffix_tie(self):
        """Hoenn and Unova both have a Weather Institute; pick the local one."""
        areas = ["hoenn-route-119-weather-institute", "unova-route-6-weather-institute"]
        locations = ["hoenn-route-119", "unova-route-6"]
        hoenn = resolve_route_name(
            "weather-institute", "hoenn", _index(areas, locations, "hoenn"))
        unova = resolve_route_name(
            "weather-institute", "unova", _index(areas, locations, "unova"))
        assert hoenn is not None
        assert hoenn.resolved_name == "hoenn-route-119-weather-institute"
        assert unova is not None
        assert unova.resolved_name == "unova-route-6-weather-institute"

    def test_single_word_tails_are_never_registered(self):
        """Generic tails would match far too much to be safe keys."""
        index = _index([], ["ten-carat-hill", "sandgem-flats", "viridian-city"], "kanto")
        for generic in ("hill", "flats", "city"):
            assert generic not in index


class TestOverrides:
    def test_victory_road_splits_by_region(self):
        """kanto-victory-road-1 is GSC/HGSS; -2 is RBY/FRLG."""
        index = _index([], ["kanto-victory-road-1", "kanto-victory-road-2"], "kanto")
        kanto = resolve_route_name("kanto-victory-road", "kanto", index)
        johto = resolve_route_name("kanto-victory-road", "johto", index)
        assert kanto is not None and kanto.resolved_name == "kanto-victory-road-2"
        assert johto is not None and johto.resolved_name == "kanto-victory-road-1"

    def test_renamed_location_maps_to_its_modern_name(self):
        """GSC's Tin Tower is HGSS's Bell Tower."""
        index = _index([], ["bell-tower"], "johto")
        resolved = resolve_route_name("tin-tower", "johto", index)
        assert resolved is not None
        assert resolved.resolved_name == "bell-tower"

    def test_none_override_blocks_a_wrong_cross_region_match(self):
        """Sinnoh's Pokémon Mansion is not Kanto's, so it must stay unresolved."""
        index = _index([], ["pokemon-mansion"], "sinnoh")
        assert resolve_route_name("Pokémon Mansion", "sinnoh", index) is None
        # ...but Kanto's own still resolves.
        assert resolve_route_name("Pokémon Mansion", "kanto", index) is not None

    def test_rocket_hideout_is_region_scoped(self):
        """team-rocket-hq is Johto's Mahogany hideout, not Kanto's Celadon one."""
        index = _index(["team-rocket-hq-area"], ["team-rocket-hq"], "johto")
        assert resolve_route_name("rocket-hideout", "johto", index) is not None
        assert resolve_route_name("rocket-hideout", "kanto", index) is None


class TestAliasOrdering:
    def test_aliases_are_ordered_most_specific_first(self):
        aliases = _build_aliases("safari-zone", "kanto")
        assert aliases.index("kanto-safari-zone") < aliases.index("safari-zone")

    def test_aliases_are_deduplicated_and_deterministic(self):
        first = _build_aliases("kanto-route-4", "kanto")
        assert first == _build_aliases("kanto-route-4", "kanto")
        assert len(first) == len(set(first))
