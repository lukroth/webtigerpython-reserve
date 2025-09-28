from abc import ABC
from .ggtypechecking import register_type
from .ggkeyevent import GGKeyEvent


@register_type
class GGKeyListener(ABC):

    def keyPressed(self, evt: GGKeyEvent):
        pass

    def keyReleased(self, evt: GGKeyEvent):
        pass
