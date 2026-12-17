"""Read private-data.txt and match repository paths against it.

Shared by scripts/sync_data.py and scripts/check_no_private_data.py so the
list of private paths is defined in exactly one place.
"""
from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "private-data.txt"


def patterns(manifest: Path = MANIFEST) -> list[str]:
    lines = manifest.read_text(encoding="utf-8").splitlines()
    return [ln.strip() for ln in lines if ln.strip() and not ln.lstrip().startswith("#")]


def _to_regex(glob: str) -> re.Pattern[str]:
    out, i = [], 0
    while i < len(glob):
        if glob.startswith("**", i):
            out.append(".*")
            i += 2
        elif glob[i] == "*":
            out.append("[^/]*")
            i += 1
        elif glob[i] == "?":
            out.append("[^/]")
            i += 1
        else:
            out.append(re.escape(glob[i]))
            i += 1
    return re.compile("^" + "".join(out) + "$")


def matcher(manifest: Path = MANIFEST):
    compiled = [(g, _to_regex(g)) for g in patterns(manifest)]

    def match(rel_path: str) -> str | None:
        """Return the glob that makes rel_path private, or None."""
        rel = rel_path.replace("\\", "/").removeprefix("./")
        for glob, rx in compiled:
            if rx.match(rel):
                return glob
        return None

    return match
