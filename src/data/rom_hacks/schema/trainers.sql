-- Schema for Pokémon Unbound trainer data
-- Compatible with PostgreSQL and Supabase

CREATE TABLE IF NOT EXISTS unbound_locations (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    game TEXT NOT NULL DEFAULT 'Pokemon Unbound',
    version TEXT NOT NULL DEFAULT '2.1.1.1',
    walkthrough_order INTEGER,
    category TEXT,
    walkthrough_part INTEGER
);

CREATE TABLE IF NOT EXISTS unbound_trainers (
    id SERIAL PRIMARY KEY,
    trainer_name TEXT NOT NULL,
    trainer_class TEXT NOT NULL,
    sprite TEXT,
    category TEXT,
    location_id INTEGER REFERENCES unbound_locations(id),
    location_raw TEXT,
    is_double_battle BOOLEAN NOT NULL DEFAULT FALSE,
    fight_gimmicks TEXT,
    trainer_items TEXT[],
    difficulty TEXT NOT NULL DEFAULT 'Regular',
    trainer_importance TEXT NOT NULL DEFAULT 'REGULAR',
    starter_context TEXT
);

CREATE TABLE IF NOT EXISTS unbound_trainer_pokemon (
    id SERIAL PRIMARY KEY,
    trainer_id INTEGER NOT NULL REFERENCES unbound_trainers(id),
    slot INTEGER NOT NULL,
    pokemon_name TEXT NOT NULL,
    level INTEGER NOT NULL,
    ability TEXT,
    held_item TEXT,
    nature TEXT,
    moves TEXT[],
    ev_hp INTEGER DEFAULT 0,
    ev_attack INTEGER DEFAULT 0,
    ev_defense INTEGER DEFAULT 0,
    ev_special_attack INTEGER DEFAULT 0,
    ev_special_defense INTEGER DEFAULT 0,
    ev_speed INTEGER DEFAULT 0,
    UNIQUE (trainer_id, slot)
);

CREATE TABLE IF NOT EXISTS unbound_partner_pokemon (
    id SERIAL PRIMARY KEY,
    trainer_id INTEGER NOT NULL REFERENCES unbound_trainers(id),
    partner_name TEXT,
    slot INTEGER NOT NULL,
    pokemon_name TEXT NOT NULL,
    level INTEGER NOT NULL,
    ability TEXT,
    held_item TEXT,
    nature TEXT,
    moves TEXT[],
    ev_hp INTEGER DEFAULT 0,
    ev_attack INTEGER DEFAULT 0,
    ev_defense INTEGER DEFAULT 0,
    ev_special_attack INTEGER DEFAULT 0,
    ev_special_defense INTEGER DEFAULT 0,
    ev_speed INTEGER DEFAULT 0,
    UNIQUE (trainer_id, slot)
);

CREATE INDEX IF NOT EXISTS idx_unbound_trainers_location ON unbound_trainers(location_id);
CREATE INDEX IF NOT EXISTS idx_unbound_trainers_class ON unbound_trainers(trainer_class);
CREATE INDEX IF NOT EXISTS idx_unbound_trainers_difficulty ON unbound_trainers(difficulty);
CREATE INDEX IF NOT EXISTS idx_unbound_trainers_importance ON unbound_trainers(trainer_importance);
CREATE INDEX IF NOT EXISTS idx_unbound_trainers_category ON unbound_trainers(category);
CREATE INDEX IF NOT EXISTS idx_unbound_trainer_pokemon_trainer ON unbound_trainer_pokemon(trainer_id);
CREATE INDEX IF NOT EXISTS idx_unbound_trainer_pokemon_name ON unbound_trainer_pokemon(pokemon_name);
CREATE INDEX IF NOT EXISTS idx_unbound_partner_pokemon_trainer ON unbound_partner_pokemon(trainer_id);
