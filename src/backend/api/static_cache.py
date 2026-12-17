SPRITE_PATH_PREFIXES = ("/assets/", "/data-sprites/", "/data-badges/")
SPRITE_CACHE_CONTROL = "public, max-age=86400, stale-while-revalidate=604800"


def cache_control_for_static_path(path: str, status: int) -> str | None:
    if status == 200 and path.startswith(SPRITE_PATH_PREFIXES):
        return SPRITE_CACHE_CONTROL
    return None
