"""Oracle mismatches that are known and owned by a later plan task.

Maps ``(fixture_file_pattern, field)`` to the plan task that will fix it.
Patterns use ``fnmatch`` syntax against the file name. The oracle test marks
these xfail; anything not listed fails outright. Remove an entry when its
task lands.

The field ``oracle`` means PKHeX itself can't read the file.
"""
from fnmatch import fnmatch

KNOWN: dict[tuple[str, str], str] = {}


def owner(file_name: str, field: str) -> str | None:
    for (pattern, f), task in KNOWN.items():
        if f in (field, "*") and fnmatch(file_name, pattern):
            return task
    return None
