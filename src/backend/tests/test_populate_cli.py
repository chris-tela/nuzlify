"""populate.py's walkthrough lookup and command line (no network, no database)."""
import sys

import pytest

import populate


def test_walkthrough_order_uses_the_remake_region():
    region, order = populate.walkthrough_order("heartgold-soulsilver", "kanto")
    assert region == "johto"
    assert order[0] == "new-bark-town"


def test_walkthrough_order_for_a_later_game():
    region, order = populate.walkthrough_order("x-y", "kalos")
    assert region == "kalos"
    assert len(order) > 50


def test_walkthrough_order_unknown_group():
    with pytest.raises(ValueError):
        populate.walkthrough_order("not-a-game", "kanto")


def test_help_lists_every_step(monkeypatch, capsys):
    monkeypatch.setattr(sys, "argv", ["populate.py", "--help"])
    with pytest.raises(SystemExit):
        populate.main()
    out = capsys.readouterr().out
    for step in ("routes", "sprites", "pokemon", "forms", "types", "moves", "gyms"):
        assert step in out
