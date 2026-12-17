"""Abstract base class for generation-specific save file parsers."""

from abc import ABC, abstractmethod
from datetime import date

from pokesave.models import SaveFile


class BaseParser(ABC):
    """Base parser that all generation-specific parsers must implement.

    Each parser is responsible for:
    - Parsing the raw save file bytes into a structured SaveFile model
    - Validating the save file's checksum(s)
    - Detecting the specific game version within the generation
    """

    @abstractmethod
    def parse(self, data: bytes) -> SaveFile:
        """Parse raw save file bytes into a structured SaveFile model."""
        ...

    @abstractmethod
    def validate_checksum(self, data: bytes) -> bool:
        """Validate the save file's integrity checksum(s)."""
        ...

    @abstractmethod
    def detect_version(self, data: bytes) -> str:
        """Detect the specific game version from the save data.

        For example, within Gen 3 this distinguishes between
        Ruby, Sapphire, Emerald, FireRed, and LeafGreen.
        """
        ...


def ds_date(raw: bytes) -> date | None:
    """Decode a 3-byte (year - 2000, month, day) date; None when unset or invalid."""
    if len(raw) < 3:
        return None
    y, m, d = raw[0], raw[1], raw[2]
    if y == 0 and m == 0 and d == 0:
        return None
    try:
        return date(2000 + y, m, d)
    except ValueError:
        return None
