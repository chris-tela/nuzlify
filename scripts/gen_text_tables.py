"""Regenerate src/backend/pokesave/encoding/tables.py from PKHeX.

Builds the character tables the save parser uses for nicknames and trainer
names, matching how PKHeX decodes them:

* Gen 1, Gen 2 (English) and Gen 3 (international and Japanese): parsed from the table
  literals in PKHeX's C# source (StringConverter1/2/3.cs), because their
  decode functions take .NET spans that pythonnet can't pass.
* Gen 4: PKHeX.Core's public StringConverter4Util.ConvertValue2CharG4 is
  called for every 16-bit code (the pinned test-only DLL).
* Gen 5/6: standard UTF-16 plus PKHeX's gender-symbol normalisation.

Gen 1/2 placeholders PKHeX uses internally for game glyphs are mapped to
what the glyph shows (per the comments in StringConverter1/2.cs) in
GEN12_DISPLAY.

The output is plain data; the app never imports PKHeX. The test
tests/test_text_encoding.py checks the result against the DLL.

Usage (repo root):
    python scripts/fetch_pkhex.py
    python scripts/gen_text_tables.py <path to a PKHeX source checkout>
"""
from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
BACKEND = REPO / "src" / "backend"
OUT = BACKEND / "pokesave" / "encoding" / "tables.py"
sys.path.insert(0, str(BACKEND))

from tests import savegen  # noqa: E402

PKHEX_VERSION = (BACKEND / "tests" / "_pkhex" / "VERSION").read_text().strip()

TERMINATORS = {"\0", "\uffff", "\u00ff"}

# Gen 1/2 PKHeX placeholder -> displayed text (StringConverter1/2.cs comments).
GEN12_DISPLAY = {
    "{": "PK",   # LPK, the PK glyph
    "}": "MN",   # LMN, the MN glyph
    "@": "Po",   # LPO
    "#": "Ke",   # LKE
    "%": "é",    # LEA, "é for Box/Mail"
    "\u2024": ".",  # DOT, the "." in MR.MIME
    # Gen 2 LI0-LI6 contractions; PKHeX InflateLigatures uses its LAP apostrophe (’).
    "０": "’d", "１": "’l", "２": "’m", "３": "’r", "４": "’s", "５": "’t", "６": "’v",
}
# Placeholders that never appear in names (mail line break, unused ligatures).
GEN12_DROP = {"⏎", "７", "８", "９", "Ａ", "Ｂ"}


def _unescape(lit: str) -> str:
    body = lit[1:-1]
    if body.startswith("\\u"):
        return chr(int(body[2:], 16))
    if body.startswith("\\"):
        return {"'": "'", "\\": "\\", "0": "\0", "n": "\n", "t": "\t"}[body[1:]]
    return body


class Source:
    """Resolve `const char` names across PKHeX's StringConverter*.cs files."""

    CONST = re.compile(r"const char (\w+)\s*=\s*([^;]+);")

    def __init__(self, strings_dir: Path):
        self.files = {p.stem: p.read_text(encoding="utf-8-sig") for p in strings_dir.glob("StringConverter*.cs")}
        self.consts = {
            cls: {m.group(1): m.group(2).strip() for m in self.CONST.finditer(text)}
            for cls, text in self.files.items()
        }

    def resolve(self, cls: str, expr: str) -> str:
        expr = expr.split("//")[0].strip()
        if expr.startswith("'"):
            return _unescape(expr)
        m = re.fullmatch(r"\(char\)\s*(\w+(?:\.\w+)?)", expr)
        if m:
            target = m.group(1)
            if target.startswith("0x"):
                return chr(int(target, 16))
            owner, name = target.split(".") if "." in target else (cls, target)
            raw = re.search(rf"const (?:ushort|byte|int) {name}\s*=\s*(0x[0-9A-Fa-f]+|\d+)", self.files[owner])
            return chr(int(raw.group(1), 0))
        owner, name = expr.split(".") if "." in expr else (cls, expr)
        if name in self.consts.get(owner, {}):
            return self.resolve(owner, self.consts[owner][name])
        raise ValueError(f"can't resolve {expr!r} in {cls}")

    def table(self, cls: str, name: str) -> list[str]:
        text = self.files[cls]
        m = re.search(rf"ReadOnlySpan<char> {name} =>\s*\[(.*?)\];", text, re.S)
        if not m:
            raise ValueError(f"{cls}.{name} not found")
        body = "\n".join(line.split("//")[0] for line in m.group(1).splitlines())
        tokens = re.findall(r"'(?:\\u[0-9A-Fa-f]{4}|\\.|[^'\\])'|[A-Za-z_][\w.]*", body)
        return [self.resolve(cls, t) for t in tokens]


def byte_table(chars: list[str], gen12: bool) -> dict[int, str]:
    out = {}
    for code, ch in enumerate(chars):
        if ch in TERMINATORS or (gen12 and ch in GEN12_DROP):
            continue
        out[code] = GEN12_DISPLAY.get(ch, ch) if gen12 else ch
    return out


def main() -> int:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src_root = Path(sys.argv[1])
    strings_dir = src_root / "PKHeX.Core" / "PKM" / "Strings"
    try:
        sha = subprocess.run(["git", "-C", str(src_root), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
    except OSError:
        sha = "unknown"

    src = Source(strings_dir)
    gen1 = byte_table(src.table("StringConverter1", "TableEN"), gen12=True)
    gen2 = byte_table(src.table("StringConverter2", "TableEN"), gen12=True)
    g3 = src.table("StringConverter3", "G3_EN")
    hgm, hgf = src.resolve("StringConverter3", "HGM"), src.resolve("StringConverter3", "HGF")
    g3 = [{hgm: "♂", hgf: "♀"}.get(c, c) for c in g3[:256]]
    gen3 = byte_table(g3, gen12=False)
    g3jp = [{hgm: "♂", hgf: "♀"}.get(c, c) for c in src.table("StringConverter3", "G3_JP")[:256]]
    gen3_jp = byte_table(g3jp, gen12=False)  # Pokémon whose language byte is Japanese

    core = savegen.load_pkhex()
    g4_hgm, g4_hgf = str(core.StringConverter4Util.HGM), str(core.StringConverter4Util.HGF)  # .NET char -> str
    gen4 = {}
    for code in range(0xFFFF):
        ch = chr(int(core.StringConverter4Util.ConvertValue2CharG4(code)))
        if ch in TERMINATORS:
            continue
        gen4[code] = {g4_hgm: "♂", g4_hgf: "♀"}.get(ch, ch)

    gen5_remap = {ord(g4_hgm): "♂", ord(g4_hgf): "♀"}  # StringConverter5 -> StringConverter4Util
    gen6_remap = {
        ord(str(core.StringConverter.HGM)): "♂",
        ord(str(core.StringConverter.HGF)): "♀",
    }

    def render(name: str, table: dict[int, str], width: int) -> list[str]:
        lines = [f"{name}: dict[int, str] = {{"]
        items = sorted(table.items())
        for i in range(0, len(items), width):
            lines.append("    " + " ".join(f"0x{k:04X}: {v!r}," for k, v in items[i : i + width]))
        lines.append("}")
        return lines

    lines = [
        '"""Character tables for nicknames and trainer names (Gens 1-6).',
        "",
        f"GENERATED by scripts/gen_text_tables.py from PKHeX.Core {PKHEX_VERSION}",
        f"(DLL) and PKHeX source {sha}. Do not edit by hand; re-run the script.",
        "",
        "GEN1/GEN2/GEN3 map a byte to text, GEN4 a 16-bit code. Gen 5/6 text is",
        "UTF-16; GEN5_REMAP/GEN6_REMAP fix the codes the games use for the",
        "gender symbols. Codes missing from a table aren't valid characters.",
        '"""',
        "",
        "# Gen 1/2 glyph placeholders PKHeX uses internally -> displayed text.",
        f"GEN12_DISPLAY: dict[str, str] = {GEN12_DISPLAY!r}",
        "",
        *render("GEN1_INTL", gen1, 8), "",
        *render("GEN2_EN", gen2, 8), "",
        *render("GEN3_INTL", gen3, 8), "",
        *render("GEN3_JP", gen3_jp, 8), "",
        *render("GEN4", gen4, 8), "",
        f"GEN5_REMAP: dict[int, str] = {gen5_remap!r}",
        f"GEN6_REMAP: dict[int, str] = {gen6_remap!r}",
        "",
    ]
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"Gen 1 {len(gen1)}, Gen 2 {len(gen2)}, Gen 3 {len(gen3)} (+{len(gen3_jp)} JP), Gen 4 {len(gen4)} codes -> {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
