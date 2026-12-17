"""Move misplaced entries in version.locations_ordered (LOCAL database only).

Each fix cites the cached Bulbapedia walkthrough (scripts/_bulbapedia_cache) or a Bulbapedia page:

* Route 22 (Red, Blue, Yellow, FireRed, LeafGreen) moves from after Viridian Gym to right after the Pallet Town
  revisit. The walkthroughs reach Route 22 in Part 2, between Viridian City and Route 2, with a wild Pokemon
  table; Bulbapedia's Kanto Route 22 page puts the first rival battle there "after Oak's parcel is delivered".
* Whirl Islands (Gold, Silver, Crystal) moves from the post-game end of the list to right after Mahogany Gym.
  The walkthroughs (Part 9) say the islands are "impossible to reach ... without Whirlpool", and Bulbapedia's
  Whirlpool page says the Glacier Badge (Mahogany Gym) is required to use it outside of battle.
* Routes 105, 107 and 108 (Ruby, Sapphire, Emerald, Omega Ruby, Alpha Sapphire) leave their early slots, where
  the walkthroughs say the boat ride makes it "impossible to explore the area", and sit right after Petalburg
  Gym: Bulbapedia's Surf page says Surf needs the Balance Badge in RSE and ORAS. Emerald already lists them
  there, so its early copies are dropped; the other versions keep one copy, moved.
* Route 120 (Ruby, Sapphire, Omega Ruby, Alpha Sapphire) moves ahead of Fortree Gym. Part 11 of both
  walkthroughs: Fortree City > Route 120 > Fortree City > Fortree Gym ("there is no choice but to continue
  eastward to Route 120"). Emerald already has this order.
* Emerald gains mossdeep-gym after Mossdeep City (Part 14: Mossdeep City > Mossdeep Gym > Space Center) and
  sootopolis-gym after the second Sootopolis City (Part 17: Sky Pillar > Sootopolis City (second visit) >
  Sootopolis Gym). Ruby, Sapphire, Omega Ruby and Alpha Sapphire already list both gyms.

Entries are moved, not copied, so a game file's route_progress keeps matching the same number of visits.
Refuses any non-local database. Checks each version's starting state and stops on anything unexpected.
Idempotent: a version already in the fixed order is reported and left alone. Dry run unless --apply.
    python scripts/fix_location_order_local_db.py [--apply]
"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT), str(ROOT / "src" / "backend"), str(ROOT / "scripts")]

from sqlalchemy.orm.attributes import flag_modified  # noqa: E402

from src.backend.db.database import SessionLocal, engine  # noqa: E402
from src.backend.db import models  # noqa: E402
from _location_order_fixes import FIXES, SEA, planned  # noqa: E402

def main() -> None:
    apply = "--apply" in sys.argv
    if engine.url.host not in ("localhost", "127.0.0.1"):
        raise SystemExit(f"refusing: database host is {engine.url.host!r}, not local")
    print(f"database: {engine.url.render_as_string(hide_password=True)}  ({'apply' if apply else 'dry run'})")
    db = SessionLocal()
    versions = {v.version_name: v for v in db.query(models.Version).filter(models.Version.version_name.in_(FIXES))}
    for name in FIXES:
        v = versions[name]
        before = list(v.locations_ordered)
        after = planned(name, before)
        if after == before:
            print(f"{name}: already fixed")
            continue
        print(f"{name}: {len(before)} -> {len(after)} entries")
        for slug in dict.fromkeys(before + after):
            b = [i for i, x in enumerate(before) if x == slug]
            a = [i for i, x in enumerate(after) if x == slug]
            if b != a and (slug in SEA or slug in ("kanto-route-22", "whirl-islands", "hoenn-route-120",
                                                    "mossdeep-gym", "sootopolis-gym")):
                print(f"    {slug}: {b} -> {a}")
        v.locations_ordered = after
        flag_modified(v, "locations_ordered")
    if apply:
        db.commit()
        print("committed")
    else:
        db.rollback()
        print("dry run: nothing written (pass --apply)")


if __name__ == "__main__":
    main()
