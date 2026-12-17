from api.static_cache import cache_control_for_static_path


def test_unhashed_sprites_are_revalidatable():
    value = cache_control_for_static_path("/assets/sprites/pokemon/bulbasaur.webp", 200)
    assert value is not None
    assert "immutable" not in value
    assert "stale-while-revalidate" in value


def test_data_sprite_mounts_use_the_same_policy():
    for path in ("/data-sprites/foo.webp", "/data-badges/boulder.webp"):
        value = cache_control_for_static_path(path, 200)
        assert value is not None
        assert "immutable" not in value


def test_error_responses_are_not_cached():
    assert cache_control_for_static_path("/assets/sprites/missing.webp", 404) is None


def test_api_routes_are_not_cached_as_static_assets():
    assert cache_control_for_static_path("/api/versions/", 200) is None
