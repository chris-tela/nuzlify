"""Decide what to do with a ``/full-data`` comment on a pull request.

Run by .github/workflows/full-data-command.yml from a trusted checkout of
main. It only reads environment variables set by the workflow, decides whether
the commenter may start a full-data run, and writes:

* ``action=run|refuse|ignore`` and ``pinned_sha=<hex or empty>`` to $GITHUB_OUTPUT
* the reply to post, if any, to the file named by --reply

Only the maintainer may start a run: the GitHub login must be MAINTAINER and
the comment's author_association must be OWNER (a check on what GitHub says
about the account, not just on the name typed in the comment). See
docs/maintainers/full-data-pr-checks.md.

    COMMENT_BODY=... COMMENTER=... ASSOCIATION=... COMMENTER_TYPE=User \\
        python -I scripts/full_data_command.py --reply reply.md
"""
from __future__ import annotations

import argparse
import os
import re
import sys
from dataclasses import dataclass
from pathlib import Path

MAINTAINER = "chris-tela"
ALLOWED_ASSOCIATIONS = frozenset({"OWNER"})

_COMMAND = re.compile(r"^/full-data(?:\s+([0-9a-fA-F]{7,40}))?\s*$")


@dataclass(frozen=True)
class Decision:
    action: str  # run, refuse, ignore
    pinned_sha: str = ""
    reply: str = ""


def parse(body: str) -> tuple[bool, str] | None:
    """Return (well_formed, pinned_sha) if the comment is a /full-data command, else None.

    The command must be the first line of the comment: ``/full-data`` or
    ``/full-data <sha>``. A first line that starts with /full-data but has
    anything else after it is a malformed command.
    """
    lines = (body or "").strip().splitlines()
    if not lines:
        return None
    first = lines[0].strip()
    if first != "/full-data" and not first.startswith(("/full-data ", "/full-data\t")):
        return None
    m = _COMMAND.match(first)
    if not m:
        return (False, "")
    return (True, (m.group(1) or "").lower())


def decide(body: str, login: str, association: str, user_type: str) -> Decision:
    parsed = parse(body)
    if parsed is None:
        return Decision("ignore")
    well_formed, sha = parsed
    is_maintainer = login == MAINTAINER and association in ALLOWED_ASSOCIATIONS and user_type == "User"
    if not is_maintainer:
        return Decision(
            "refuse",
            reply=(
                "Thanks! Only the maintainer can start the full-data tests, because they run this pull "
                "request's code with Nuzlify's private data. They'll start them after reviewing the change, "
                "if it needs them. Nothing has been run."
            ),
        )
    if not well_formed:
        return Decision(
            "refuse",
            reply=(
                "I didn't understand that command, so nothing was started. Use `/full-data` to test the pull "
                "request's current head commit, or `/full-data <sha>` to test it only if the head is still that commit."
            ),
        )
    return Decision("run", pinned_sha=sha)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--reply", required=True, help="file to write the reply comment to (empty if none)")
    args = parser.parse_args(argv)

    d = decide(
        os.environ.get("COMMENT_BODY", ""),
        os.environ.get("COMMENTER", ""),
        os.environ.get("ASSOCIATION", ""),
        os.environ.get("COMMENTER_TYPE", ""),
    )
    Path(args.reply).write_text(d.reply, encoding="utf-8")
    # Both values are fixed words or validated hex, so they can't inject extra outputs.
    lines = f"action={d.action}\npinned_sha={d.pinned_sha}\n"
    out = os.environ.get("GITHUB_OUTPUT")
    if out:
        with open(out, "a", encoding="utf-8") as fh:
            fh.write(lines)
    else:
        sys.stdout.write(lines)
    return 0


if __name__ == "__main__":
    sys.exit(main())
