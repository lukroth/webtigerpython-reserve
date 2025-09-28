from dataclasses import dataclass
from .ggtypechecking import register_type


@register_type
@dataclass
class Point:
    x: int
    y: int
