"""The marker of arguments that were not given, where ``None`` is a value of its own."""

from __future__ import annotations

from enum import Enum
from typing import Final


class Unset(Enum):
    """Marks an argument that was not given, where ``None`` is a value of its own."""

    UNSET = "UNSET"


UNSET: Final = Unset.UNSET
"""The default of an argument that is only sent when given; annotate it as ``Literal[Unset.UNSET]``."""
