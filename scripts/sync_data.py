"""Copy Nuzlify's data files into this checkout, or back out of it.

The app's game data (trainer rosters, rom hack datasets, route and location
tables, guide snapshots, route maps and game art) is not in this repository.
`private-data.txt` lists where those files go. This script fills those paths
from one of two places:

* the private `nuzlify-data` repository, if you have access to it
  (set NUZLIFY_DATA_DIR to your checkout, or pass --from);
* otherwise the public sample in `sample-data/` (all of Pokémon Red, Blue
  and Yellow, every Generation 2 to 5 game up to its second gym, and the
  important trainers of every game and rom hack), which is all a contributor
  needs.

Both use the same folder layout as this repository, so a file at
`nuzlify-data/src/frontend/guide-data/red.json` is copied to
`src/frontend/guide-data/red.json` here.

Commands:

    python scripts/sync_data.py pull            # copy data in (sample unless NUZLIFY_DATA_DIR is set)
    python scripts/sync_data.py pull --clean    # first remove data copied in earlier (use when switching)
    python scripts/sync_data.py status          # where the current data came from
    python scripts/sync_data.py push --to DIR   # maintainer: copy regenerated data back to nuzlify-data
    python scripts/sync_data.py gitignore       # rewrite the private-paths block in .gitignore

Copied files are ignored by git, so they can never be committed by accident.
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from private_paths import ROOT, matcher, patterns  # noqa: E402

SAMPLE_DIR = ROOT / "sample-data"
STAMP = ROOT / ".data-source"
GITIGNORE = ROOT / ".gitignore"
BLOCK_START = "# >>> private data (generated from private-data.txt by scripts/sync_data.py gitignore) >>>"
BLOCK_END = "# <<< private data <<<"
SKIP_DIRS = {".git", "node_modules", "__pycache__"}


def _files(base: Path):
    for path in base.rglob("*"):
        if path.is_file() and not SKIP_DIRS.intersection(path.relative_to(base).parts):
            yield path


def _private_files(base: Path):
    match = matcher()
    for path in _files(base):
        rel = path.relative_to(base).as_posix()
        if match(rel):
            yield rel


def _prune_empty_dirs(folder: Path) -> None:
    """Remove folders the clean emptied, so tests see the data as absent."""
    while folder != ROOT and folder.is_dir() and not any(folder.iterdir()):
        folder.rmdir()
        folder = folder.parent


def _source(arg: str | None) -> tuple[Path, str]:
    if arg:
        return Path(arg).expanduser().resolve(), "custom"
    env = os.environ.get("NUZLIFY_DATA_DIR")
    if env:
        return Path(env).expanduser().resolve(), "full"
    return SAMPLE_DIR, "sample"


def cmd_pull(args) -> int:
    source, kind = _source(args.source)
    if not source.is_dir():
        print(f"error: data folder not found: {source}", file=sys.stderr)
        return 1
    if args.clean:
        removed = 0
        for rel in list(_private_files(ROOT)):
            if rel.startswith("sample-data/") or "/source/" in rel:
                continue
            (ROOT / rel).unlink()
            removed += 1
            _prune_empty_dirs((ROOT / rel).parent)
        print(f"removed {removed} data files copied in earlier")
    elif STAMP.exists():
        previous = json.loads(STAMP.read_text(encoding="utf-8")).get("source")
        if previous and Path(previous) != source:
            print(f"note: data was last pulled from {previous}; pass --clean to drop files that "
                  "this source doesn't have")
    copied = 0
    for rel in _private_files(source):
        dst = ROOT / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source / rel, dst)
        copied += 1
    STAMP.write_text(json.dumps({"source": str(source), "kind": kind}) + "\n", encoding="utf-8")
    label = {"sample": "the public sample (sample-data/)", "full": "NUZLIFY_DATA_DIR"}.get(kind, str(source))
    print(f"copied {copied} data files from {label}")
    if kind == "sample":
        print("The sample has all of Pokemon Red/Blue/Yellow, the Gen 2-5 games up to their second gym, "
              "and the important trainers and gyms of every other game and rom hack (no routes). Game art "
              "isn't included; `npm run dev` loads it from nuzlify.com.")
    return 0


def cmd_push(args) -> int:
    target = Path(args.to or os.environ.get("NUZLIFY_DATA_DIR") or "").expanduser()
    if not str(target) or not (target / ".git").exists():
        print("error: --to must be a checkout of nuzlify-data (or set NUZLIFY_DATA_DIR)", file=sys.stderr)
        return 1
    copied = 0
    for rel in _private_files(ROOT):
        if rel.startswith("sample-data/"):
            continue
        dst = target / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(ROOT / rel, dst)
        copied += 1
    print(f"copied {copied} files into {target}; review with `git -C {target} status` and commit there")
    return 0


def cmd_status(_args) -> int:
    count = sum(1 for rel in _private_files(ROOT) if not rel.startswith("sample-data/"))
    if STAMP.exists():
        info = json.loads(STAMP.read_text(encoding="utf-8"))
        print(f"{count} data files in place, last pulled from {info['source']} ({info['kind']})")
    else:
        print(f"{count} data files in place; run `python scripts/sync_data.py pull` to fetch them")
    return 0


def render_block() -> str:
    lines = [BLOCK_START]
    for glob in patterns():
        lines.append("/" + glob)
    lines.append(BLOCK_END)
    return "\n".join(lines)


def cmd_gitignore(args) -> int:
    text = GITIGNORE.read_text(encoding="utf-8") if GITIGNORE.exists() else ""
    block = render_block()
    if BLOCK_START in text and BLOCK_END in text:
        head, rest = text.split(BLOCK_START, 1)
        _, tail = rest.split(BLOCK_END, 1)
        new = head + block + tail
    else:
        new = text.rstrip("\n") + "\n\n" + block + "\n"
    if args.check:
        if new != text:
            print(".gitignore is out of date with private-data.txt; run "
                  "`python scripts/sync_data.py gitignore`", file=sys.stderr)
            return 1
        return 0
    GITIGNORE.write_text(new, encoding="utf-8")
    print("updated .gitignore")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Copy Nuzlify's data files in or out.")
    sub = parser.add_subparsers(dest="cmd", required=True)
    p = sub.add_parser("pull", help="copy data into this checkout")
    p.add_argument("--from", dest="source", help="data folder (default: $NUZLIFY_DATA_DIR, else sample-data/)")
    p.add_argument("--clean", action="store_true", help="remove previously copied data first")
    p.set_defaults(func=cmd_pull)
    p = sub.add_parser("push", help="maintainer: copy data back to a nuzlify-data checkout")
    p.add_argument("--to", help="nuzlify-data checkout (default: $NUZLIFY_DATA_DIR)")
    p.set_defaults(func=cmd_push)
    p = sub.add_parser("status", help="show where the data in this checkout came from")
    p.set_defaults(func=cmd_status)
    p = sub.add_parser("gitignore", help="rewrite the private-paths block in .gitignore")
    p.add_argument("--check", action="store_true", help="fail if .gitignore is out of date")
    p.set_defaults(func=cmd_gitignore)
    args = parser.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
