"""Download the pinned PKHeX.Core DLL used by the save-file tests.

PKHeX.Core is GPL-3.0-or-later. It is a test-only dependency: the DLL goes
in the gitignored ``src/backend/tests/_pkhex/`` folder and the app code
(``api``, ``pokesave``, ``db``) never imports it.

Usage (from the repo root or scripts/):
    python scripts/fetch_pkhex.py

Needs the .NET 10 runtime (Microsoft.NETCore.App 10.x). No SDK is needed.
"""
from __future__ import annotations

import hashlib
import io
import json
import sys
import urllib.request
import zipfile
from pathlib import Path

VERSION = "26.10.18"
URL = f"https://www.nuget.org/api/v2/package/PKHeX.Core/{VERSION}"
SHA256 = "ec4344a49d90da826d23b21613bbb91f1aeb6e2e173ca6bf2f51567a5858d5e4"
DLL_IN_PACKAGE = "lib/net10.0/PKHeX.Core.dll"

REPO_ROOT = Path(__file__).resolve().parents[1]
DEST = REPO_ROOT / "src" / "backend" / "tests" / "_pkhex"

RUNTIME_CONFIG = {
    "runtimeOptions": {
        "tfm": "net10.0",
        "framework": {"name": "Microsoft.NETCore.App", "version": "10.0.0"},
    }
}


def main() -> int:
    dll = DEST / "PKHeX.Core.dll"
    marker = DEST / "VERSION"
    if dll.exists() and marker.exists() and marker.read_text().strip() == VERSION:
        print(f"PKHeX.Core {VERSION} already present at {dll}")
        return 0

    print(f"Downloading PKHeX.Core {VERSION} ...")
    with urllib.request.urlopen(URL, timeout=120) as resp:
        data = resp.read()
    digest = hashlib.sha256(data).hexdigest()
    if digest != SHA256:
        print(f"SHA-256 mismatch: got {digest}, expected {SHA256}", file=sys.stderr)
        return 1

    DEST.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(data)) as zf:
        dll.write_bytes(zf.read(DLL_IN_PACKAGE))
    (DEST / "rc.json").write_text(json.dumps(RUNTIME_CONFIG))
    marker.write_text(VERSION + "\n")
    print(f"Wrote {dll}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
