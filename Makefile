# Shortcuts for local development. Each target is a plain command you can
# also run by hand; see README.md for what they do.
#
#   make setup       install Python and Node dependencies, copy .env, pull data
#   make db          start Postgres in Docker
#   make seed        create tables and load the sample data (reseed: drop everything first)
#   make api         run the API on port 8000
#   make web         run the web app on port 5173 (in a second terminal)
#   make romhack HACK=pokemon_my_hack   load a rom hack folder into the local database
#   make populate STEP="routes platinum"  add more data from PokeAPI (docs/contributing/populating-data.md)
#   make test        run the backend and frontend tests (or test-backend, test-frontend)
#   make lint        lint the web app
#   make check-data  the private data checks CI runs

PYTHON ?= python3
VENV   ?= .venv
PY     := $(VENV)/bin/python
FRONTEND := src/frontend

.PHONY: setup venv env data db seed reseed romhack populate api web test test-backend test-frontend lint check-data

setup: venv env data
	cd $(FRONTEND) && npm ci

venv:
	test -d $(VENV) || $(PYTHON) -m venv $(VENV)
	$(PY) -m pip install -r requirements-dev.txt

env:
	test -f .env || cp .env.example .env

# Copies the sample data (or $$NUZLIFY_DATA_DIR, if set) into the tree.
data:
	$(PY) scripts/sync_data.py pull

db:
	docker compose up -d --wait db

seed: db
	$(PY) scripts/dev_seed.py

# Drops every table first, including local accounts and game files.
reseed: db
	$(PY) scripts/dev_seed.py --reset

# Validates src/data/rom_hacks/$(HACK) and loads it (see docs/contributing/adding-a-rom-hack.md).
romhack:
	@test -n "$(HACK)" || (echo "usage: make romhack HACK=pokemon_my_hack" && exit 1)
	PYTHONPATH=src/backend $(PY) src/backend/populate_romhack.py src/data/rom_hacks/$(HACK)

# Runs a src/backend/populate.py step (see docs/contributing/populating-data.md).
populate:
	@test -n "$(STEP)" || (echo 'usage: make populate STEP="routes platinum"' && exit 1)
	cd src/backend && $(CURDIR)/$(PY) populate.py $(STEP)

api:
	PYTHONPATH=src/backend $(PY) -m uvicorn src.backend.api.main:app --host 0.0.0.0 --port 8000

web:
	cd $(FRONTEND) && npm run dev

test: test-backend test-frontend

test-backend:
	$(PY) -m pytest src/backend/tests -q

test-frontend:
	cd $(FRONTEND) && npx vitest run

lint:
	cd $(FRONTEND) && npm run lint

# Fails if a private data file is tracked by git or .gitignore is out of date.
check-data:
	$(PY) scripts/check_no_private_data.py
	$(PY) scripts/sync_data.py gitignore --check
