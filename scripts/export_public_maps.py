"""Write the public route map snapshot: one JSON file per map.

    python scripts/export_public_maps.py            (local database)
    python scripts/export_public_maps.py --prod     (production, read-only; what the app serves)

Reads every version's `locations_ordered` and `route` rows through the backend's
SQLAlchemy models and writes src/frontend/public/map-data/<mapId>.json plus
index.json, then refreshes the /maps entries in public/sitemap.xml. The files are
committed; the public /maps pages and the prerender read them.

Safety: without --prod the connection settings come from the main checkout's .env and
the script refuses to run unless the database host is local. With --prod it reads
PROD_DATABASE_URL from the environment or .env and opens a read-only session
(default_transaction_read_only), so it cannot write. It never prints the URL or any
.env value; the summary names the host only.
"""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from collections import defaultdict, deque
from datetime import date
import os
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
FRONTEND_PUBLIC = REPO / "src" / "frontend" / "public"
ROUTE_MAPS = FRONTEND_PUBLIC / "route-maps"
OUT_DIR = FRONTEND_PUBLIC / "map-data"
SITEMAP = FRONTEND_PUBLIC / "sitemap.xml"
MAIN_ENV = REPO / ".env"
# .env holding PROD_DATABASE_URL (maintainers only). PROD_DATABASE_URL in the
# environment wins; NUZLIFY_PROD_ENV points at another file.
PROD_ENV = Path(os.environ.get("NUZLIFY_PROD_ENV", str(REPO / ".env")))
SITE = "https://nuzlify.com"
LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}

# Copy of VERSION_TO_MAP in src/frontend/src/features/routeMap/mapIds.ts (a test keeps them equal).
VERSION_TO_MAP: dict[str, str] = {
    "red": "red-blue",
    "blue": "red-blue",
    "yellow": "yellow",
    "gold": "gold-silver",
    "silver": "gold-silver",
    "crystal": "crystal",
    "ruby": "ruby-sapphire",
    "sapphire": "ruby-sapphire",
    "emerald": "emerald",
    "firered": "firered-leafgreen",
    "leafgreen": "firered-leafgreen",
    "diamond": "diamond-pearl",
    "pearl": "diamond-pearl",
    "platinum": "platinum",
    "heartgold": "heartgold-soulsilver",
    "soulsilver": "heartgold-soulsilver",
    "black": "black-white",
    "white": "black-white",
    "black-2": "black-2-white-2",
    "white-2": "black-2-white-2",
    "x": "x-y",
    "y": "x-y",
    "sun": "sun-moon",
    "moon": "sun-moon",
    "ultra-sun": "ultra-sun-ultra-moon",
    "ultra-moon": "ultra-sun-ultra-moon",
    "omega-ruby": "omega-ruby-alpha-sapphire",
    "alpha-sapphire": "omega-ruby-alpha-sapphire",
    "heart-and-soul": "heart-and-soul",
    "renegade-platinum": "renegade-platinum",
    "emerald-kaizo": "emerald-kaizo",
    "blaze-black-2-redux": "bb2-vw2-redux",
    "volt-white-2-redux": "bb2-vw2-redux",
    "unbound": "unbound",
    "run-and-bun": "run-and-bun",
    "odyssey": "odyssey",
}

# Group labels as GuidesIndexPage.tsx shows them; index order follows this list.
GROUPS: list[tuple[str, list[str]]] = [
    ("Gen I", ["red-blue", "yellow"]),
    ("Gen II", ["gold-silver", "crystal"]),
    ("Gen III", ["ruby-sapphire", "emerald", "firered-leafgreen"]),
    ("Gen IV", ["diamond-pearl", "platinum", "heartgold-soulsilver"]),
    ("Gen V", ["black-white", "black-2-white-2"]),
    ("Gen VI", ["x-y", "omega-ruby-alpha-sapphire"]),
    ("Gen VII", ["sun-moon", "ultra-sun-ultra-moon"]),
    ("ROM Hack", ["unbound", "heart-and-soul", "renegade-platinum", "emerald-kaizo", "bb2-vw2-redux", "run-and-bun",
                  "odyssey"]),
]
# Guide pages whose path isn't /guides/<mapId>.
GUIDE_PATHS = {"bb2-vw2-redux": "/guides/blaze-black-2-volt-white-2-redux"}
# Maps with no guide page.
NO_GUIDE = {"odyssey"}
# The map file's name splits "Blaze Black 2 / Volt White 2 Redux" into labels that drop "Redux" from the first.
VERSION_LABEL_OVERRIDES = {"bb2-vw2-redux": ["Blaze Black 2 Redux", "Volt White 2 Redux"]}

# Methods that give one Pokémon, not a random wild encounter. A place whose rows only use these gets no page.
NON_WILD_METHODS = {
    "gift", "gift-egg", "npc-trade", "static", "pokeflute", "squirt-bottle", "wailmer-pail", "devon-scope",
}


def _load_route_map(map_id: str) -> dict:
    return json.loads((ROUTE_MAPS / f"{map_id}.json").read_text(encoding="utf-8"))


def map_title(route_map_file: dict) -> str:
    return route_map_file["name"].replace(" / ", " & ")


def version_labels(map_id: str, route_map_file: dict) -> list[str]:
    return VERSION_LABEL_OVERRIDES.get(map_id) or route_map_file["name"].split(" / ")


def _build_maps() -> dict[str, dict]:
    group_of = {m: g for g, ids in GROUPS for m in ids}
    maps: dict[str, dict] = {}
    for _, ids in GROUPS:
        for map_id in ids:
            rm = _load_route_map(map_id)
            names = [v for v, m in VERSION_TO_MAP.items() if m == map_id]
            labels = version_labels(map_id, rm)
            if len(labels) != len(names):
                raise ValueError(f"{map_id}: {len(names)} versions but labels {labels}")
            maps[map_id] = {
                "title": map_title(rm),
                "versions": list(zip(names, labels)),
                "group": group_of[map_id],
                "guide": None if map_id in NO_GUIDE else GUIDE_PATHS.get(map_id, f"/guides/{map_id}"),
            }
    return maps


MAPS = _build_maps()


# ---------- text helpers ----------

def _ascii_lower(name: str) -> str:
    s = unicodedata.normalize("NFD", str(name))
    return "".join(c for c in s if not unicodedata.combining(c)).lower()


def norm_key(name: str, strip: bool) -> str:
    """Mirror of normKey.ts / scripts/route_map/normKey.js."""
    s = _ascii_lower(name)
    if strip:
        s = re.sub(r"\(.*?\)", " ", s)
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def slugify(name: str) -> str:
    return norm_key(name, False).replace(" ", "-")


def unique_slugs(names: list[str]) -> list[str]:
    seen: dict[str, int] = {}
    out = []
    for n in names:
        base = slugify(n) or "place"
        seen[base] = seen.get(base, 0) + 1
        out.append(base if seen[base] == 1 else f"{base}-{seen[base]}")
    return out


def format_route_name(name: str) -> str:
    """Mirror of src/frontend/src/utils/formatRouteName.ts."""
    words = [w for w in re.split(r"[-\s]+", name or "") if w]
    return " ".join(w.upper() if re.fullmatch(r"b?\d+f", w, re.I) else w[:1].upper() + w[1:] for w in words)


# ---------- encounter rules ----------

def _methods(row) -> list[dict]:
    m = row[5] if isinstance(row, list) and len(row) > 5 else None
    return m if isinstance(m, list) else []


def is_wild_row(row) -> bool:
    return any((m.get("method") or "") not in NON_WILD_METHODS for m in _methods(row))


def _species(row) -> str:
    try:
        return (row[0].get("name") or "").lower()
    except (AttributeError, IndexError, TypeError):
        return ""


def family_keys(all_pokemon, species) -> dict[str, str]:
    """species -> family key: the family's base form (no pre-evolution), alphabetically first if several."""
    adj: dict[str, set[str]] = defaultdict(set)
    has_parent: set[str] = set()
    for mon in all_pokemon:
        name = (mon.name or "").lower()
        if not name:
            continue
        adj.setdefault(name, set())
        for evo in mon.evolution_data or []:
            try:
                child = evo["evolves_to"]["species"].lower()
            except (KeyError, TypeError, AttributeError):
                continue
            adj[name].add(child)
            adj[child].add(name)
            has_parent.add(child)
    out: dict[str, str] = {}
    for start in sorted({s.lower() for s in species if s}):
        if start in out:
            continue
        seen = {start}
        queue = deque([start])
        while queue:
            for nb in adj.get(queue.popleft(), ()):
                if nb not in seen:
                    seen.add(nb)
                    queue.append(nb)
        roots = sorted(s for s in seen if s not in has_parent) or sorted(seen)
        for s in seen:
            out[s] = roots[0]
    wanted = {s.lower() for s in species if s}
    return {s: out[s] for s in sorted(wanted)}


# ---------- snapshot ----------

def _node_labels(route_map_file: dict) -> dict[str, str]:
    """Exact (unstripped) normalised name -> node label, for non-sub matches. A place drawn as several pieces
    ("Route 2 (West)", "Route 2 (East)") is the whole place, so the piece's trailing "(...)" is dropped."""
    labels: dict[str, str] = {}
    for region in route_map_file.get("regions", []):
        by_key = {n["key"]: n.get("label") or n["key"] for n in region.get("nodes", [])}
        entries = [(k, e) for k, e in region.get("match", {}).items() if not e.get("sub") and e.get("nodes")]
        names_on: dict[str, int] = defaultdict(int)
        for _, entry in entries:
            for node in entry["nodes"]:
                names_on[node] += 1
        for k, entry in entries:
            if k in labels:
                continue
            label = by_key.get(entry["nodes"][0], entry["nodes"][0])
            if len(entry["nodes"]) > 1:
                label = re.sub(r"\s*\([^)]*\)\s*$", "", label) or label
            # Several places drawn on one node ("Pinwheel Forest Inside" / "Outside"): only the place the node is
            # named after takes its label; the others keep their own names, so no two pages share a title.
            named_after = {_compact(norm_key(label, True)), _compact(norm_key(label, False))}
            if any(names_on[n] > 1 for n in entry["nodes"]) and _compact(_bare(k)) not in named_after:
                continue
            labels[k] = label
    return labels


REGION_WORDS = {"kanto", "johto", "hoenn", "sinnoh", "unova", "kalos", "alola"}


def _bare(key: str) -> str:
    """A normalised place name without its leading region word: "sinnoh lake verity" -> "lake verity"."""
    words = key.split()
    return " ".join(words[1:]) if len(words) > 1 and words[0] in REGION_WORDS else key


def _compact(key: str) -> str:
    """Spaces dropped, so "diglett s cave" (from "Diglett's Cave") equals "digletts cave"."""
    return key.replace(" ", "")


# Leftover rows in the route table that duplicate a real area or name a placeholder, never a place a player sees:
# PokeAPI's "unknown area" sub-areas, the doubled "-zone-zone-" Safari Zone copies, the old Altering Cave a-i rows
# and "resort-area-area".
_JUNK_AREA = re.compile(r"unknown-(area|room)|-zone-zone-|^hoenn-altering-cave-[a-i]$|-area-area$")


def is_junk_area(name: str) -> bool:
    return bool(_JUNK_AREA.search(name.lower()))


def build_map_snapshot(map_id, meta, versions, route_map_file, families, generated_at) -> dict:
    version_names = [v["name"] for v in versions]

    # places: union of the versions' lists, first version's order, revisits folded
    place_names: list[str] = []
    seen: set[str] = set()
    for v in versions:
        for name in v["locations_ordered"] or []:
            if name and name.lower() not in seen:
                seen.add(name.lower())
                place_names.append(name)

    # rows per version, by lowercased route name; derived names per lowercased parent
    rows: dict[str, dict[str, list]] = defaultdict(dict)
    spelled: dict[str, str] = {}
    derived: dict[str, set[str]] = defaultdict(set)
    for v in versions:
        for r in v["routes"]:
            if is_junk_area(r["name"]):
                continue
            key = r["name"].lower()
            spelled.setdefault(key, r["name"])
            rows[key][v["name"]] = r["data"] or []
            if r.get("derives_from"):
                derived[r["derives_from"].lower()].add(key)

    labels = _node_labels(route_map_file)
    places = []
    for order, (name, slug) in enumerate(zip(place_names, unique_slugs(place_names))):
        own = name.lower()
        area_keys = ([own] if own in rows else []) + sorted(derived.get(own, set()) - {own})
        areas = []
        for key in area_keys:
            area_name = name if key == own else spelled[key]
            areas.append({
                "name": area_name,
                "label": format_route_name(area_name),
                "encounters": {vn: rows[key].get(vn, []) for vn in version_names},
            })
        has_wild = any(is_wild_row(row) for a in areas for rs in a["encounters"].values() for row in rs)
        places.append({
            "slug": slug,
            "name": name,
            "label": labels.get(norm_key(name, False)) or format_route_name(name),
            "order": order,
            "hasWild": has_wild,
            "areas": areas,
        })

    species = {_species(row) for p in places for a in p["areas"] for rs in a["encounters"].values() for row in rs}
    species.discard("")
    return {
        "mapId": map_id,
        "title": meta["title"],
        "group": meta["group"],
        "guide": meta["guide"],
        "norates": bool(route_map_file.get("norates")),
        "versions": [{"name": n, "label": label} for n, label in meta["versions"]],
        "generatedAt": generated_at,
        "families": {s: families[s] for s in sorted(species) if s in families},
        "places": places,
    }


def dump_json(obj) -> str:
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n"


def update_sitemap(xml: str, urls: list[str], lastmod: str) -> str:
    """Replace every /maps entry with `urls`, leaving the other entries byte-identical."""
    entry = re.compile(r"  <url>\s*<loc>([^<]*)</loc>[\s\S]*?</url>\n")
    kept = entry.sub(lambda m: "" if re.match(rf"{re.escape(SITE)}/maps(/|$)", m.group(1)) else m.group(0), xml)
    new = "".join(f"  <url>\n    <loc>{u}</loc>\n    <lastmod>{lastmod}</lastmod>\n  </url>\n" for u in urls)
    head, tail = kept.rsplit("</urlset>", 1)
    return head + new + "</urlset>" + tail


def require_local_host(host: str | None) -> None:
    if (host or "localhost") not in LOCAL_HOSTS:
        print("Refusing to run: the database host is not local. This script only reads the local database.")
        raise SystemExit(1)


# ---------- main ----------

def _prod_session():
    """A read-only session on production. The URL is never printed."""
    from dotenv import dotenv_values
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker

    url = (os.environ.get("PROD_DATABASE_URL") or dotenv_values(PROD_ENV).get("PROD_DATABASE_URL") or "").strip()
    if not url:
        print(f"PROD_DATABASE_URL is not set (environment or {PROD_ENV}).")
        raise SystemExit(1)
    if url.startswith("postgres://"):
        url = "postgresql://" + url[len("postgres://"):]
    eng = create_engine(url, connect_args={
        "sslmode": "require", "connect_timeout": 30,
        "options": "-c default_transaction_read_only=on",
    })
    return sessionmaker(bind=eng)(), eng.url.host or "?"


def main() -> int:
    from dotenv import load_dotenv

    load_dotenv(MAIN_ENV)
    sys.path.insert(0, str(REPO))
    from src.backend.db import models  # noqa: E402

    if "--prod" in sys.argv[1:]:
        SessionLocal, host = None, None
        prod_db, host = _prod_session()
    else:
        from src.backend.db.database import SessionLocal, engine  # noqa: E402
        host = engine.url.host or "localhost"
        require_local_host(host)
        prod_db = None

    today = date.today().isoformat()
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    db = prod_db if prod_db is not None else SessionLocal()
    try:
        version_rows = {v.version_name: v for v in db.query(models.Version).all()}
        all_mons = db.query(models.AllPokemon.name, models.AllPokemon.evolution_data).all()
        written, skipped, urls, index = [], [], [f"{SITE}/maps"], []
        total_places = total_pages = total_bytes = 0
        for map_id, meta in MAPS.items():
            names = [n for n, _ in meta["versions"]]
            missing = [n for n in names if n not in version_rows]
            if missing:
                print(f"WARNING: skipping {map_id}: versions missing from the DB: {', '.join(missing)}")
                skipped.append(map_id)
                continue
            versions = []
            for n in names:
                v = version_rows[n]
                routes = db.query(models.Route).filter(models.Route.version_id == v.version_id).all()
                versions.append({
                    "name": n,
                    "locations_ordered": list(v.locations_ordered or []),
                    "routes": [{"name": r.name, "derives_from": r.derives_from, "data": r.data} for r in routes],
                })
            snap0 = build_map_snapshot(map_id, meta, versions, _load_route_map(map_id), {}, today)
            species = [_species(row) for p in snap0["places"] for a in p["areas"]
                       for rs in a["encounters"].values() for row in rs]
            fams = family_keys(all_mons, species)
            snap = build_map_snapshot(map_id, meta, versions, _load_route_map(map_id), fams, today)
            text = dump_json(snap)
            (OUT_DIR / f"{map_id}.json").write_text(text, encoding="utf-8")
            pages = [p for p in snap["places"] if p["hasWild"]]
            urls.append(f"{SITE}/maps/{map_id}")
            urls += [f"{SITE}/maps/{map_id}/{p['slug']}" for p in pages]
            index.append({
                "mapId": map_id, "title": snap["title"], "group": snap["group"],
                "versions": snap["versions"], "places": len(snap["places"]), "pages": len(pages),
            })
            written.append(map_id)
            total_places += len(snap["places"])
            total_pages += len(pages)
            total_bytes += len(text.encode("utf-8"))
        idx_text = dump_json({"generatedAt": today, "maps": index})
        (OUT_DIR / "index.json").write_text(idx_text, encoding="utf-8")
        SITEMAP.write_text(update_sitemap(SITEMAP.read_text(encoding="utf-8"), urls, today), encoding="utf-8")
    finally:
        db.close()

    print(f"Read the database on host: {host}")
    print(f"Maps written: {len(written)}; skipped: {len(skipped)} {skipped if skipped else ''}")
    print(f"Places: {total_places}; place pages (wild Pokemon): {total_pages}; "
          f"places without a page: {total_places - total_pages}")
    print(f"Snapshot size: {(total_bytes + len(idx_text)) / 1_000_000:.2f} MB; sitemap /maps URLs: {len(urls)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
