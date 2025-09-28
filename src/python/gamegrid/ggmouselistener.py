from abc import ABC
from .ggtypechecking import register_type
from .ggmouse import GGMouse


@register_type
class GGMouseListener(ABC):

    def mouseEvent(self, mouse: GGMouse) -> bool:
        return False
