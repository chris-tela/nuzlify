"""Generate SQL INSERT statements from parsed trainer JSON for PostgreSQL/Supabase."""

import json
import os


def escape_sql(value: str) -> str:
    return value.replace("'", "''")


def sql_str(val):
    if val is None:
        return "NULL"
    return f"'{escape_sql(str(val))}'"


def sql_text_array(vals):
    if not vals:
        return "NULL"
    return "ARRAY[" + ", ".join(f"'{escape_sql(str(v))}'" for v in vals) + "]::TEXT[]"


def sql_int(val, default=0):
    if val is None:
        return str(default)
    return str(int(val))


def generate_regular_trainers(base_dir):
    json_path = os.path.join(base_dir, "regular_trainers.json")
    sql_path = os.path.join(base_dir, "regular_trainers_seed.sql")

    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    lines = []
    lines.append("-- Auto-generated seed data for Regular Trainers")
    lines.append("-- Source: Pokémon Unbound 2.1.1.1 Trainers Doc")
    lines.append("BEGIN;\n")

    for loc in data["locations"]:
        lines.append(
            f"INSERT INTO unbound_locations (name) VALUES ({sql_str(loc['name'])}) ON CONFLICT (name) DO NOTHING;"
        )

    lines.append("")

    for trainer in data["trainers"]:
        loc = escape_sql(trainer["location"])
        lines.append(
            f"WITH ins_trainer AS ("
            f"INSERT INTO unbound_trainers "
            f"(trainer_name, trainer_class, sprite, location_id, is_double_battle, "
            f"trainer_items, difficulty, trainer_importance) "
            f"VALUES ({sql_str(trainer['trainer_name'])}, {sql_str(trainer['trainer_class'])}, "
            f"{sql_str(trainer['sprite'])}, "
            f"(SELECT id FROM unbound_locations WHERE name = '{loc}'), "
            f"{'TRUE' if trainer['is_double_battle'] else 'FALSE'}, "
            f"{sql_text_array(trainer['trainer_items'])}, 'Regular', 'REGULAR') "
            f"RETURNING id)"
        )

        for slot, poke in enumerate(trainer["pokemon"]):
            prefix = "INSERT INTO unbound_trainer_pokemon (trainer_id, slot, pokemon_name, level, held_item) " if slot == 0 else "UNION ALL "
            lines.append(
                f"{prefix}SELECT id, {slot}, {sql_str(poke['pokemon_name'])}, "
                f"{sql_int(poke['level'])}, {sql_str(poke['held_item'])} FROM ins_trainer"
            )

        lines.append(";\n")

    lines.append("COMMIT;")

    with open(sql_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print(f"Wrote regular trainers SQL to {sql_path}")


def pokemon_insert_fragment(slot, poke, table="unbound_trainer_pokemon"):
    evs = poke.get("evs") or {}
    prefix = f"INSERT INTO {table} (trainer_id, slot, pokemon_name, level, ability, held_item, nature, moves, ev_hp, ev_attack, ev_defense, ev_special_attack, ev_special_defense, ev_speed) " if slot == 0 else "UNION ALL "

    return (
        f"{prefix}SELECT id, {slot}, {sql_str(poke['pokemon_name'])}, "
        f"{sql_int(poke['level'])}, {sql_str(poke.get('ability'))}, "
        f"{sql_str(poke.get('held_item'))}, {sql_str(poke.get('nature'))}, "
        f"{sql_text_array(poke.get('moves'))}, "
        f"{sql_int(evs.get('hp'))}, {sql_int(evs.get('attack'))}, "
        f"{sql_int(evs.get('defense'))}, {sql_int(evs.get('special_attack'))}, "
        f"{sql_int(evs.get('special_defense'))}, {sql_int(evs.get('speed'))} "
        f"FROM ins_trainer"
    )


def generate_boss_trainers(base_dir):
    json_path = os.path.join(base_dir, "boss_trainers.json")
    sql_path = os.path.join(base_dir, "boss_trainers_seed.sql")

    with open(json_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    # Collect unique locations for insertion
    locations = set()
    for t in data["trainers"]:
        if t.get("location"):
            locations.add(t["location"])

    lines = []
    lines.append("-- Auto-generated seed data for Boss Trainers (Difficult, Expert, Insane)")
    lines.append("-- Source: Pokémon Unbound 2.1.1.1 Trainers Doc")
    lines.append("BEGIN;\n")

    for loc in sorted(locations):
        lines.append(
            f"INSERT INTO unbound_locations (name) VALUES ({sql_str(loc)}) ON CONFLICT (name) DO NOTHING;"
        )

    lines.append("")

    importance_map = {
        "Difficult": "DIFFICULT",
        "Expert": "EXPERT",
        "Insane": "INSANE",
    }

    for trainer in data["trainers"]:
        importance = importance_map.get(trainer["difficulty"], trainer["difficulty"].upper())
        is_double = "TRUE" if trainer.get("fight_gimmicks") and "Double Battle" in str(trainer["fight_gimmicks"]) else "FALSE"

        location_clause = (
            f"(SELECT id FROM unbound_locations WHERE name = '{escape_sql(trainer['location'])}')"
            if trainer.get("location")
            else "NULL"
        )

        lines.append(
            f"WITH ins_trainer AS ("
            f"INSERT INTO unbound_trainers "
            f"(trainer_name, trainer_class, sprite, category, location_id, location_raw, "
            f"is_double_battle, fight_gimmicks, trainer_items, difficulty, trainer_importance, starter_context) "
            f"VALUES ({sql_str(trainer['trainer_name'])}, {sql_str(trainer['trainer_class'])}, "
            f"{sql_str(trainer['sprite'])}, {sql_str(trainer.get('category'))}, "
            f"{location_clause}, {sql_str(trainer.get('location'))}, "
            f"{is_double}, {sql_str(trainer.get('fight_gimmicks'))}, "
            f"{sql_text_array(trainer.get('trainer_items'))}, "
            f"{sql_str(trainer['difficulty'])}, '{importance}', "
            f"{sql_str(trainer.get('starter_context'))}) "
            f"RETURNING id)"
        )

        for slot, poke in enumerate(trainer["pokemon"]):
            lines.append(pokemon_insert_fragment(slot, poke))

        lines.append(";")

        # Partner pokemon
        partner = trainer.get("partner")
        if partner and partner.get("pokemon"):
            lines.append(
                f"WITH ins_trainer AS (SELECT id FROM unbound_trainers WHERE "
                f"trainer_name = {sql_str(trainer['trainer_name'])} AND "
                f"difficulty = {sql_str(trainer['difficulty'])} AND "
                f"trainer_importance = '{importance}' "
                f"ORDER BY id DESC LIMIT 1)"
            )
            for slot, poke in enumerate(partner["pokemon"]):
                prefix = (
                    "INSERT INTO unbound_partner_pokemon "
                    "(trainer_id, partner_name, slot, pokemon_name, level, ability, held_item, nature, moves, "
                    "ev_hp, ev_attack, ev_defense, ev_special_attack, ev_special_defense, ev_speed) "
                    if slot == 0
                    else "UNION ALL "
                )
                evs = poke.get("evs") or {}
                lines.append(
                    f"{prefix}SELECT id, {sql_str(partner.get('partner_name'))}, {slot}, "
                    f"{sql_str(poke['pokemon_name'])}, {sql_int(poke['level'])}, "
                    f"{sql_str(poke.get('ability'))}, {sql_str(poke.get('held_item'))}, "
                    f"{sql_str(poke.get('nature'))}, {sql_text_array(poke.get('moves'))}, "
                    f"{sql_int(evs.get('hp'))}, {sql_int(evs.get('attack'))}, "
                    f"{sql_int(evs.get('defense'))}, {sql_int(evs.get('special_attack'))}, "
                    f"{sql_int(evs.get('special_defense'))}, {sql_int(evs.get('speed'))} "
                    f"FROM ins_trainer"
                )
            lines.append(";")

        lines.append("")

    lines.append("COMMIT;")

    with open(sql_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

    print(f"Wrote boss trainers SQL to {sql_path}")


def main():
    base_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "trainers")
    generate_regular_trainers(base_dir)
    generate_boss_trainers(base_dir)


if __name__ == "__main__":
    main()
