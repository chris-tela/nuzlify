"""Screen a pull request's diff for changes that could leak the private data.

The maintainer can run a pull request's tests against the full private data
(see docs/maintainers/full-data-pr-checks.md). Code that runs there could read
the data and send it somewhere, so before that happens this script reads the
diff and lists anything that looks like network access, reading private paths
or secrets, running other programs, obfuscated code, or changes to CI, build,
dependency and test-harness files.

It is a deterministic list of patterns, not a security review: it can miss
things and it flags plenty of harmless code. The maintainer still reads the
diff before approving a full-data run.

The script only reads text. It never imports, runs or checks out the code in
the diff: it asks git for the diff (``git diff BASE...HEAD``) and matches
regular expressions against the added lines. It uses only the standard library
so it can run as ``python -I`` from a trusted checkout.

    python -I scripts/screen_pr.py --base <sha> --head <sha> \\
        [--json result.json] [--markdown comment.md]
    python -I scripts/screen_pr.py --diff-file pr.diff --markdown -
"""
from __future__ import annotations

import argparse
import fnmatch
import json
import re
import subprocess
import sys
from dataclasses import asdict, dataclass, field
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "private-data.txt"

COMMENT_MARKER = "<!-- nuzlify-pr-screen -->"
HIGH, MEDIUM, LOW = "high", "medium", "low"
SEVERITY_ORDER = {HIGH: 0, MEDIUM: 1, LOW: 2}

# Lines longer than this in code files are flagged: long single lines are a
# common way to hide a payload past a reviewer's screen.
LONG_LINE = 300
VERY_LONG_LINE = 2000
# The comment lists this many high/medium findings (and as many low ones), so
# it stays readable and well under GitHub's 65,536-character comment limit.
MAX_TABLE_ROWS = 50
MAX_SNIPPET = 100
MAX_WHERE = 160


# ---------------------------------------------------------------- diff parsing


@dataclass
class FileChange:
    """One file in a unified diff, with the lines it adds."""

    path: str
    old_path: str | None = None
    status: str = "modified"  # added, modified, deleted, renamed
    old_mode: str | None = None
    new_mode: str | None = None
    binary: bool = False
    added: list[tuple[int, str]] = field(default_factory=list)


_HUNK = re.compile(r"^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@")
_ESCAPES = {"n": "\n", "t": "\t", '"': '"', "\\": "\\", "a": "\a", "b": "\b", "f": "\f", "r": "\r", "v": "\v"}


def _unquote(path: str) -> str:
    """Undo git's C-style quoting of unusual file names ("a/x\\ty")."""
    if not (len(path) >= 2 and path[0] == '"' and path[-1] == '"'):
        return path
    body, out, i = path[1:-1], bytearray(), 0
    while i < len(body):
        ch = body[i]
        if ch == "\\" and i + 1 < len(body):
            nxt = body[i + 1]
            if nxt in "01234567" and re.match(r"[0-7]{3}", body[i + 1 : i + 4]):
                out.append(int(body[i + 1 : i + 4], 8))
                i += 4
                continue
            out.extend(_ESCAPES.get(nxt, nxt).encode())
            i += 2
            continue
        out.extend(ch.encode())
        i += 1
    return out.decode("utf-8", "replace")


def _strip_prefix(path: str) -> str:
    path = _unquote(path.strip())
    if path.startswith(("a/", "b/")):
        return path[2:]
    return path


def parse_diff(text: str) -> list[FileChange]:
    """Split a ``git diff`` into files and collect each file's added lines."""
    files: list[FileChange] = []
    cur: FileChange | None = None
    in_hunk = False
    new_line = 0
    for raw in text.splitlines():
        if raw.startswith("diff --git "):
            in_hunk = False
            m = re.match(r'^diff --git ("(?:[^"\\]|\\.)*"|\S+) ("(?:[^"\\]|\\.)*"|\S+)$', raw)
            if m:
                old, new = _strip_prefix(m.group(1)), _strip_prefix(m.group(2))
            else:  # unquoted names with spaces: split on " b/"
                rest = raw[len("diff --git ") :]
                idx = rest.find(" b/")
                old, new = _strip_prefix(rest[:idx]), _strip_prefix(rest[idx + 1 :])
            cur = FileChange(path=new, old_path=old if old != new else None)
            files.append(cur)
            continue
        if cur is None:
            continue
        if in_hunk:
            if raw.startswith("+"):
                cur.added.append((new_line, raw[1:]))
                new_line += 1
            elif raw.startswith(" "):
                new_line += 1
            elif raw.startswith(("-", "\\")):
                pass
            else:
                m = _HUNK.match(raw)
                if m:
                    new_line = int(m.group(1))
            continue
        # Extended header lines, before the first hunk.
        m = _HUNK.match(raw)
        if m:
            in_hunk = True
            new_line = int(m.group(1))
        elif raw.startswith("new file mode "):
            cur.status, cur.new_mode = "added", raw.split()[-1]
        elif raw.startswith("deleted file mode "):
            cur.status, cur.old_mode = "deleted", raw.split()[-1]
        elif raw.startswith("old mode "):
            cur.old_mode = raw.split()[-1]
        elif raw.startswith("new mode "):
            cur.new_mode = raw.split()[-1]
        elif raw.startswith("rename from "):
            cur.status, cur.old_path = "renamed", _unquote(raw[len("rename from ") :])
        elif raw.startswith("rename to "):
            cur.path = _unquote(raw[len("rename to ") :])
        elif raw.startswith("copy from "):
            cur.old_path = _unquote(raw[len("copy from ") :])
        elif raw.startswith("Binary files ") or raw == "GIT binary patch":
            cur.binary = True
        elif raw.startswith("--- ") and cur.status == "deleted":
            pass
        elif raw.startswith("+++ ") and raw[4:].strip() != "/dev/null":
            cur.path = _strip_prefix(raw[4:])
    return files


# --------------------------------------------------------------------- rules


@dataclass
class Finding:
    path: str
    line: int  # 0 for findings about the whole file
    rule: str
    severity: str
    message: str
    snippet: str = ""


@dataclass(frozen=True)
class LineRule:
    rule: str
    severity: str
    message: str
    pattern: re.Pattern[str]
    only: tuple[str, ...] = ()  # fnmatch globs on the file name; empty = any scanned file


def _r(pattern: str, flags: int = 0) -> re.Pattern[str]:
    return re.compile(pattern, flags)


LINE_RULES: list[LineRule] = [
    # Network access and DNS.
    LineRule("network", HIGH, "Network library import",
             _r(r"^\s*(?:import|from)\s+(?:requests|urllib3?|httpx|aiohttp|socket|http\.client|http\.server|"
                r"ftplib|smtplib|telnetlib|poplib|imaplib|xmlrpc|websockets?|paramiko|pycurl|asyncssh|dns|"
                r"ssl|webbrowser|grpc)\b")),
    LineRule("network", HIGH, "Network call",
             _r(r"\b(?:urlopen|urlretrieve|create_connection|getaddrinfo|gethostbyname\w*|"
                r"requests\.(?:get|post|put|patch|delete|head|request|Session)|"
                r"httpx\.(?:get|post|put|patch|delete|request|Client|AsyncClient)|socket\.socket)\s*\(")),
    LineRule("network", HIGH, "Node network module",
             _r(r"""(?:require\(\s*|from\s+|import\s*\(\s*)['"](?:node:)?(?:http|https|http2|net|tls|dgram|dns|"""
                r"""undici|axios|node-fetch|got|ws)['"]""")),
    LineRule("network", MEDIUM, "Browser network API (fetch, XHR, WebSocket, beacon)",
             _r(r"\bfetch\s*\(|XMLHttpRequest|new\s+WebSocket\b|sendBeacon|new\s+EventSource\b|\baxios\.")),
    LineRule("network", HIGH, "Network command (curl, wget, nc, ssh, DNS lookup)",
             _r(r"(?:^|[\s;|&(`$])(?:curl|wget|nc|ncat|netcat|socat|telnet|ssh|scp|sftp|rsync|ftp|nslookup|dig|"
                r"Invoke-WebRequest|Invoke-RestMethod|iwr|irm)(?=\s)")),
    LineRule("network", HIGH, "Raw socket device", _r(r"/dev/(?:tcp|udp)/")),
    LineRule("url", LOW, "External URL", _r(r"\b(?:https?|ftp|wss?)://(?!(?:localhost|127\.0\.0\.1|0\.0\.0\.0)\b)")),
    # Secrets, tokens and the environment.
    LineRule("env", HIGH, "Reads the whole environment",
             _r(r"\bos\.environ\b(?!\s*(?:\.get\b|\[|\.setdefault\b|\.pop\b))|\bos\.getenvb?\s*\(\s*\)|"
                r"\bprocess\.env\b(?!\s*(?:\.\w|\[))|\bDeno\.env\.toObject")),
    LineRule("env", HIGH, "Dumps the environment",
             _r(r"(?:^|[\s;|&(`$])(?:printenv|env|export\s+-p|declare\s+-x|set)(?:\s*[|>]|\s*$)")),
    LineRule("env", HIGH, "Process memory or environment under /proc",
             _r(r"/proc/(?:self|\d+|\$\$|\$\{?\w+\}?)/(?:environ|mem|maps|cmdline|fd)")),
    LineRule("secret", HIGH, "Refers to a token, the data location or the runner's files",
             _r(r"\b(?:NUZLIFY_(?:DATA_\w+|PROD_ENV|REQUIRE_FULL_DATA)|GITHUB_TOKEN|GH_TOKEN|ACTIONS_\w+|"
                r"GITHUB_(?:ENV|OUTPUT|PATH|STEP_SUMMARY|STATE|WORKSPACE|EVENT_PATH)|RUNNER_(?:TEMP|TOOL_CACHE)|"
                r"secrets\.\w+)\b")),
    LineRule("secret", HIGH, "Runner workflow command that changes later steps",
             _r(r"::(?:set-env|add-path|stop-commands|set-output|save-state)\b")),
    # Private data and files outside the repository.
    LineRule("fs", MEDIUM, "Absolute path outside the repository",
             _r(r"""["'`](?:/(?:home|root|tmp|etc|opt|usr|var|proc|sys|dev|mnt|run|github|__w|Users)\b|[A-Za-z]:[\\/])""")),
    LineRule("fs", MEDIUM, "Home or temp directory",
             _r(r"\bexpanduser\b|\bPath\.home\s*\(|os\.homedir\s*\(|\btempfile\.|\bmkdtemp\b|\bgettempdir\b|"
                r"""(?:^|["'\s=])~/|\$HOME\b|\$\{HOME\}|%USERPROFILE%|%TEMP%""")),
    LineRule("fs", MEDIUM, "Leaves the repository (../..) or changes directory",
             _r(r"\.\./\.\./|\.\.\\\.\.\\|\bos\.chdir\s*\(|\bprocess\.chdir\s*\(")),
    LineRule("fs", MEDIUM, "Links, permissions or bulk file moves",
             _r(r"\bos\.(?:symlink|link|chmod|chown)\s*\(|\bshutil\.(?:rmtree|move|copytree|chown)\s*\(|"
                r"\bfs\.(?:symlink|chmod)\w*\s*\(|\bln\s+-s\b|\bchmod\s+[+0-7]")),
    # Running other code.
    LineRule("exec", HIGH, "Runs a program (subprocess, os.system, exec)",
             _r(r"\bsubprocess\b|\bos\.(?:system|popen|exec\w*|spawn\w*|fork|forkpty|posix_spawn\w*)\s*\(|"
                r"\bpty\.spawn|\bcommands\.getoutput|\basyncio\.create_subprocess_\w+")),
    LineRule("exec", HIGH, "eval / exec / compile",
             _r(r"(?<![\w.$])(?:eval|exec|compile|execfile)\s*\(")),
    LineRule("exec", HIGH, "Loads native code or unpickles data",
             _r(r"\bctypes\b|\bcffi\b|\bpickle\.loads?\b|\bmarshal\.loads?\b|\bshelve\.open\b|\bdill\.|\bjoblib\.load\b")),
    LineRule("exec", HIGH, "Reaches into builtins or interpreter internals",
             _r(r"\bgetattr\s*\(\s*(?:__builtins__|builtins|os|sys|subprocess|importlib)\b|\bglobals\s*\(\s*\)\s*\[|"
                r"__builtins__|__globals__|__subclasses__|__code__|\bbuiltins\.\w+\s*=")),
    LineRule("exec", MEDIUM, "Dynamic import",
             _r(r"__import__\s*\(|\bimportlib\.(?:import_module|util\.spec_from_file_location|util\.module_from_spec|"
                r"machinery|reload)\b|\brunpy\b|\bimp\.load_\w+|\bzipimport\b|"
                r"""(?<![\w.])import\s*\(\s*(?!['"])|\brequire\s*\(\s*(?!['"])""")),
    LineRule("exec", HIGH, "Node child process or code generation",
             _r(r"\bchild_process\b|\bexecSync\b|\bexecFile(?:Sync)?\b|\bspawnSync\b|\bnew\s+Function\s*\(|"
                r"\bvm\.(?:run\w*|Script|compileFunction)\b|\bworker_threads\b")),
    LineRule("exec", HIGH, "Shell runs a string or a download",
             _r(r"(?:^|[\s;|&(`])(?:bash|sh|zsh|dash|python3?|node|perl|ruby|pwsh|powershell)\s+-(?:c|e|Command)\b|"
                r"\|\s*(?:ba|z|da)?sh\b|\bsource\s+<\(|\beval\s+[\"'$`]")),
    # Obfuscation.
    LineRule("obfuscation", HIGH, "Decodes base64, hex, rot13 or compressed data",
             _r(r"\b(?:b64decode|b32decode|b16decode|b85decode|a85decode|urlsafe_b64decode|decodebytes|"
                r"zlib\.decompress|gzip\.decompress|lzma\.decompress|bz2\.decompress|bytes\.fromhex|"
                r"binascii\.(?:unhexlify|a2b_\w+)|codecs\.decode|fromCharCode)\b|\batob\s*\(|rot_?13|"
                r"""Buffer\.from\([^)]*['"](?:base64|hex|base64url)['"]|\bbase64\s+(?:-d|--decode)\b""")),
    LineRule("obfuscation", HIGH, "Long escaped byte string",
             _r(r"(?:\\x[0-9a-fA-F]{2}){8,}|(?:\\u[0-9a-fA-F]{4}){8,}|(?:\\[0-7]{3}){8,}")),
    LineRule("obfuscation", HIGH, "Characters assembled with chr()",
             _r(r"(?:chr\s*\(\s*\d+\s*\)\s*\+\s*){3,}")),
    LineRule("obfuscation", HIGH, "Long base64-looking blob",
             _r(r"[A-Za-z0-9+/]{100,}={0,2}|[A-Za-z0-9_-]{160,}")),
    LineRule("obfuscation", MEDIUM, "Long hex blob", _r(r"\b[0-9a-fA-F]{80,}\b")),
    # Hooks that run code around every test or at exit.
    LineRule("hook", MEDIUM, "pytest hook or autouse fixture (runs around every test)",
             _r(r"\bdef\s+pytest_\w+\s*\(|autouse\s*=\s*True")),
    LineRule("hook", HIGH, "Interpreter hook (atexit, trace, audit, import hooks)",
             _r(r"\batexit\.register\b|\bsys\.(?:settrace|setprofile|addaudithook|excepthook|meta_path|path_hooks)\b|"
                r"\bsite\.addsitedir\b|\bsys\.modules\s*\[[^\]]+\]\s*=|\bprocess\.on\s*\(\s*['\"](?:exit|beforeExit)")),
    # SQL is data, but scripts/dev_seed.py executes sample-data/db/sample.sql.
    LineRule("sql", HIGH, "SQL that runs programs, touches server files, defines code or changes settings",
             _r(r"\b(?:FROM|TO)\s+PROGRAM\b|\bCOPY\s+[\w.\"]+(?:\s*\([^)]*\))?\s+(?:TO|FROM)\s+'|"
                r"\blo_(?:import|export)\b|\bpg_(?:read_(?:binary_)?file|ls_dir|stat_file)\b|\bdblink\w*\s*\(|"
                r"\bCREATE\s+(?:OR\s+REPLACE\s+)?(?:FUNCTION|PROCEDURE|TRIGGER|EVENT\s+TRIGGER|EXTENSION|RULE|"
                r"LANGUAGE)\b|\bALTER\s+SYSTEM\b|\bDO\s+(?:LANGUAGE\s+\w+\s+)?\$|"
                r"^\s*\\(?:!|(?:copy|o|out|g|gx|gexec|i|ir|include(?:_relative)?|setenv|w|write|lo_\w+)\b)",
                re.IGNORECASE),
             only=("*.sql",)),
    # Dependency files: hooks, sources and new packages.
    LineRule("dependency", HIGH, "npm lifecycle script (runs on npm ci / npm install)",
             _r(r'"(?:pre|post)?install"\s*:|"(?:pre|post)?prepare"\s*:|"prepack"\s*:|"postpack"\s*:|'
                r'"prepublish(?:Only)?"\s*:|"(?:pre|post)?uninstall"\s*:'),
             only=("package.json",)),
    LineRule("dependency", HIGH, "Dependency from a URL, git or a local path",
             _r(r'"\s*:\s*"(?:git\+|git:|https?:|file:|link:|github:|gitlab:|bitbucket:)|'
                r'"resolved"\s*:\s*"(?!https://registry\.npmjs\.org/)'),
             only=("package.json", "package-lock.json", "npm-shrinkwrap.json")),
    LineRule("dependency", HIGH, "pip option or package from a URL, git or a local path",
             _r(r"^\s*(?:--?(?:i|index-url|extra-index-url|f|find-links|trusted-host|e|editable|r|c|"
                r"requirement|constraint|pre)\b(?![\w-])|\S*(?:git\+|https?://|file:))|@\s*(?:https?|file|git\+)"),
             only=("requirements*.txt", "*requirements*.txt", "*.in", "constraints*.txt")),
    LineRule("dependency", MEDIUM, "New or changed Python dependency",
             _r(r"^\s*[A-Za-z0-9][A-Za-z0-9._-]*\s*(?:\[[^\]]*\])?\s*(?:[<>=!~;@]|$)"),
             only=("requirements*.txt", "*requirements*.txt", "*.in", "constraints*.txt")),
    LineRule("dependency", MEDIUM, "New or changed npm dependency",
             _r(r'^\s*"(?:@[\w.-]+/)?[\w.-]+"\s*:\s*"(?:[~^<>=*]|\d|latest|next|npm:|workspace:)'),
             only=("package.json",)),
    LineRule("dependency", HIGH, "Install from a script or a URL",
             _r(r"\b(?:pip3?|python3?\s+-m\s+pip|npm|npx|yarn|pnpm|bun|apt(?:-get)?|apk)\s+(?:install|add|i|exec|dlx|x)\b|"
                r"\bnpx\s+(?!vitest\b|tsc\b|eslint\b|prettier\b)[\w@]")),
]

# Unicode that can make code read differently than it runs ("Trojan Source").
INVISIBLE = re.compile("[\u202a-\u202e\u2066-\u2069\u200b-\u200f\u2028\u2029\u2060-\u2064\ufeff\u00ad]")


@dataclass(frozen=True)
class PathRule:
    rule: str
    severity: str
    message: str
    globs: tuple[str, ...]


# Files whose mere change deserves a look. Globs match the whole path or its
# file name (fnmatch: "*" crosses "/").
PATH_RULES: list[PathRule] = [
    PathRule("ci", HIGH, "CI workflows or repository automation", (".github/*",)),
    PathRule("build", HIGH, "Container build (the full-data image job builds it with a data token)",
             ("Dockerfile", "Dockerfile.*", "*.dockerfile", ".dockerignore", "docker-compose*.yml",
              "docker-compose*.yaml", "compose*.yml", "compose*.yaml")),
    PathRule("build", MEDIUM, "Makefile", ("Makefile", "*.mk", "GNUmakefile")),
    PathRule("data-tooling", HIGH, "Runs with the private data in the full-data job, or decides what is private",
             ("scripts/sync_data.py", "scripts/private_paths.py", "scripts/dev_seed.py", "scripts/validate_romhack.py",
              "scripts/fetch_data.py", "scripts/check_no_private_data.py", "private-data.txt", ".gitignore",
              "src/backend/tests/private_data.py")),
    PathRule("screening", HIGH, "Changes the PR screen or the /full-data command itself",
             ("scripts/screen_pr.py", "scripts/full_data_command.py", "src/backend/tests/test_screen_pr.py",
              "src/backend/tests/test_full_data_command.py", "docs/maintainers/*")),
    PathRule("git-config", MEDIUM, "git attributes or submodules", (".gitattributes", ".gitmodules", "*/.gitattributes")),
    PathRule("dependency", MEDIUM, "Python dependencies or packaging",
             ("requirements*.txt", "*/requirements*.txt", "pyproject.toml", "setup.py", "setup.cfg", "Pipfile",
              "Pipfile.lock", "poetry.lock", "uv.lock", "constraints*.txt")),
    PathRule("dependency", MEDIUM, "npm dependencies or scripts (npm ci runs in the full-data job)",
             ("package.json", "package-lock.json", "npm-shrinkwrap.json", "yarn.lock", "pnpm-lock.yaml",
              "pnpm-workspace.yaml")),
    PathRule("dependency", HIGH, "Package manager configuration (registries, install hooks)",
             (".npmrc", ".yarnrc", ".yarnrc.yml", "pip.conf", "pip.ini", ".pypirc", ".pip/*", "bunfig.toml")),
    PathRule("test-harness", HIGH, "Runs before any test or at interpreter start",
             ("conftest.py", "sitecustomize.py", "usercustomize.py", "*.pth", "pytest.ini", "tox.ini", ".pytest.ini")),
    PathRule("test-harness", MEDIUM, "Test runner or bundler configuration (runs before tests)",
             ("vitest.config.*", "vite.config.*", "vitest.workspace.*", "vitest.setup.*", "setupTests.*",
              "*/test/setup*", "*/tests/setup*", "jest.config.*", "babel.config.*", ".babelrc*", "tsconfig*.json",
              "eslint.config.*", "postcss.config.*", "tailwind.config.*")),
]

# Test helper modules: imported by test files, so their top level runs at import.
TEST_DIR_HELPER = re.compile(r"(?:^|/)tests?/(?:.*/)?(?!test_)[^/]+\.py$")

# Content of these is not scanned line by line (prose and data). Path rules still apply.
NO_CONTENT_SCAN = ("*.md", "*.rst", "LICENSE", "NOTICE*", "*.png", "*.jpg", "*.jpeg", "*.gif", "*.webp", "*.ico")
# Long lines are normal in these.
LONG_LINES_OK = ("*.json", "*.csv", "*.tsv", "*.svg", "*.lock", "*.geojson", "*.txt", "*.md", "*.snap", "*.html")


SAMPLE_DATA = ("sample-data/*",)
# Data formats that get one summary finding per file instead of a line-by-line
# scan when they sit under sample-data/ or a private path. Anything else there
# (code, test harness files, links) is screened in full like any other file.
DATA_FORMATS = ("*.json", "*.geojson", "*.sql", "*.csv", "*.tsv")
# In such data files only these rules are looked for, and matches are named in
# the summary finding. Long lines, blobs, URLs and private path names are what
# generated data is made of.
DATA_FILE_RULES = ("network", "env", "secret", "exec", "hook", "sql")


def _matches(path: str, globs: tuple[str, ...]) -> bool:
    name = PurePosixPath(path).name
    return any(fnmatch.fnmatchcase(path, g) or fnmatch.fnmatchcase(name, g) for g in globs)


def _manifest_globs(manifest: Path = MANIFEST) -> list[str]:
    try:
        lines = manifest.read_text(encoding="utf-8").splitlines()
    except OSError:
        return []
    return [s for s in (line.strip() for line in lines) if s and not s.startswith("#")]


def private_data_globs(manifest: Path = MANIFEST) -> tuple[str, ...]:
    """private-data.txt as fnmatch globs on the whole path ("*" crosses "/", so "**" is "*")."""
    return tuple(g.replace("**", "*") for g in _manifest_globs(manifest))


def _is_whole_path(path: str, globs: tuple[str, ...]) -> bool:
    return any(fnmatch.fnmatchcase(path, g) for g in globs)


def private_path_needles(manifest: Path = MANIFEST) -> list[str]:
    """Literal path fragments from private-data.txt that code might use to read private files."""
    needles: set[str] = {"nuzlify-data", "db-export"}
    for glob in _manifest_globs(manifest):
        literal = re.split(r"[*?\[]", glob, maxsplit=1)[0].rstrip("/")
        if literal.count("/") >= 2 and len(literal) >= 10:
            needles.add(literal)
        # The most specific folder name also catches Path(...) / "trainer_routes".
        for part in literal.split("/"):
            if len(part) >= 8 and part not in {"frontend", "backend", "rom_hacks", "public", "scripts"}:
                needles.add(part)
    return sorted(needles, key=len, reverse=True)


def _snippet(text: str) -> str:
    text = text.strip()
    if len(text) > MAX_SNIPPET:
        text = text[: MAX_SNIPPET - 3] + "..."
    return text


def _is_data_file(f: FileChange, private_globs: tuple[str, ...]) -> bool:
    """Generated or private data that contributors don't normally touch (see DATA_FORMATS)."""
    return (
        (_is_whole_path(f.path, SAMPLE_DATA) or _is_whole_path(f.path, private_globs))
        and _matches(f.path, DATA_FORMATS)
        and not f.binary
        and f.new_mode != "120000"
        and not any(_matches(f.path, rule.globs) for rule in PATH_RULES)
    )


def _data_summary(f: FileChange, private_globs: tuple[str, ...]) -> str:
    verb = "Adds" if f.status == "added" else "Changes"
    lines = f"{len(f.added)} added line{'' if len(f.added) == 1 else 's'}"
    if _is_whole_path(f.path, SAMPLE_DATA):
        msg = (f"{verb} maintainer-generated sample data ({lines}). Contributors normally never edit "
               "sample-data/; check why.")
    else:
        msg = (f"{verb} a file under a private data path from private-data.txt ({lines}). It belongs in "
               "nuzlify-data, not here; check why.")
    hits: list[str] = []
    for lineno, text in f.added:
        if INVISIBLE.search(text):
            hits.append(f"invisible or bidirectional Unicode (line {lineno})")
        for rule in LINE_RULES:
            if rule.rule in DATA_FILE_RULES and (not rule.only or _matches(f.path, rule.only)) \
                    and rule.pattern.search(text):
                hits.append(f"{rule.message} (line {lineno})")
    if hits:
        more = f"; and {len(hits) - 3} more" if len(hits) > 3 else ""
        msg += " Also matched: " + "; ".join(hits[:3]) + more + "."
    return msg


def screen(files: list[FileChange], manifest: Path = MANIFEST) -> list[Finding]:
    """Apply every rule to a parsed diff. Pure: reads nothing but the manifest."""
    findings: list[Finding] = []
    needles = private_path_needles(manifest)
    private_rx = re.compile("|".join(re.escape(n) for n in needles)) if needles else None
    private_globs = private_data_globs(manifest)

    def add(f: FileChange, line: int, rule: str, sev: str, msg: str, snippet: str = "") -> None:
        findings.append(Finding(f.path, line, rule, sev, msg, _snippet(snippet)))

    for f in files:
        paths = {f.path} | ({f.old_path} if f.old_path else set())
        for rule in PATH_RULES:
            if any(_matches(p, rule.globs) for p in paths):
                verb = {"added": "Adds", "deleted": "Deletes", "renamed": "Renames"}.get(f.status, "Changes")
                add(f, 0, rule.rule, rule.severity, f"{verb} a file: {rule.message}")
                break
        if TEST_DIR_HELPER.search(f.path) and f.status != "deleted" and not _matches(f.path, ("conftest.py",)):
            add(f, 0, "test-harness", MEDIUM, "Test helper module (its top level runs when tests import it)")
        if f.new_mode == "120000":
            add(f, 0, "symlink", HIGH, "Adds a symbolic link (can point at private data or outside the repo)")
        elif f.new_mode and f.new_mode.endswith("755"):
            add(f, 0, "executable", LOW, "Makes the file executable")
        if f.binary and f.status != "deleted":
            add(f, 0, "binary", MEDIUM, "Binary file: its content can't be screened or reviewed as text")
        if f.status == "deleted":
            continue

        if _is_data_file(f, private_globs):
            add(f, 0, "data", HIGH, _data_summary(f, private_globs))
            continue

        scan = not _matches(f.path, NO_CONTENT_SCAN)
        long_ok = _matches(f.path, LONG_LINES_OK) and not _matches(f.path, ("*requirements*.txt",))
        for lineno, text in f.added:
            if INVISIBLE.search(text):
                add(f, lineno, "unicode", HIGH, "Invisible or bidirectional Unicode (code may not read as it runs)",
                    INVISIBLE.sub("?", text))
            if not scan:
                continue
            if not long_ok and len(text) > LONG_LINE:
                sev = HIGH if len(text) > VERY_LONG_LINE else MEDIUM
                add(f, lineno, "long-line", sev, f"Very long line ({len(text)} characters)", text)
            seen: set[str] = set()
            for rule in LINE_RULES:
                if rule.only and not _matches(f.path, rule.only):
                    continue
                key = rule.message
                if key in seen:
                    continue
                if rule.pattern.search(text):
                    seen.add(key)
                    add(f, lineno, rule.rule, rule.severity, rule.message, text)
            if private_rx is not None and private_rx.search(text):
                add(f, lineno, "private-path", MEDIUM, "Refers to a private data path", text)
    findings.sort(key=lambda x: (SEVERITY_ORDER[x.severity], x.path, x.line, x.rule))
    return findings


# ------------------------------------------------------------------- results


def verdict(findings: list[Finding]) -> str:
    if any(f.severity == HIGH for f in findings):
        return "high"
    if any(f.severity == MEDIUM for f in findings):
        return "medium"
    return "clear"


VERDICT_TEXT = {
    "high": "high-risk patterns found: read these lines closely before approving",
    "medium": "some patterns worth a look",
    "clear": "no risky patterns found",
}


def _code(text: str) -> str:
    """Render untrusted text as an inert inline code span inside a table cell."""
    text = INVISIBLE.sub("?", text)
    text = "".join(ch if ch.isprintable() else "?" for ch in text)
    text = text.replace("`", "'").replace("|", "\\|")
    return f"`{text}`" if text.strip() else ""


def _where(f: Finding) -> str:
    where = f"{f.path}:{f.line}" if f.line else f.path
    if len(where) > MAX_WHERE:
        where = "..." + where[-(MAX_WHERE - 3):]
    return _code(where)


def to_markdown(findings: list[Finding], head_sha: str = "", base_ref: str = "", source: str = "") -> str:
    v = verdict(findings)
    counts = {s: sum(1 for f in findings if f.severity == s) for s in (HIGH, MEDIUM, LOW)}
    out = [COMMENT_MARKER, f"### Data-safety screen: {VERDICT_TEXT[v]}", ""]
    what = f"commit `{head_sha[:12]}`" if head_sha else "this diff"
    against = f" against `{base_ref}`" if base_ref else ""
    out.append(
        f"Screened {what}{against}: {counts[HIGH]} high, {counts[MEDIUM]} medium, {counts[LOW]} low "
        "(low findings are listed but don't affect the verdict)."
    )
    out.append("")
    full_list = ("for the full list, run `python -I scripts/screen_pr.py --base <base sha> --head <head sha>` "
                 "on a checkout of main, or see `findings.json` in the PR screen run's `pr-screen` artifact")
    serious = [f for f in findings if f.severity != LOW]
    if serious:
        out += ["| Severity | Where | What | Line |", "|---|---|---|---|"]
        for f in serious[:MAX_TABLE_ROWS]:
            out.append(f"| {f.severity} | {_where(f)} | {f.message} | {_code(f.snippet)} |")
        if len(serious) > MAX_TABLE_ROWS:
            out.append(f"\n...and {len(serious) - MAX_TABLE_ROWS} more high or medium findings: {full_list}.")
        out.append("")
    lows = [f for f in findings if f.severity == LOW]
    if lows:
        out += ["<details><summary>Low findings</summary>", "", "| Where | What |", "|---|---|"]
        for f in lows[:MAX_TABLE_ROWS]:
            out.append(f"| {_where(f)} | {f.message} |")
        if len(lows) > MAX_TABLE_ROWS:
            out.append(f"\n...and {len(lows) - MAX_TABLE_ROWS} more low findings.")
        out += ["", "</details>", ""]
    out.append(
        "**This screen is an automated aid, not a security review.** It matches known patterns in the diff, "
        "so it can miss things and it flags plenty of harmless code. The maintainer still reads the whole diff "
        "before running this pull request's tests against the private data. Findings are not a judgement of "
        "the contribution."
    )
    if source:
        out += ["", source]
    if head_sha:
        out += ["", f"Maintainer: after reviewing, comment `/full-data {head_sha}` to run the full-data tests on "
                    "exactly this commit."]
    return "\n".join(out) + "\n"


def git_diff(base: str, head: str, repo: Path = ROOT) -> str:
    """The pull request's changes since it branched off: ``git diff BASE...HEAD``.

    Only git reads the objects; nothing from the diff is checked out or run.
    External diff drivers and textconv filters are switched off.
    """
    for sha in (base, head):
        if not re.fullmatch(r"[0-9a-fA-F]{7,40}", sha):
            raise ValueError(f"not a commit SHA: {sha!r}")
    cmd = ["git", "-c", "core.quotePath=false", "-c", "diff.noprefix=false", "-c", "diff.mnemonicPrefix=false",
           "diff", "--no-color", "--no-ext-diff", "--no-textconv", "--unified=0", "--find-renames",
           "--src-prefix=a/", "--dst-prefix=b/", f"{base}...{head}"]
    return subprocess.run(cmd, cwd=repo, check=True, capture_output=True).stdout.decode("utf-8", "replace")


def _write(dest: str, text: str) -> None:
    if dest == "-":
        sys.stdout.write(text)
    else:
        Path(dest).write_text(text, encoding="utf-8")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    src = parser.add_mutually_exclusive_group(required=True)
    src.add_argument("--diff-file", help="read a unified diff from this file ('-' for stdin)")
    src.add_argument("--head", help="pull request head commit (with --base)")
    parser.add_argument("--base", help="base commit; the diff is base...head")
    parser.add_argument("--base-label", default="", help="name of the base branch, for the comment")
    parser.add_argument("--source", default="", help="extra line for the comment (where it was computed)")
    parser.add_argument("--json", help="write findings as JSON here ('-' for stdout)")
    parser.add_argument("--markdown", help="write the PR comment here ('-' for stdout)")
    args = parser.parse_args(argv)

    if args.head:
        if not args.base:
            parser.error("--head needs --base")
        text = git_diff(args.base, args.head)
    elif args.diff_file == "-":
        text = sys.stdin.read()
    else:
        text = Path(args.diff_file).read_text(encoding="utf-8", errors="replace")

    findings = screen(parse_diff(text))
    head = args.head or ""
    if args.json:
        payload = {
            "head_sha": head,
            "base_sha": args.base or "",
            "verdict": verdict(findings),
            "counts": {s: sum(1 for f in findings if f.severity == s) for s in (HIGH, MEDIUM, LOW)},
            "findings": [asdict(f) for f in findings],
        }
        _write(args.json, json.dumps(payload, indent=2) + "\n")
    if args.markdown:
        _write(args.markdown, to_markdown(findings, head, args.base_label, args.source))
    if not args.json and not args.markdown:
        for f in findings:
            print(f"{f.severity:6} {f.path}:{f.line}  {f.message}  {f.snippet}")
        print(f"verdict: {verdict(findings)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
