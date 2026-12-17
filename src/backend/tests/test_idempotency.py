"""Tests for the idempotency decision logic (pure function, no DB)."""
from api.idempotency import should_short_circuit


class TestShouldShortCircuit:
    def test_no_key_never_short_circuits(self):
        assert should_short_circuit(None, None) is False
        assert should_short_circuit(None, 123) is False

    def test_key_but_unseen_does_not_short_circuit(self):
        assert should_short_circuit("op-abc", None) is False

    def test_key_and_seen_short_circuits(self):
        assert should_short_circuit("op-abc", 123) is True
