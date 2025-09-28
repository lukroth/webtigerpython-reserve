from abc import ABC
from .ggtypechecking import register_type
from .javamouseevent import JavaMouseEvent


@register_type
class JavaMouseMotionListener(ABC):
    """This class mimics the java.awt.MouseMotionListener interface for backwards compatibility with Jython"""

    def mouseDragged(self, e: JavaMouseEvent) -> None:
        pass

    def mouseMoved(self, e: JavaMouseEvent) -> None:
        pass
