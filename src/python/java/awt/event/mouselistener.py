from abc import ABC

from java.awt.event import MouseEvent


class MouseListener(ABC):
    """This class mimics the java.awt.MouseListener interface for backwards compatibility with Jython"""

    def mouseClicked(self, e: 'MouseEvent') -> None:
        pass

    def mousePressed(self, e: 'MouseEvent') -> None:
        pass

    def mouseReleased(self, e: 'MouseEvent') -> None:
        pass

    def mouseEntered(self, e: 'MouseEvent') -> None:
        pass

    def mouseExited(self, e: 'MouseEvent') -> None:
        pass
