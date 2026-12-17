"""Copy the trainer front pics, gym badges and cover art the tracker serves
for Heart & Soul.

* Trainer sprites: every ``Pic:`` named in the trainer file is read from the
  game repository's ``graphics/trainers/front_pics`` and written to
  ``src/data/sprites/hns_<pic>.webp`` (64x64, same as the Unbound set).
* Badges: Heart & Soul awards the Johto and Kanto badges, so the HeartGold
  badge art is reused under ``src/data/badges/heart-and-soul_<n>.webp`` in
  this game's gym order (see ``trainers/gyms.json``).
* Cover art: the title art from the documentation site (``--title-art``) is
  scaled to the width the game picker uses.

Usage:
    python extract_sprites.py --repo /path/to/pokehns-expansion [--title-art title.png]
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import sys

from PIL import Image

from hns_common import GAME_SLUG, HACK_DIR, SOURCE_DIR, TRAINERS_DIR

DATA_DIR = os.path.dirname(os.path.dirname(HACK_DIR))          # src/data
SPRITES_DIR = os.path.join(DATA_DIR, "sprites")
BADGES_DIR = os.path.join(DATA_DIR, "badges")
FRONTEND_GAMES_DIR = os.path.join(os.path.dirname(DATA_DIR), "frontend", "public", "images", "games")
COVER_WIDTH = 320


def pic_to_sprite_basename(pic: str) -> str:
    """``Leader Falkner Hns`` -> ``hns_leader_falkner_hns``."""
    return "hns_" + re.sub(r"\s+", "_", pic.strip().lower())


def pic_to_repo_file(pic: str) -> str:
    return re.sub(r"\s+", "_", pic.strip().lower()) + ".png"


def sprite_path_for_pic(pic: str) -> str:
    """Value stored in ``trainer.trainer_image`` for a trainer pic."""
    return f"data/sprites/{pic_to_sprite_basename(pic)}.webp"


def extract_trainer_sprites(repo: str) -> None:
    party = open(os.path.join(SOURCE_DIR, "trainers_hns.party"), encoding="utf-8").read()
    pics = sorted(set(re.findall(r"^Pic:\s*(.+?)\s*$", party, re.M)))
    front_dir = os.path.join(repo, "graphics", "trainers", "front_pics")
    os.makedirs(SPRITES_DIR, exist_ok=True)
    written = 0
    for pic in pics:
        src = os.path.join(front_dir, pic_to_repo_file(pic))
        if not os.path.exists(src):
            print(f"  [MISS] no front pic for '{pic}' ({src})", file=sys.stderr)
            continue
        img = Image.open(src).convert("RGBA")
        # Palette index 0 is the transparent backdrop in these 4bpp sprites;
        # PIL exposes it as an opaque colour, so key it out explicitly.
        pal_img = Image.open(src)
        if pal_img.mode == "P":
            bg = pal_img.getpalette()[0:3]
            pixels = img.load()
            w, h = img.size
            for y in range(h):
                for x in range(w):
                    r, g, b, _ = pixels[x, y]
                    if (r, g, b) == tuple(bg):
                        pixels[x, y] = (r, g, b, 0)
        dest = os.path.join(SPRITES_DIR, pic_to_sprite_basename(pic) + ".webp")
        img.save(dest, "WEBP", lossless=True)
        written += 1
    print(f"wrote {written}/{len(pics)} trainer sprites to {SPRITES_DIR}", file=sys.stderr)


def copy_badges() -> None:
    with open(os.path.join(TRAINERS_DIR, "gyms.json"), encoding="utf-8") as f:
        gyms = json.load(f)["gyms"]
    os.makedirs(BADGES_DIR, exist_ok=True)
    for gym in gyms:
        src = os.path.join(BADGES_DIR, gym["badge_source"] + ".webp")
        dest = os.path.join(BADGES_DIR, f"{GAME_SLUG}_{gym['gym_number']}.webp")
        shutil.copyfile(src, dest)
    print(f"copied {len(gyms)} badges", file=sys.stderr)


def make_cover(title_art: str) -> None:
    img = Image.open(title_art).convert("RGB")
    w, h = img.size
    img = img.resize((COVER_WIDTH, round(h * COVER_WIDTH / w)), Image.LANCZOS)
    os.makedirs(FRONTEND_GAMES_DIR, exist_ok=True)
    dest = os.path.join(FRONTEND_GAMES_DIR, f"{GAME_SLUG}.webp")
    img.save(dest, "WEBP", quality=88)
    print(f"wrote cover art {dest} ({img.size[0]}x{img.size[1]})", file=sys.stderr)


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", required=True, help="path to a pokehns-expansion checkout")
    ap.add_argument("--title-art", help="title.png from the documentation site, for the game picker cover")
    ap.add_argument("--skip-badges", action="store_true")
    args = ap.parse_args()

    extract_trainer_sprites(os.path.abspath(args.repo))
    if not args.skip_badges:
        copy_badges()
    if args.title_art:
        make_cover(args.title_art)


if __name__ == "__main__":
    main()
