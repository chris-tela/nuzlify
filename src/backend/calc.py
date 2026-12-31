import math

STAT_KEYS = ("hp", "attack", "defense", "special_attack", "special_defense", "speed")

IV_ALIASES = {
    "hp": "hp",
    "atk": "attack",
    "attack": "attack",
    "def": "defense",
    "defense": "defense",
    "spa": "special_attack",
    "sp_atk": "special_attack",
    "special_attack": "special_attack",
    "spd": "special_defense",
    "sp_def": "special_defense",
    "special_defense": "special_defense",
    "spe": "speed",
    "speed": "speed",
}

DV_ALIASES = {
    "hp": "hp",
    "at": "attack",
    "df": "defense",
    "sl": "special_attack",
    "sd": "special_defense",
    "sp": "speed",
}

NATURE_EFFECTS = {
    "Lonely": ("attack", "defense"),
    "Brave": ("attack", "speed"),
    "Adamant": ("attack", "special_attack"),
    "Naughty": ("attack", "special_defense"),
    "Bold": ("defense", "attack"),
    "Relaxed": ("defense", "speed"),
    "Impish": ("defense", "special_attack"),
    "Lax": ("defense", "special_defense"),
    "Timid": ("speed", "attack"),
    "Hasty": ("speed", "defense"),
    "Jolly": ("speed", "special_attack"),
    "Naive": ("speed", "special_defense"),
    "Modest": ("special_attack", "attack"),
    "Mild": ("special_attack", "defense"),
    "Quiet": ("special_attack", "speed"),
    "Rash": ("special_attack", "special_defense"),
    "Calm": ("special_defense", "attack"),
    "Gentle": ("special_defense", "defense"),
    "Sassy": ("special_defense", "speed"),
    "Careful": ("special_defense", "special_attack"),
}


def resolve_base_stats_for_generation(all_pokemon, generation):
    """Return the correct base stats dict for a given generation.

    Applies past_base_stats overrides from highest generation downward.
    For Gen 1, returns a 'special' key instead of special_attack/special_defense.
    """
    stats = {
        "hp": all_pokemon.base_hp,
        "attack": all_pokemon.base_attack,
        "defense": all_pokemon.base_defense,
        "special_attack": all_pokemon.base_special_attack,
        "special_defense": all_pokemon.base_special_defense,
        "speed": all_pokemon.base_speed,
    }

    past = all_pokemon.past_base_stats
    if not past:
        if generation <= 1:
            special = stats.pop("special_attack")
            stats.pop("special_defense")
            stats["special"] = special
        return stats

    sorted_entries = sorted(past, key=lambda e: e["generation"], reverse=True)

    for entry in sorted_entries:
        entry_gen = entry["generation"]
        if entry_gen >= generation:
            for stat_key, value in entry["stats"].items():
                if stat_key == "special":
                    if generation <= 1:
                        stats["special"] = value
                    else:
                        stats["special_attack"] = value
                else:
                    stats[stat_key] = value

    if generation <= 1:
        if "special" not in stats:
            stats["special"] = stats.get("special_attack", 0)
        stats.pop("special_attack", None)
        stats.pop("special_defense", None)

    return stats


def _extract_iv_payload(ivs):
    if isinstance(ivs, dict):
        if "dvs" in ivs and isinstance(ivs["dvs"], dict):
            return ivs["dvs"]
        if "ivs" in ivs and isinstance(ivs["ivs"], dict):
            return ivs["ivs"]
    return ivs


def _normalize_ivs(ivs):
    payload = _extract_iv_payload(ivs)
    if not isinstance(payload, dict):
        raise ValueError("IVs/DVs must be provided as a dict.")

    dv_only_keys = {"at", "df", "sl", "sd", "sp"}
    is_dv_format = any(key in dv_only_keys for key in payload.keys())
    aliases = DV_ALIASES if is_dv_format else IV_ALIASES
    normalized = {stat: 0 for stat in STAT_KEYS}

    for key, value in payload.items():
        if key not in aliases:
            continue
        stat_key = aliases[key]
        try:
            stat_value = int(value)
        except (TypeError, ValueError):
            continue
        if is_dv_format:
            stat_value = max(0, min(15, stat_value)) * 2
        else:
            stat_value = max(0, min(31, stat_value))
        normalized[stat_key] = stat_value

    return normalized


def _normalize_nature_name(nature):
    if nature is None:
        return None
    if hasattr(nature, "value"):
        return str(nature.value)
    return str(nature)


def _nature_multiplier(nature, stat_key):
    if stat_key == "hp":
        return 1.0
    nature_name = _normalize_nature_name(nature)
    if not nature_name:
        return 1.0
    effect = NATURE_EFFECTS.get(nature_name)
    if not effect:
        return 1.0
    increase, decrease = effect
    if stat_key == increase:
        return 1.1
    if stat_key == decrease:
        return 0.9
    return 1.0


def _calculate_stat(base, iv, level, nature_modifier=1.0, is_hp=False, ev=0):
    if is_hp and base == 1:
        return 1  # Shedinja, at any level
    if is_hp:
        return ((2 * base + iv + ev // 4) * level) // 100 + level + 10
    base_stat = ((2 * base + iv + ev // 4) * level) // 100 + 5
    return int(base_stat * nature_modifier)


def _calculate_gen12_stat(base, dv, level, stat_exp=0, is_hp=False):
    """Calculate a Gen 1-2 stat value.

    Formula:
      HP:    floor(((base + dv) * 2 + floor(ceil(sqrt(stat_exp)) / 4)) * level / 100) + level + 10
      Other: floor(((base + dv) * 2 + floor(ceil(sqrt(stat_exp)) / 4)) * level / 100) + 5
    """
    ev_bonus = min(255, math.ceil(math.sqrt(stat_exp))) // 4  # the games stop at 255
    core = ((base + dv) * 2 + ev_bonus) * level // 100
    if is_hp:
        return core + level + 10
    return core + 5


def derive_hp_dv(attack_dv, defense_dv, speed_dv, special_dv):
    """Derive HP DV from the LSBs of the other four DVs (Gen 1-2).

    HP DV = (attack_dv & 1) << 3 | (defense_dv & 1) << 2 | (speed_dv & 1) << 1 | (special_dv & 1)
    """
    return ((attack_dv & 1) << 3 |
            (defense_dv & 1) << 2 |
            (speed_dv & 1) << 1 |
            (special_dv & 1))


def calculate_dv_range(base, level, stat_exp, observed_stat, is_hp):
    """Find the min/max DV (0-15) that produces the observed stat in Gen 1-2.

    For non-HP stats, iterates DV 0-15.
    For HP, should NOT be called directly — HP DV is derived from other DVs via derive_hp_dv().
    Returns (min_dv, max_dv) or (None, None) if no DV matches.
    """
    matches = []
    for dv in range(16):
        calc = _calculate_gen12_stat(base, dv, level, stat_exp, is_hp)
        if calc == observed_stat:
            matches.append(dv)
    if not matches:
        return None, None
    return min(matches), max(matches)


def calculate_iv_range(base, level, nature_modifier, ev, observed_stat, is_hp):
    """Find the min/max IV (0-31) that produces the observed stat in Gen 3+.

    Uses the existing _calculate_stat() formula.
    Returns (min_iv, max_iv) or (None, None) if no IV matches.
    """
    matches = []
    for iv in range(32):
        calc = _calculate_stat(base, iv, level, nature_modifier, is_hp, ev)
        if calc == observed_stat:
            matches.append(iv)
    if not matches:
        return None, None
    return min(matches), max(matches)


def calculate_all_iv_ranges(all_pokemon, owned_pokemon, observed_stats, evs, generation):
    """Calculate IV/DV ranges for all stats, given observed stats and EVs.

    Returns dict with 'system' ('iv' or 'dv') and 'values' dict of ranges.
    """
    base_stats = resolve_base_stats_for_generation(all_pokemon, generation)
    level = owned_pokemon.level
    nature = owned_pokemon.nature

    if generation <= 2:
        # Gen 1-2: DVs (0-15), no natures
        # First, calculate ranges for the 4 non-HP stats
        values = {}
        for stat_key in ("attack", "defense", "speed", "special"):
            base = _base_for_stat(base_stats, stat_key)
            stat_exp = evs.get(stat_key, 0)
            observed = observed_stats.get(stat_key)
            if observed is None:
                values[stat_key] = {"min": None, "max": None}
                continue
            dv_min, dv_max = calculate_dv_range(base, level, stat_exp, observed, is_hp=False)
            values[stat_key] = {"min": dv_min, "max": dv_max}

        # HP DV is derived from LSBs of Attack, Defense, Speed, Special DVs.
        # Calculate all possible HP DVs from the cross-product of other DV ranges,
        # then intersect with HP DVs that produce the observed HP stat.
        hp_base = _base_for_stat(base_stats, "hp")
        hp_stat_exp = evs.get("hp", 0)
        hp_observed = observed_stats.get("hp")
        if hp_observed is not None:
            hp_formula_min, hp_formula_max = calculate_dv_range(
                hp_base, level, hp_stat_exp, hp_observed, is_hp=True
            )
            if hp_formula_min is None:
                values["hp"] = {"min": None, "max": None}
            else:
                formula_valid = set()
                for dv in range(16):
                    calc = _calculate_gen12_stat(hp_base, dv, level, hp_stat_exp, is_hp=True)
                    if calc == hp_observed:
                        formula_valid.add(dv)

                derived_valid = set()
                atk = values.get("attack", {"min": None})
                dfn = values.get("defense", {"min": None})
                spd = values.get("speed", {"min": None})
                spc = values.get("special", {"min": None})
                atk_range = range(atk["min"], atk["max"] + 1) if atk["min"] is not None else range(16)
                def_range = range(dfn["min"], dfn["max"] + 1) if dfn["min"] is not None else range(16)
                spd_range = range(spd["min"], spd["max"] + 1) if spd["min"] is not None else range(16)
                spc_range = range(spc["min"], spc["max"] + 1) if spc["min"] is not None else range(16)
                for a in atk_range:
                    for d in def_range:
                        for s in spd_range:
                            for sp in spc_range:
                                derived_valid.add(derive_hp_dv(a, d, s, sp))

                valid = formula_valid & derived_valid
                if valid:
                    values["hp"] = {"min": min(valid), "max": max(valid)}
                else:
                    values["hp"] = {"min": None, "max": None}
        else:
            values["hp"] = {"min": None, "max": None}

        return {"system": "dv", "values": values}
    else:
        # Gen 3+: IVs (0-31), natures apply
        values = {}
        for stat_key in STAT_KEYS:
            base = base_stats.get(stat_key, 0)
            ev = evs.get(stat_key, 0)
            observed = observed_stats.get(stat_key)
            if observed is None:
                values[stat_key] = {"min": None, "max": None}
                continue
            nature_mod = _nature_multiplier(nature, stat_key)
            is_hp = stat_key == "hp"
            iv_min, iv_max = calculate_iv_range(base, level, nature_mod, ev, observed, is_hp)
            values[stat_key] = {"min": iv_min, "max": iv_max}

        return {"system": "iv", "values": values}


def calculate_true_stats(all_pokemon, owned_pokemon, ivs, generation=None):
    """Calculate true stats assuming EVs are zero.

    When generation is provided, uses resolve_base_stats_for_generation() to
    obtain generation-correct base stats. Otherwise uses current base stats.
    """
    normalized_ivs = _normalize_ivs(ivs)
    level = owned_pokemon.level
    nature = owned_pokemon.nature

    if generation is not None:
        base_stats = resolve_base_stats_for_generation(all_pokemon, generation)
    else:
        base_stats = {
            "hp": all_pokemon.base_hp,
            "attack": all_pokemon.base_attack,
            "defense": all_pokemon.base_defense,
            "special_attack": all_pokemon.base_special_attack,
            "special_defense": all_pokemon.base_special_defense,
            "speed": all_pokemon.base_speed,
        }

    stats = {}
    for stat_key in STAT_KEYS:
        if stat_key not in base_stats:
            continue
        nature_modifier = _nature_multiplier(nature, stat_key)
        stats[stat_key] = _calculate_stat(
            base_stats[stat_key],
            normalized_ivs[stat_key],
            level,
            nature_modifier=nature_modifier,
            is_hp=stat_key == "hp",
            ev=0,
        )

    return stats


def _find_ev_for_stat(base, iv, level, nature_modifier, is_hp, target_stat):
    for ev in range(0, 253):
        if _calculate_stat(base, iv, level, nature_modifier, is_hp=is_hp, ev=ev) == target_stat:
            return ev

    best_ev = 0
    best_delta = None
    for ev in range(0, 253):
        stat_value = _calculate_stat(base, iv, level, nature_modifier, is_hp=is_hp, ev=ev)
        delta = abs(stat_value - target_stat)
        if best_delta is None or delta < best_delta:
            best_ev = ev
            best_delta = delta
    return best_ev


def calculate_evs_from_stats(all_pokemon, owned_pokemon, ivs, true_stats, generation=None):
    """Calculate EVs per stat, clamped to 0-252.

    When generation is provided, uses resolve_base_stats_for_generation() to
    obtain generation-correct base stats. Otherwise uses current base stats.
    """
    normalized_ivs = _normalize_ivs(ivs)
    level = owned_pokemon.level
    nature = owned_pokemon.nature

    if generation is not None:
        base_stats = resolve_base_stats_for_generation(all_pokemon, generation)
    else:
        base_stats = {
            "hp": all_pokemon.base_hp,
            "attack": all_pokemon.base_attack,
            "defense": all_pokemon.base_defense,
            "special_attack": all_pokemon.base_special_attack,
            "special_defense": all_pokemon.base_special_defense,
            "speed": all_pokemon.base_speed,
        }

    evs = {}
    for stat_key in STAT_KEYS:
        if stat_key not in true_stats:
            continue
        if stat_key not in base_stats:
            continue
        nature_modifier = _nature_multiplier(nature, stat_key)
        ev_value = _find_ev_for_stat(
            base_stats[stat_key],
            normalized_ivs[stat_key],
            level,
            nature_modifier,
            stat_key == "hp",
            true_stats[stat_key],
        )
        evs[stat_key] = max(0, min(252, ev_value))

    return evs


def _find_stat_exp_for_stat(base, dv, level, target_stat, is_hp):
    """Binary search for the minimum stat_exp (0-65535) that produces target_stat in Gen 1-2."""
    if _calculate_gen12_stat(base, dv, level, 0, is_hp) == target_stat:
        return 0

    max_stat = _calculate_gen12_stat(base, dv, level, 65535, is_hp)
    if max_stat < target_stat:
        return 65535

    lo, hi = 0, 65535
    result = 0
    while lo <= hi:
        mid = (lo + hi) // 2
        calc = _calculate_gen12_stat(base, dv, level, mid, is_hp)
        if calc == target_stat:
            result = mid
            hi = mid - 1
        elif calc < target_stat:
            lo = mid + 1
        else:
            hi = mid - 1

    return result


def calculate_stat_exp_from_stats(all_pokemon, owned_pokemon, dvs, observed_stats, generation):
    """Reverse-calculate Gen 1-2 stat experience from observed stats and known DVs."""
    base_stats = resolve_base_stats_for_generation(all_pokemon, generation)
    level = owned_pokemon.level

    stat_keys = ["hp", "attack", "defense", "speed"]
    # Gen 2 shows two Special stats, but both come from one DV and one Stat Exp.
    stat_keys.extend(["special"] if generation <= 1 else ["special", "special_attack", "special_defense"])

    result = {}
    for stat_key in stat_keys:
        base = _base_for_stat(base_stats, stat_key)
        observed = observed_stats.get(stat_key)
        dv = dvs.get(stat_key, 0)
        if observed is None:
            continue
        is_hp = stat_key == "hp"
        result[stat_key] = _find_stat_exp_for_stat(base, dv, level, observed, is_hp)

    return result



def stats_out_of_reach(all_pokemon, owned_pokemon, ivs, evs, observed_stats, generation):
    """The observed stats that these IVs and calculated EVs don't add up to.

    The EV calculations return the closest value when nothing fits, so a typo
    would otherwise come back as a believable 0 or 252.
    """
    base_stats = resolve_base_stats_for_generation(all_pokemon, generation)
    level = owned_pokemon.level
    wrong = []
    for stat_key, observed in observed_stats.items():
        if stat_key not in evs:
            continue
        base, iv, ev, is_hp = _base_for_stat(base_stats, stat_key), ivs.get(stat_key, 0), evs[stat_key], stat_key == "hp"
        if is_hp and base == 1:
            expected = 1  # Shedinja
        elif generation <= 2:
            expected = _calculate_gen12_stat(base, iv, level, ev, is_hp)
        else:
            expected = _calculate_stat(base, iv, level, _nature_multiplier(owned_pokemon.nature, stat_key), is_hp, ev)
        if expected != observed:
            wrong.append(stat_key)
    return wrong


GEN12_STAT_KEYS = ("hp", "attack", "defense", "special", "speed")

# The save importer writes these key spellings; the API writes STAT_KEYS spellings.
_STORED_KEY_ALIASES = {
    "sp_attack": "special_attack",
    "sp_defense": "special_defense",
}


def _stat_keys_for_generation(generation):
    return GEN12_STAT_KEYS if generation <= 2 else STAT_KEYS


def _unwrap_stored(payload):
    """Return the {stat: value} mapping from either storage shape.

    The API saves {"system": ..., "values": {...}}; the save importer writes a
    flat {stat: number} dict. Returns None when neither shape is present.
    """
    if not isinstance(payload, dict):
        return None
    if "values" in payload and isinstance(payload["values"], dict):
        return payload["values"]
    return payload


def _iv_ranges_from_stored(ivs, generation):
    """Return {stat_key: (min, max)}, defaulting to the full span when unknown."""
    max_iv = 15 if generation <= 2 else 31
    ranges = {key: (0, max_iv) for key in _stat_keys_for_generation(generation)}
    values = _unwrap_stored(ivs)
    if not values:
        return ranges

    for raw_key, raw_value in values.items():
        stat_key = _STORED_KEY_ALIASES.get(raw_key, raw_key)
        if stat_key not in ranges:
            continue
        if isinstance(raw_value, dict):
            low, high = raw_value.get("min"), raw_value.get("max")
        elif isinstance(raw_value, bool):
            continue
        elif isinstance(raw_value, (int, float)):
            low = high = raw_value
        else:
            continue
        if low is None or high is None:
            continue
        ranges[stat_key] = (max(0, int(low)), min(max_iv, int(high)))
    return ranges


def _evs_from_stored(evs, generation):
    """Return {stat_key: int}, defaulting to 0 when unknown."""
    result = {key: 0 for key in _stat_keys_for_generation(generation)}
    values = _unwrap_stored(evs)
    if not values:
        return result

    for raw_key, raw_value in values.items():
        stat_key = _STORED_KEY_ALIASES.get(raw_key, raw_key)
        if stat_key not in result or isinstance(raw_value, bool):
            continue
        try:
            result[stat_key] = max(0, int(raw_value))
        except (TypeError, ValueError):
            continue
    return result


def _base_for_stat(base_stats, stat_key):
    """Look up a base stat, resolving Gen 2's 'special' to the Sp. Atk base.

    resolve_base_stats_for_generation() only collapses to a 'special' key for
    gen <= 1, so Gen 2 needs the fallback.
    """
    if stat_key in base_stats:
        return base_stats[stat_key]
    if stat_key == "special":
        return base_stats.get("special_attack", 0)
    return 0


def _nature_effect(nature, stat_key):
    """Return "up", "down" or None for the nature's effect on a stat."""
    if stat_key == "hp":
        return None
    nature_name = _normalize_nature_name(nature)
    if not nature_name:
        return None
    effect = NATURE_EFFECTS.get(nature_name)
    if not effect:
        return None
    increase, decrease = effect
    if stat_key == increase:
        return "up"
    if stat_key == decrease:
        return "down"
    return None


def _hp_dv_range(iv_ranges):
    """Gen 1-2 HP DV is derived from the LSBs of the other four DVs.

    Exact only when all four contributing DVs are exact; otherwise the HP DV
    could be anything, so report the full span.
    """
    parts = [iv_ranges[key] for key in ("attack", "defense", "speed", "special")]
    if all(low == high for low, high in parts):
        derived = derive_hp_dv(parts[0][0], parts[1][0], parts[2][0], parts[3][0])
        return (derived, derived)
    return (0, 15)


def calculate_stat_spread(all_pokemon, owned_pokemon, ivs, evs, generation):
    """Compute min/max stat totals from stored IVs/DVs and EVs/Stat Exp.

    Unknown IVs widen to the full span for the system; unknown EVs count as 0.
    """
    base_stats = resolve_base_stats_for_generation(all_pokemon, generation)
    level = owned_pokemon.level
    nature = owned_pokemon.nature
    is_gen12 = generation <= 2

    iv_ranges = _iv_ranges_from_stored(ivs, generation)
    ev_values = _evs_from_stored(evs, generation)

    if is_gen12:
        iv_ranges["hp"] = _hp_dv_range(iv_ranges)

    values = {}
    for stat_key in _stat_keys_for_generation(generation):
        base = _base_for_stat(base_stats, stat_key)
        iv_min, iv_max = iv_ranges[stat_key]
        ev = ev_values[stat_key]
        is_hp = stat_key == "hp"

        if is_gen12:
            effect = None
            total_min = _calculate_gen12_stat(base, iv_min, level, ev, is_hp)
            total_max = _calculate_gen12_stat(base, iv_max, level, ev, is_hp)
        else:
            effect = _nature_effect(nature, stat_key)
            modifier = _nature_multiplier(nature, stat_key)
            total_min = _calculate_stat(base, iv_min, level, modifier, is_hp, ev)
            total_max = _calculate_stat(base, iv_max, level, modifier, is_hp, ev)

        if is_hp and base == 1:
            # Shedinja is the only Pokemon with base HP 1; its HP is always 1.
            total_min = total_max = 1

        values[stat_key] = {
            "base": base,
            "iv_min": iv_min,
            "iv_max": iv_max,
            "ev": ev,
            "total_min": total_min,
            "total_max": total_max,
            "nature_effect": effect,
        }

    return {
        "system": "dv" if is_gen12 else "iv",
        "level": level,
        "nature": None if is_gen12 else _normalize_nature_name(nature),
        "values": values,
    }
