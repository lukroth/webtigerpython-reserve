from abc import ABC
from .ggtypechecking import register_type
from .javamouseevent import JavaMouseEvent


@register_type
class JavaMouseListener(ABC):
    """This class mimics the java.awt.MouseListener interface for backwards compatibility with Jython"""

    def mouseClicked(self, e: 'JavaMouseEvent') -> None:
        pass

    def mousePressed(self, e: 'JavaMouseEvent') -> None:
        pass

    def mouseReleased(self, e: 'JavaMouseEvent') -> None:
        pass

    def mouseEntered(self, e: 'JavaMouseEvent') -> None:
        pass

    def mouseExited(self, e: 'JavaMouseEvent') -> None:
        pass
