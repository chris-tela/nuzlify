"""Tests for IV/DV calculation functions in calc.py."""
from types import SimpleNamespace
from calc import (
    resolve_base_stats_for_generation,
    _calculate_gen12_stat,
    calculate_dv_range,
    derive_hp_dv,
    calculate_iv_range,
    calculate_all_iv_ranges,
    calculate_stat_exp_from_stats,
    calculate_stat_spread,
    GEN12_STAT_KEYS,
)


def _make_pokemon(base_hp, base_atk, base_def, base_spa, base_spd, base_spe,
                  past_base_stats=None):
    """Create a SimpleNamespace mimicking an AllPokemon ORM object."""
    return SimpleNamespace(
        base_hp=base_hp,
        base_attack=base_atk,
        base_defense=base_def,
        base_special_attack=base_spa,
        base_special_defense=base_spd,
        base_speed=base_spe,
        past_base_stats=past_base_stats,
    )


class TestResolveBaseStats:
    def test_no_past_stats_returns_current(self):
        """Pokemon with no stat changes returns current stats for any gen."""
        pkmn = _make_pokemon(78, 84, 78, 109, 85, 100, past_base_stats=None)
        result = resolve_base_stats_for_generation(pkmn, 3)
        assert result == {
            "hp": 78, "attack": 84, "defense": 78,
            "special_attack": 109, "special_defense": 85, "speed": 100,
        }

    def test_gen1_special_stat(self):
        """Gen 1 should return 'special' key from past_base_stats."""
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90,
                             past_base_stats=[
                                 {"generation": 1, "stats": {"special": 50}},
                                 {"generation": 5, "stats": {"defense": 30, "special_defense": 40}},
                             ])
        result = resolve_base_stats_for_generation(pkmn, 1)
        assert "special" in result
        assert result["special"] == 50
        assert "special_attack" not in result
        assert "special_defense" not in result
        assert result["defense"] == 30

    def test_gen2_uses_split_stats(self):
        """Gen 2 should NOT use 'special' — uses sp_atk/sp_def split."""
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90,
                             past_base_stats=[
                                 {"generation": 1, "stats": {"special": 50}},
                                 {"generation": 5, "stats": {"defense": 30, "special_defense": 40}},
                             ])
        result = resolve_base_stats_for_generation(pkmn, 2)
        assert "special" not in result
        assert result["special_attack"] == 50
        assert result["special_defense"] == 40
        assert result["defense"] == 30

    def test_stat_buff_applied_before_gen(self):
        """Gen 5 Pikachu had defense=30, but Gen 6+ has defense=40."""
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90,
                             past_base_stats=[
                                 {"generation": 1, "stats": {"special": 50}},
                                 {"generation": 5, "stats": {"defense": 30, "special_defense": 40}},
                             ])
        result = resolve_base_stats_for_generation(pkmn, 5)
        assert result["defense"] == 30
        assert result["special_defense"] == 40

        result6 = resolve_base_stats_for_generation(pkmn, 6)
        assert result6["defense"] == 40
        assert result6["special_defense"] == 50

    def test_empty_past_stats_returns_current(self):
        """Empty list past_base_stats returns current stats with Gen 1 shape."""
        pkmn = _make_pokemon(78, 84, 78, 109, 85, 100, past_base_stats=[])
        result = resolve_base_stats_for_generation(pkmn, 1)
        assert result["hp"] == 78
        assert "special" in result
        assert "special_attack" not in result
        assert "special_defense" not in result


class TestGen12StatFormula:
    def test_hp_stat_no_stat_exp(self):
        """Gen 1 HP: floor(((base + dv) * 2) * level / 100) + level + 10."""
        # Pikachu base HP=35, DV=15, level=50, stat_exp=0
        result = _calculate_gen12_stat(base=35, dv=15, level=50, stat_exp=0, is_hp=True)
        assert result == 110  # ((35+15)*2*50)//100 + 50 + 10 = 50+50+10 = 110

    def test_other_stat_no_stat_exp(self):
        """Gen 1 non-HP: floor(((base + dv) * 2) * level / 100) + 5."""
        # Pikachu base Speed=90, DV=15, level=50, stat_exp=0
        result = _calculate_gen12_stat(base=90, dv=15, level=50, stat_exp=0, is_hp=False)
        assert result == 110  # ((90+15)*2*50)//100 + 5 = 105+5 = 110

    def test_stat_exp_effect(self):
        """Stat experience modifies the stat."""
        # With stat_exp=10000, floor(ceil(sqrt(10000))/4) = floor(100/4) = 25
        result = _calculate_gen12_stat(base=90, dv=15, level=50, stat_exp=10000, is_hp=False)
        # ((90+15)*2 + 25) * 50 // 100 + 5 = (210+25)*50//100+5 = 11750//100+5 = 117+5 = 122
        assert result == 122


class TestDVRange:
    def test_exact_match(self):
        """When only one DV produces the stat, returns that DV."""
        # Pikachu Speed base=90, DV=15, level=100, stat_exp=0
        # ((90+15)*2)*100//100+5 = 210+5 = 215
        min_dv, max_dv = calculate_dv_range(
            base=90, level=100, stat_exp=0, observed_stat=215, is_hp=False
        )
        assert min_dv == 15
        assert max_dv == 15

    def test_low_level_wide_range(self):
        """At low levels, multiple DVs can produce the same stat."""
        # base=50, level=5, stat_exp=0: DVs 0-9 all yield 10, DVs 10-15 all yield 11
        min_dv, max_dv = calculate_dv_range(
            base=50, level=5, stat_exp=0, observed_stat=10, is_hp=False
        )
        assert min_dv is not None
        assert min_dv < max_dv  # Should be a range

    def test_no_match_returns_none(self):
        """Impossible stat returns None, None."""
        min_dv, max_dv = calculate_dv_range(
            base=50, level=5, stat_exp=0, observed_stat=999, is_hp=False
        )
        assert min_dv is None
        assert max_dv is None

    def test_hp_dv_derived_from_other_dvs(self):
        """HP DV should be derived from LSBs of Attack, Defense, Speed, Special DVs."""
        # HP DV = (atk&1)<<3 | (def&1)<<2 | (spd&1)<<1 | (spc&1)
        assert derive_hp_dv(attack_dv=15, defense_dv=15, speed_dv=15, special_dv=15) == 15
        assert derive_hp_dv(attack_dv=14, defense_dv=14, speed_dv=14, special_dv=14) == 0
        assert derive_hp_dv(attack_dv=15, defense_dv=14, speed_dv=13, special_dv=12) == 10


class TestIVRange:
    def test_exact_match_high_level(self):
        """High level pokemon should produce exact IV at level 100."""
        # Charizard base_speed=100, level=100, Jolly (+speed), EV=252, IV=31
        # int(((200+31+63)*100//100+5)*1.1) = int((294+5)*1.1) = int(299*1.1) = int(328.9) = 328
        min_iv, max_iv = calculate_iv_range(
            base=100, level=100, nature_modifier=1.1, ev=252,
            observed_stat=328, is_hp=False
        )
        assert min_iv == 31
        assert max_iv == 31

    def test_wide_range_low_level(self):
        """Low level pokemon has wider IV range."""
        # base=50, level=5: IVs 0-15 yield 10, IVs 16-31 yield 11
        min_iv, max_iv = calculate_iv_range(
            base=50, level=5, nature_modifier=1.0, ev=0,
            observed_stat=10, is_hp=False
        )
        assert min_iv is not None
        assert min_iv < max_iv

    def test_hp_calculation(self):
        """HP uses a different formula (no nature modifier)."""
        # base=78, IV=31, level=50, EV=0: ((156+31)*50)//100+50+10 = 9350//100+60 = 93+60 = 153
        min_iv, max_iv = calculate_iv_range(
            base=78, level=50, nature_modifier=1.0, ev=0,
            observed_stat=153, is_hp=True
        )
        assert min_iv is not None
        assert 31 in range(min_iv, max_iv + 1)

    def test_no_match_returns_none(self):
        """Impossible stat returns None, None."""
        min_iv, max_iv = calculate_iv_range(
            base=50, level=5, nature_modifier=1.0, ev=0,
            observed_stat=999, is_hp=False
        )
        assert min_iv is None
        assert max_iv is None

    def test_nature_modifier_affects_range(self):
        """Boosted nature should produce different ranges than neutral."""
        neutral_min, neutral_max = calculate_iv_range(
            base=100, level=50, nature_modifier=1.0, ev=0,
            observed_stat=105, is_hp=False
        )
        boosted_min, boosted_max = calculate_iv_range(
            base=100, level=50, nature_modifier=1.1, ev=0,
            observed_stat=105, is_hp=False
        )
        assert (neutral_min, neutral_max) != (boosted_min, boosted_max) or \
               neutral_min is None or boosted_min is None


def _make_owned(level, nature=None):
    """Create a SimpleNamespace mimicking an OwnedPokemon."""
    return SimpleNamespace(level=level, nature=nature)


class TestCalculateAllIVRanges:
    def test_gen3_returns_iv_system(self):
        """Gen 3+ should return system='iv' with 6 stat keys."""
        pkmn = _make_pokemon(78, 84, 78, 109, 85, 100)
        owned = _make_owned(level=50, nature="Modest")
        observed = {"hp": 153, "attack": 89, "defense": 83,
                    "special_attack": 125, "special_defense": 90, "speed": 105}
        evs = {"hp": 0, "attack": 0, "defense": 0,
               "special_attack": 0, "special_defense": 0, "speed": 0}

        result = calculate_all_iv_ranges(pkmn, owned, observed, evs, generation=3)
        assert result["system"] == "iv"
        assert len(result["values"]) == 6
        for key in ("hp", "attack", "defense", "special_attack", "special_defense", "speed"):
            assert key in result["values"]

    def test_gen1_returns_dv_system(self):
        """Gen 1 should return system='dv' with 5 stat keys including 'special'."""
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90,
                             past_base_stats=[
                                 {"generation": 1, "stats": {"special": 50}},
                             ])
        owned = _make_owned(level=50, nature=None)
        observed = {"hp": 95, "attack": 65, "defense": 45, "special": 55, "speed": 95}
        evs = {"hp": 0, "attack": 0, "defense": 0, "special": 0, "speed": 0}

        result = calculate_all_iv_ranges(pkmn, owned, observed, evs, generation=1)
        assert result["system"] == "dv"
        assert "special" in result["values"]
        assert "special_attack" not in result["values"]
        assert "special_defense" not in result["values"]

    def test_result_values_have_min_max(self):
        """Each stat value should have min and max keys."""
        pkmn = _make_pokemon(78, 84, 78, 109, 85, 100)
        owned = _make_owned(level=50)
        observed = {"hp": 153, "attack": 89, "defense": 83,
                    "special_attack": 114, "special_defense": 90, "speed": 105}
        evs = {"hp": 0, "attack": 0, "defense": 0,
               "special_attack": 0, "special_defense": 0, "speed": 0}

        result = calculate_all_iv_ranges(pkmn, owned, observed, evs, generation=4)
        for stat, val in result["values"].items():
            assert "min" in val
            assert "max" in val


class TestCalculateStatExpFromStats:
    def test_gen1_pikachu_zero_stat_exp(self):
        """Pikachu level 25, no stat exp — should return 0 for all stats."""
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = SimpleNamespace(level=25, nature=None)
        hp_stat = _calculate_gen12_stat(35, 15, 25, 0, is_hp=True)
        atk_stat = _calculate_gen12_stat(55, 15, 25, 0, is_hp=False)
        observed = {"hp": hp_stat, "attack": atk_stat, "defense": 30, "special": 30, "speed": 40}
        dvs = {"hp": 15, "attack": 15, "defense": 10, "special": 10, "speed": 12}
        result = calculate_stat_exp_from_stats(pkmn, owned, dvs, observed, generation=1)
        assert result["hp"] == 0
        assert result["attack"] == 0

    def test_gen1_with_stat_exp(self):
        """Pikachu level 50 with known stat exp — reverse calculation matches."""
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = SimpleNamespace(level=50, nature=None)
        atk_stat = _calculate_gen12_stat(55, 12, 50, 10000, is_hp=False)
        dvs = {"attack": 12}
        observed = {"attack": atk_stat}
        result = calculate_stat_exp_from_stats(pkmn, owned, dvs, observed, generation=1)
        recalc = _calculate_gen12_stat(55, 12, 50, result["attack"], is_hp=False)
        assert recalc == atk_stat


class TestCalculateStatSpreadGen3Plus:
    def test_exact_ivs_collapse_to_a_single_total(self):
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = _make_owned(50)
        ivs = {"system": "iv", "values": {
            k: {"min": 31, "max": 31, "pinned": 31} for k in
            ("hp", "attack", "defense", "special_attack", "special_defense", "speed")
        }}
        evs = {"system": "ev", "values": {k: 0 for k in (
            "hp", "attack", "defense", "special_attack", "special_defense", "speed")}}

        result = calculate_stat_spread(pkmn, owned, ivs, evs, 3)

        assert result["system"] == "iv"
        assert result["level"] == 50
        # HP: floor((2*35 + 31 + 0) * 50/100) + 50 + 10 = 50 + 60 = 110
        assert result["values"]["hp"]["total_min"] == 110
        assert result["values"]["hp"]["total_max"] == 110
        # Speed: floor((2*90 + 31 + 0) * 50/100) + 5 = 105 + 5 = 110
        assert result["values"]["speed"]["total_min"] == 110
        assert result["values"]["speed"]["total_max"] == 110

    def test_iv_range_widens_the_total(self):
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = _make_owned(50)
        ivs = {"system": "iv", "values": {
            "attack": {"min": 0, "max": 31, "pinned": None}}}

        result = calculate_stat_spread(pkmn, owned, ivs, {}, 3)

        atk = result["values"]["attack"]
        assert atk["iv_min"] == 0 and atk["iv_max"] == 31
        # min: floor((110 + 0) * 0.5) + 5 = 60 ; max: floor((110 + 31) * 0.5) + 5 = 75
        assert atk["total_min"] == 60
        assert atk["total_max"] == 75

    def test_evs_raise_the_total(self):
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = _make_owned(50)
        ivs = {"system": "iv", "values": {"speed": {"min": 31, "max": 31, "pinned": 31}}}
        evs = {"system": "ev", "values": {"speed": 252}}

        result = calculate_stat_spread(pkmn, owned, ivs, evs, 3)

        # floor((180 + 31 + 63) * 0.5) + 5 = 137 + 5 = 142
        assert result["values"]["speed"]["total_min"] == 142
        assert result["values"]["speed"]["ev"] == 252

    def test_nature_applies_and_is_reported(self):
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = _make_owned(50, nature="Adamant")  # +attack, -special_attack
        ivs = {"system": "iv", "values": {
            "attack": {"min": 31, "max": 31, "pinned": 31},
            "special_attack": {"min": 31, "max": 31, "pinned": 31},
            "defense": {"min": 31, "max": 31, "pinned": 31}}}

        result = calculate_stat_spread(pkmn, owned, ivs, {}, 3)

        assert result["nature"] == "Adamant"
        assert result["values"]["attack"]["nature_effect"] == "up"
        assert result["values"]["special_attack"]["nature_effect"] == "down"
        assert result["values"]["defense"]["nature_effect"] is None
        # attack neutral would be 75; boosted = int(75 * 1.1) = 82
        assert result["values"]["attack"]["total_min"] == 82

    def test_no_saved_data_gives_the_full_possible_span(self):
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = _make_owned(50)

        result = calculate_stat_spread(pkmn, owned, None, None, 3)

        atk = result["values"]["attack"]
        assert atk["iv_min"] == 0 and atk["iv_max"] == 31
        assert atk["ev"] == 0
        assert atk["total_min"] < atk["total_max"]

    def test_flat_importer_payload_is_understood(self):
        """The save importer writes {stat: int} with sp_attack/sp_defense keys."""
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = _make_owned(50)
        ivs = {"hp": 31, "attack": 31, "defense": 31,
               "sp_attack": 31, "sp_defense": 31, "speed": 31}

        result = calculate_stat_spread(pkmn, owned, ivs, None, 3)

        assert result["values"]["special_attack"]["iv_min"] == 31
        assert result["values"]["special_attack"]["iv_max"] == 31

    def test_shedinja_hp_is_always_one(self):
        shedinja = _make_pokemon(1, 90, 45, 30, 30, 40)
        owned = _make_owned(50)

        result = calculate_stat_spread(shedinja, owned, None, None, 3)

        assert result["values"]["hp"]["total_min"] == 1
        assert result["values"]["hp"]["total_max"] == 1


class TestCalculateStatSpreadGen12:
    def test_uses_five_stats_with_a_single_special(self):
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = _make_owned(50)

        result = calculate_stat_spread(pkmn, owned, None, None, 2)

        assert result["system"] == "dv"
        assert set(result["values"]) == set(GEN12_STAT_KEYS)
        assert "special_attack" not in result["values"]

    def test_dv_span_is_zero_to_fifteen(self):
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = _make_owned(50)

        result = calculate_stat_spread(pkmn, owned, None, None, 1)

        assert result["values"]["attack"]["iv_min"] == 0
        assert result["values"]["attack"]["iv_max"] == 15

    def test_natures_are_ignored_in_gen_1_2(self):
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = _make_owned(50, nature="Adamant")

        result = calculate_stat_spread(pkmn, owned, None, None, 2)

        assert result["nature"] is None
        assert all(v["nature_effect"] is None for v in result["values"].values())

    def test_stat_exp_uses_the_sqrt_bonus(self):
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = _make_owned(50)
        ivs = {"system": "dv", "values": {"speed": {"min": 15, "max": 15, "pinned": 15}}}
        evs = {"system": "stat_exp", "values": {"speed": 65535}}

        result = calculate_stat_spread(pkmn, owned, ivs, evs, 2)

        expected = _calculate_gen12_stat(90, 15, 50, 65535, is_hp=False)
        assert result["values"]["speed"]["total_min"] == expected
        assert result["values"]["speed"]["ev"] == 65535

    def test_hp_dv_is_derived_when_the_other_four_are_exact(self):
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = _make_owned(50)
        ivs = {"system": "dv", "values": {
            "attack": {"min": 15, "max": 15, "pinned": 15},
            "defense": {"min": 15, "max": 15, "pinned": 15},
            "speed": {"min": 15, "max": 15, "pinned": 15},
            "special": {"min": 15, "max": 15, "pinned": 15}}}

        result = calculate_stat_spread(pkmn, owned, ivs, None, 2)

        # All four odd -> every LSB set -> HP DV 15
        assert result["values"]["hp"]["iv_min"] == 15
        assert result["values"]["hp"]["iv_max"] == 15

    def test_hp_dv_falls_back_to_full_span_when_any_dv_is_unknown(self):
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90)
        owned = _make_owned(50)
        ivs = {"system": "dv", "values": {
            "attack": {"min": 15, "max": 15, "pinned": 15},
            "defense": {"min": 0, "max": 15, "pinned": None}}}

        result = calculate_stat_spread(pkmn, owned, ivs, None, 2)

        assert result["values"]["hp"]["iv_min"] == 0
        assert result["values"]["hp"]["iv_max"] == 15

    def test_gen2_special_uses_the_sp_atk_base_not_zero(self):
        """Regression: resolve_base_stats_for_generation has no 'special' key
        for gen 2, so a naive lookup yields base 0."""
        pkmn = _make_pokemon(60, 65, 60, 130, 75, 110)
        owned = _make_owned(50)

        result = calculate_stat_spread(pkmn, owned, None, None, 2)

        assert result["values"]["special"]["base"] == 130

    def test_gen1_special_uses_the_gen1_base(self):
        pkmn = _make_pokemon(35, 55, 40, 50, 50, 90,
                             past_base_stats=[{"generation": 1, "stats": {"special": 50}}])
        owned = _make_owned(50)

        result = calculate_stat_spread(pkmn, owned, None, None, 1)

        assert result["values"]["special"]["base"] == 50


class TestGen2SpecialBaseStatRegression:
    def test_gen2_special_dv_range_uses_real_base_stat(self):
        # Base Sp. Atk 130, level 50, Special DV 15, no stat exp.
        pkmn = _make_pokemon(60, 65, 60, 130, 75, 110)
        owned = _make_owned(50)
        observed = _calculate_gen12_stat(130, 15, 50, 0, is_hp=False)

        result = calculate_all_iv_ranges(
            pkmn, owned, {"special": observed}, {"special": 0}, 2)

        # With base 0 (the bug) no DV can produce this stat, so the range is empty.
        assert result["values"]["special"]["min"] is not None
        assert result["values"]["special"]["min"] <= 15 <= result["values"]["special"]["max"]


def test_shedinja_always_has_one_hp():
    from src.backend.calc import _calculate_stat

    assert _calculate_stat(1, 31, 100, is_hp=True, ev=252) == 1
    assert _calculate_stat(1, 31, 100) > 1
