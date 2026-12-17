"""Tests for scripts/fetch_data.py, which deploy builds run to get the private data."""
import importlib.util
import io
import tarfile
from pathlib import Path

import pytest

_SCRIPT = Path(__file__).resolve().parents[3] / "scripts" / "fetch_data.py"
_spec = importlib.util.spec_from_file_location("nuzlify_fetch_data", _SCRIPT)
fetch_data = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(fetch_data)


def _tarball(files: dict[str, bytes]) -> bytes:
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tar:
        for name, data in files.items():
            info = tarfile.TarInfo(name)
            info.size = len(data)
            tar.addfile(info, io.BytesIO(data))
    return buf.getvalue()


@pytest.mark.parametrize("env,expected", [
    ({}, False),
    ({"VERCEL_ENV": "preview"}, False),
    ({"VERCEL_ENV": "production"}, True),
    ({"NUZLIFY_REQUIRE_FULL_DATA": "1"}, True),
    ({"NUZLIFY_REQUIRE_FULL_DATA": "0", "VERCEL_ENV": "production"}, False),
])
def test_require_full_data_matches_the_frontend_rule(env, expected):
    assert fetch_data.require_full_data(env) is expected


def test_no_token_is_a_no_op_for_contributors(monkeypatch):
    monkeypatch.delenv("NUZLIFY_DATA_TOKEN", raising=False)
    monkeypatch.delenv("NUZLIFY_REQUIRE_FULL_DATA", raising=False)
    monkeypatch.delenv("VERCEL_ENV", raising=False)
    monkeypatch.setattr(fetch_data, "download", lambda *a: pytest.fail("should not download"))
    assert fetch_data.main() == 0


def test_no_token_fails_when_full_data_is_required(monkeypatch):
    monkeypatch.delenv("NUZLIFY_DATA_TOKEN", raising=False)
    monkeypatch.setenv("NUZLIFY_REQUIRE_FULL_DATA", "1")
    assert fetch_data.main() == 1


def test_download_failure_fails_the_build(monkeypatch):
    monkeypatch.setenv("NUZLIFY_DATA_TOKEN", "t")

    def boom(*_args):
        raise OSError("HTTP Error 404: Not Found")

    monkeypatch.setattr(fetch_data, "download", boom)
    assert fetch_data.main() == 1


def test_extract_returns_the_snapshot_folder(tmp_path):
    blob = _tarball({"chris-tela-nuzlify-data-abc123/src/data/Gen1/RedBlue.json": b"{}"})
    top = fetch_data.extract(blob, tmp_path)
    assert (top / "src" / "data" / "Gen1" / "RedBlue.json").read_bytes() == b"{}"


def test_extract_refuses_paths_outside_the_folder(tmp_path):
    blob = _tarball({"../escape.txt": b"x"})
    with pytest.raises(tarfile.TarError):
        fetch_data.extract(blob, tmp_path / "out")
    assert not (tmp_path / "escape.txt").exists()


@pytest.mark.filterwarnings("ignore:Python 3.14 will, by default, filter:DeprecationWarning")
def test_extract_checks_paths_itself_without_tar_filters(tmp_path, monkeypatch):
    monkeypatch.delattr(tarfile, "data_filter")
    ok = _tarball({"snap/src/data/Gen1/RedBlue.json": b"{}"})
    assert (fetch_data.extract(ok, tmp_path / "ok") / "src").is_dir()
    with pytest.raises(tarfile.TarError):
        fetch_data.extract(_tarball({"../escape.txt": b"x"}), tmp_path / "bad")
    assert not (tmp_path / "escape.txt").exists()


def test_pulls_the_snapshot_through_sync_data(monkeypatch):
    monkeypatch.setenv("NUZLIFY_DATA_TOKEN", "t")
    monkeypatch.setenv("NUZLIFY_DATA_REF", "abc123")
    seen = {}

    def fake_download(repo, ref, token):
        seen["args"] = (repo, ref, token)
        return _tarball({"snap/src/data/Gen1/RedBlue.json": b"{}"})

    def fake_call(cmd):
        source = Path(cmd[-1])
        seen["cmd"] = cmd[1:-1]
        seen["had_file"] = (source / "src" / "data" / "Gen1" / "RedBlue.json").exists()
        return 0

    monkeypatch.setattr(fetch_data, "download", fake_download)
    monkeypatch.setattr(fetch_data.subprocess, "call", fake_call)
    assert fetch_data.main() == 0
    assert seen["args"] == ("chris-tela/nuzlify-data", "abc123", "t")
    assert seen["cmd"][0].endswith("sync_data.py") and seen["cmd"][1:] == ["pull", "--from"]
    assert seen["had_file"]
