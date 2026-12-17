"""Add item rows (and sprites) the item table is missing.

The item table holds PokeAPI's "holdable" items plus mega stones and
Z-crystals. Imported saves also hold potions, balls, TMs, fossils and battle
items PokeAPI doesn't flag as holdable (Memories, Drives, Thick Club...), so
those Pokemon showed no item sprite or description. ITEMS lists every such
item seen held in prod (Nov 2026) plus the Gen 3-7 battle items from PokeAPI's
held-item categories that the table lacked. Keys are the app slug, values the
PokeAPI identifier.

Steps:
  python scripts/add_missing_items.py --build      # fetch PokeAPI -> scripts/data/missing_items.json + sprites
  python scripts/add_missing_items.py              # dry run against the local DB
  python scripts/add_missing_items.py --commit     # insert into the local DB
  python scripts/add_missing_items.py --prod [--commit]
  python scripts/add_missing_items.py [--prod] --revert [--commit]   # delete exactly these rows again

Inserts only rows whose id and name are both free; refuses if an id is taken
by a different name. Revert deletes only rows matching this file's id + name.
"""
from __future__ import annotations

import argparse
import io
import json
import os
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "scripts" / "data" / "missing_items.json"
SPRITES = ROOT / "src" / "backend" / "assets" / "sprites" / "items"

SEEN_IN_PROD = """
absorb-bulb antidote berry-juice big-pearl bloom-mail blue-flute blue-shard boost-mulch cleanse-tag
deep-sea-scale deep-sea-tooth energy-powder escape-rope ether fire-stone full-heal grass-memory
great-ball griseous-orb guard-spec heart-scale helix-fossil honey kelpsy-berry lava-cookie lemonade
lucky-punch lycanium-z magmarizer max-repel metal-powder moomoo-milk nanab-berry nomel-berry nugget
pearl plume-fossil poke-doll poke-toy potion pp-max pretty-wing prism-scale protein psychic-memory
qualot-berry quick-ball rabuta-berry red-flute red-shard relic-band relic-gold repeat-ball repel
resist-wing revival-herb sacred-ash shock-drive skull-fossil spelon-berry stardust stick super-potion
super-repel sweet-heart thick-club tm07 tm08 tm10 tm19 tm36 tm38 tm47 ultra-ball ultranecrozium-z
up-grade wepear-berry x-attack x-sp-def
""".split()
BATTLE_ITEMS = """
binding-band cell-battery eject-button float-stone luminous-moss misty-seed pass-orb psychic-seed
ring-target ghost-gem poison-gem psychic-gem rock-gem bug-memory dark-memory dragon-memory
electric-memory fairy-memory fighting-memory fire-memory flying-memory ghost-memory ground-memory
ice-memory poison-memory rock-memory steel-memory water-memory pixie-plate adamant-orb burn-drive
chill-drive douse-drive lustrous-orb pink-nectar purple-nectar quick-powder red-nectar soul-dew
yellow-nectar pure-incense
""".split()
# PokeAPI lists held Z-crystals with a suffix; everything else uses the slug.
POKEAPI_ID = {"lycanium-z": "lycanium-z--held", "ultranecrozium-z": "ultranecrozium-z--held"}
ITEMS = {s: POKEAPI_ID.get(s, s) for s in SEEN_IN_PROD + BATTLE_ITEMS}


def build() -> None:
    import requests
    from PIL import Image

    SPRITES.mkdir(parents=True, exist_ok=True)
    rows = []
    for slug, ident in sorted(ITEMS.items()):
        r = requests.get(f"https://pokeapi.co/api/v2/item/{ident}", timeout=30)
        r.raise_for_status()
        d = r.json()
        desc = next((e["short_effect"] for e in d.get("effect_entries", [])
                     if e["language"]["name"] == "en"), None)
        sprite = None
        url = (d.get("sprites") or {}).get("default")
        path = SPRITES / f"{slug}.webp"
        if path.exists():
            sprite = path.name
        elif url:
            img = requests.get(url, timeout=30)
            if img.status_code == 200:
                Image.open(io.BytesIO(img.content)).convert("RGBA").save(path, "WEBP")
                sprite = path.name
        rows.append({"id": d["id"], "name": slug, "description": desc, "sprite": sprite,
                     "pokeapi": ident})
        print(f"{d['id']:>5} {slug:<20} sprite={'yes' if sprite else 'NO'}")
        time.sleep(0.1)
    DATA.parent.mkdir(exist_ok=True)
    DATA.write_text(json.dumps(rows, indent=1) + "\n", encoding="utf-8")
    print(f"\n{len(rows)} rows -> {DATA}")


def connect(prod: bool, commit: bool):
    if prod:
        sys.path.insert(0, str(ROOT / "scripts"))
        import _prod
        print("Target:", _prod.describe())
        return _prod.connect(readonly=not commit)
    import psycopg2
    sys.path.insert(0, str(ROOT / "src" / "backend"))
    from db.database import SQLALCHEMY_DATABASE_URL as url
    print("Target: local", url.split("@")[-1])
    conn = psycopg2.connect(url)
    if not commit:
        conn.set_session(readonly=True)
    return conn


def apply(prod: bool, commit: bool, revert: bool) -> None:
    rows = json.loads(DATA.read_text(encoding="utf-8"))
    conn = connect(prod, commit)
    conn.autocommit = False
    try:
        cur = conn.cursor()
        cur.execute("select id, name from item")
        by_id = dict(cur.fetchall())
        names = set(by_id.values())
        if revert:
            todo = [r for r in rows if by_id.get(r["id"]) == r["name"]]
            print(f"REVERT: {len(todo)} of {len(rows)} rows present and will be deleted")
            sql = "delete from item where id = %(id)s and name = %(name)s"
        else:
            clash = [r for r in rows if r["id"] in by_id and by_id[r["id"]] != r["name"]]
            if clash:
                raise SystemExit("ABORT: ids already used by other items: "
                                 + ", ".join(f"{r['id']}={by_id[r['id']]} (want {r['name']})" for r in clash))
            todo = [r for r in rows if r["id"] not in by_id and r["name"] not in names]
            skipped = len(rows) - len(todo)
            print(f"{len(todo)} rows to insert, {skipped} already present")
            sql = ("insert into item (id, name, description, sprite) "
                   "values (%(id)s, %(name)s, %(description)s, %(sprite)s)")
        for r in todo:
            print(f"  {r['id']:>5} {r['name']:<20} sprite={r['sprite'] or '-'}")
        if commit:
            n = 0
            for r in todo:
                cur.execute(sql, r)
                n += cur.rowcount
            conn.commit()
            print(f"COMMITTED: {n} rows {'deleted' if revert else 'inserted'}.")
        else:
            conn.rollback()
            print("DRY RUN - nothing written. Re-run with --commit.")
    except BaseException:
        conn.rollback()
        raise
    finally:
        conn.close()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--build", action="store_true")
    ap.add_argument("--prod", action="store_true")
    ap.add_argument("--commit", action="store_true")
    ap.add_argument("--revert", action="store_true")
    a = ap.parse_args()
    if a.build:
        return build()
    apply(a.prod, a.commit, a.revert)


if __name__ == "__main__":
    os.chdir(ROOT)
    main()
