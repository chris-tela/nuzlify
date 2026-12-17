"""Download the private nuzlify-data repository and copy its data into place.

Deploy builds (the Dockerfile and Vercel) run this before building, because
the data listed in private-data.txt is not in this repository. It downloads
one snapshot of nuzlify-data with a read-only token, then runs
`sync_data.py pull` on it, so only the paths private-data.txt lists are
copied. Everything else in nuzlify-data (database exports, ops notes) is left
behind.

Environment:

    NUZLIFY_DATA_TOKEN         token with read access to nuzlify-data's contents
    NUZLIFY_DATA_REPO          owner/name (default chris-tela/nuzlify-data)
    NUZLIFY_DATA_REF           branch, tag or commit (default main)
    NUZLIFY_REQUIRE_FULL_DATA  1: fail without a token; 0: never fail.
                               Default: fail only on Vercel production builds.

Without a token (contributors, forks) it does nothing and the build uses
whatever data is already in the checkout.
"""
from __future__ import annotations

import io
import os
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def require_full_data(env=os.environ) -> bool:
    """Same rule as requireGuideData() in src/frontend/scripts/prerender-guides.mjs."""
    flag = env.get("NUZLIFY_REQUIRE_FULL_DATA")
    if flag in ("0", "1"):
        return flag == "1"
    return env.get("VERCEL_ENV") == "production"


def download(repo: str, ref: str, token: str) -> bytes:
    req = urllib.request.Request(
        f"https://api.github.com/repos/{repo}/tarball/{ref}",
        headers={
            "Authorization": f"Bearer {token}",
            "Accept": "application/vnd.github+json",
            "User-Agent": "nuzlify-fetch-data",
        },
    )
    with urllib.request.urlopen(req, timeout=300) as resp:
        return resp.read()


def extract(blob: bytes, dest: Path) -> Path:
    """Unpack the tarball into dest and return its single top-level folder."""
    with tarfile.open(fileobj=io.BytesIO(blob), mode="r:gz") as tar:
        if hasattr(tarfile, "data_filter"):
            tar.extractall(dest, filter="data")
        else:  # Pythons without extraction filters: check the paths ourselves
            root = dest.resolve()
            for member in tar.getmembers():
                target = (dest / member.name).resolve()
                if root != target and root not in target.parents:
                    raise tarfile.TarError(f"refusing to extract {member.name!r} outside {dest}")
                if not (member.isfile() or member.isdir()):
                    raise tarfile.TarError(f"refusing to extract link or device {member.name!r}")
            tar.extractall(dest)
    (top,) = [p for p in dest.iterdir() if p.is_dir()]
    return top


def main() -> int:
    token = os.environ.get("NUZLIFY_DATA_TOKEN", "").strip()
    if not token:
        if require_full_data():
            print("error: NUZLIFY_DATA_TOKEN is not set, and this build needs the full data",
                  file=sys.stderr)
            return 1
        print("NUZLIFY_DATA_TOKEN is not set; building with the data already in this checkout")
        return 0

    repo = os.environ.get("NUZLIFY_DATA_REPO", "chris-tela/nuzlify-data")
    ref = os.environ.get("NUZLIFY_DATA_REF", "main")
    try:
        blob = download(repo, ref, token)
    except Exception as exc:  # noqa: BLE001 - report any network or HTTP failure the same way
        print(f"error: could not download {repo}@{ref}: {exc}", file=sys.stderr)
        return 1
    print(f"downloaded {repo}@{ref} ({len(blob) / 1e6:.1f} MB)")

    with tempfile.TemporaryDirectory() as tmp:
        source = extract(blob, Path(tmp))
        return subprocess.call(
            [sys.executable, str(ROOT / "scripts" / "sync_data.py"), "pull", "--from", str(source)]
        )


if __name__ == "__main__":
    sys.exit(main())
