"""Tests for scripts/full_data_command.py: who may start a full-data run, and on which commit."""
import importlib.util
import sys
from pathlib import Path

import pytest

_SCRIPT = Path(__file__).resolve().parents[3] / "scripts" / "full_data_command.py"
_SPEC = importlib.util.spec_from_file_location("full_data_command", _SCRIPT)
fdc = importlib.util.module_from_spec(_SPEC)
sys.modules["full_data_command"] = fdc  # dataclasses look the module up by name
_SPEC.loader.exec_module(fdc)

SHA = "0123456789abcdef0123456789abcdef01234567"


@pytest.mark.parametrize(
    "body, expected",
    [
        ("/full-data", (True, "")),
        ("  /full-data  \nthanks!", (True, "")),
        (f"/full-data {SHA}", (True, SHA)),
        (f"/full-data {SHA.upper()[:12]}", (True, SHA[:12])),
        ("/full-data now please", (False, "")),
        ("/full-data abc; rm -rf /", (False, "")),
        ("/full-datas", None),
        ("please run /full-data", None),
        ("", None),
        ("LGTM\n/full-data", None),
    ],
)
def test_parse(body, expected):
    assert fdc.parse(body) == expected


def test_maintainer_can_run():
    d = fdc.decide("/full-data", "chris-tela", "OWNER", "User")
    assert d == fdc.Decision("run")


def test_maintainer_can_pin_a_sha():
    assert fdc.decide(f"/full-data {SHA}", "chris-tela", "OWNER", "User").pinned_sha == SHA


@pytest.mark.parametrize(
    "login, association, user_type",
    [
        ("someone", "CONTRIBUTOR", "User"),
        ("someone", "OWNER", "User"),  # association alone isn't enough
        ("chris-tela", "CONTRIBUTOR", "User"),  # nor is the name alone
        ("chris-tela", "MEMBER", "User"),
        ("chris-tela", "COLLABORATOR", "User"),
        ("chris-tela", "OWNER", "Bot"),
        ("Chris-Tela", "OWNER", "User"),
        ("", "", ""),
    ],
)
def test_everyone_else_is_refused_politely(login, association, user_type):
    d = fdc.decide("/full-data", login, association, user_type)
    assert d.action == "refuse"
    assert "Only the maintainer" in d.reply and "Nothing has been run" in d.reply
    assert d.pinned_sha == ""


def test_malformed_maintainer_command_is_refused_with_usage():
    d = fdc.decide("/full-data please", "chris-tela", "OWNER", "User")
    assert d.action == "refuse" and "/full-data <sha>" in d.reply


def test_other_comments_are_ignored():
    assert fdc.decide("Looks good", "someone", "NONE", "User") == fdc.Decision("ignore")


def test_main_writes_only_fixed_outputs(tmp_path, monkeypatch):
    out = tmp_path / "out"
    monkeypatch.setenv("GITHUB_OUTPUT", str(out))
    monkeypatch.setenv("COMMENT_BODY", f"/full-data {SHA}\nevil=1")
    monkeypatch.setenv("COMMENTER", "chris-tela")
    monkeypatch.setenv("ASSOCIATION", "OWNER")
    monkeypatch.setenv("COMMENTER_TYPE", "User")
    assert fdc.main(["--reply", str(tmp_path / "reply.md")]) == 0
    assert out.read_text() == f"action=run\npinned_sha={SHA}\n"
    assert (tmp_path / "reply.md").read_text() == ""
