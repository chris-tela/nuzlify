"""Parse a save file the way the app does (detect, then the generation's parser)."""
from __future__ import annotations

from pathlib import Path

from pokesave.detect import detect
from pokesave.models import SaveFile


def parser_for(generation: int):
    from pokesave.parsers.gen1 import Gen1Parser
    from pokesave.parsers.gen2 import Gen2Parser
    from pokesave.parsers.gen3 import Gen3Parser
    from pokesave.parsers.gen4 import Gen4Parser
    from pokesave.parsers.gen5 import Gen5Parser
    from pokesave.parsers.gen6 import Gen6Parser
    from pokesave.parsers.gen7 import Gen7Parser

    # Same parsers as api.save_import._get_parser, Gen 7 included: Gen 7 is
    # out of scope for the suite, but detection can still route a file there.
    return {
        1: Gen1Parser, 2: Gen2Parser, 3: Gen3Parser, 4: Gen4Parser,
        5: Gen5Parser, 6: Gen6Parser, 7: Gen7Parser,
    }[generation]()


def parse_bytes(data: bytes) -> SaveFile:
    generation, _game = detect(data)
    return parser_for(generation).parse(data)


def parse(path: Path) -> SaveFile:
    return parse_bytes(Path(path).read_bytes())
