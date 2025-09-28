from abc import ABC
from .ggtypechecking import register_type


@register_type
class GGKeyRepeatListener(ABC):

    def keyRepeated(self, keyCode: int):
        pass
