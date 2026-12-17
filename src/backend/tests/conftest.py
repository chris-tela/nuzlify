"""Make both import styles used by the backend resolve under pytest.

The API modules use package-relative imports (``from ...db import models``),
so they only load when ``src/`` is on sys.path and they are imported as
``backend.api.*``. The older tests import top-level modules (``calc``,
``pokesave``) that live directly under ``src/backend/``.

It also sets the policy for save-file tests:

* ``@pytest.mark.savegen`` tests need PKHeX (``scripts/fetch_pkhex.py``).
* ``@pytest.mark.fixtures`` tests need the real saves in ``pokemon-saves/``.

Both skip when their dependency is missing, unless
``POKESAVE_REQUIRE_FIXTURES=1`` is set, which turns the skip into a failure.
``@pytest.mark.slow`` tests (property-based round trips) run only with
``POKESAVE_RUN_SLOW=1``.
"""
import os
import sys
from pathlib import Path

import pytest

_TESTS_DIR = Path(__file__).resolve().parent
_BACKEND_DIR = _TESTS_DIR.parent
_SRC_DIR = _BACKEND_DIR.parent

for _path in (_SRC_DIR, _BACKEND_DIR):
    if str(_path) not in sys.path:
        sys.path.insert(0, str(_path))

from tests import private_data, save_fixtures  # noqa: E402

_SKIPPED_MODULES: dict[str, list[str]] = {}


def pytest_configure(config):
    config.addinivalue_line("markers", "savegen: needs PKHeX.Core via pythonnet (test-only)")
    config.addinivalue_line("markers", "fixtures: needs the real saves in pokemon-saves/")
    config.addinivalue_line("markers", "slow: long-running property tests")


def pytest_ignore_collect(collection_path, config):
    """Don't import a test module whose private data isn't here (it would error at import).

    See tests/private_data.py. With NUZLIFY_REQUIRE_FULL_DATA=1 the module is
    collected anyway, so the missing file shows up as an error.
    """
    if collection_path.suffix != ".py" or not collection_path.name.startswith("test_"):
        return None
    key = "tests/" + collection_path.name
    missing = private_data.missing_for(key, whole_module_only=True)
    if missing and not private_data.require_full_data():
        _SKIPPED_MODULES[key] = missing
        return True
    return None


def pytest_collection_modifyitems(config, items):
    for item in items:
        nodeid = item.nodeid.split("src/backend/", 1)[-1]
        missing = private_data.missing_for(nodeid)
        if not missing:
            continue
        reason = "needs private data not in this checkout: " + ", ".join(missing)
        if private_data.require_full_data():
            item.add_marker(pytest.mark.xfail(reason=reason, strict=True, run=False))
        else:
            item.add_marker(pytest.mark.skip(reason=reason))


def pytest_terminal_summary(terminalreporter):
    if _SKIPPED_MODULES:
        terminalreporter.section("skipped: needs private data (see tests/private_data.py)")
        for key, missing in sorted(_SKIPPED_MODULES.items()):
            terminalreporter.write_line(f"{key}: {', '.join(missing)}")


def _skip_or_fail(reason: str):
    if save_fixtures.require_fixtures():
        pytest.fail(f"{reason} (POKESAVE_REQUIRE_FIXTURES=1)", pytrace=False)
    pytest.skip(reason)


def pytest_runtest_setup(item):
    if item.get_closest_marker("slow") is not None and os.environ.get("POKESAVE_RUN_SLOW") != "1":
        pytest.skip("slow test; set POKESAVE_RUN_SLOW=1 to run it")
    if item.get_closest_marker("savegen") is not None:
        from tests import savegen

        reason = savegen.unavailable_reason()
        if reason:
            _skip_or_fail(f"PKHeX unavailable: {reason}")
    if item.get_closest_marker("fixtures") is not None and not save_fixtures.SAVES_DIR.exists():
        _skip_or_fail(f"save fixtures not found at {save_fixtures.SAVES_DIR}")


@pytest.fixture(scope="session")
def pkhex():
    """The ``PKHeX.Core`` namespace (only for ``savegen``-marked tests)."""
    from tests import savegen

    return savegen.load_pkhex()


@pytest.fixture
def fixture_save():
    """Return a function mapping a fixture file name to its path.

    ``fixture_save("gen3_emerald_save.sav")`` gives
    ``pokemon-saves/gen3/gen3_emerald_save.sav``; a missing file skips (or
    fails under the strict policy).
    """

    def _get(name: str) -> Path:
        path = save_fixtures.fixture_path(name)
        if not path.exists():
            _skip_or_fail(f"save fixture missing: {path}")
        return path

    return _get
