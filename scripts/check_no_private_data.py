"""Fail if git tracks a file that private-data.txt says is private.

Private data lives in the separate nuzlify-data repository (see README.md,
"How the data works"). This check runs in CI on every pull request so a
private file can't be committed here by accident.

    python scripts/check_no_private_data.py            # check every tracked file
    python scripts/check_no_private_data.py --staged   # check only staged files (pre-commit)
"""
from __future__ import annotations

import argparse
import subprocess
import sys

from private_paths import ROOT, matcher


def tracked_files(staged: bool) -> list[str]:
    cmd = ["git", "diff", "--cached", "--name-only", "--diff-filter=ACMR"] if staged else ["git", "ls-files"]
    out = subprocess.run(cmd, cwd=ROOT, check=True, capture_output=True, text=True).stdout
    return [line for line in out.splitlines() if line]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--staged", action="store_true", help="check staged files only")
    args = parser.parse_args()

    match = matcher()
    hits = [(path, glob) for path in tracked_files(args.staged) if (glob := match(path))]
    if not hits:
        print("No private data files are tracked.")
        return 0

    print(f"{len(hits)} private data file(s) are tracked by git:", file=sys.stderr)
    for path, glob in hits[:50]:
        print(f"  {path}  (matches {glob})", file=sys.stderr)
    if len(hits) > 50:
        print(f"  ... and {len(hits) - 50} more", file=sys.stderr)
    print(
        "\nThese paths are private (see private-data.txt). Remove them with\n"
        "  git rm --cached <path>\n"
        "If you found a mistake in private data, open a 'Data fix' issue instead.",
        file=sys.stderr,
    )
    return 1


if __name__ == "__main__":
    sys.exit(main())
