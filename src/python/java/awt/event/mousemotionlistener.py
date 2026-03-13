from abc import ABC

from java.awt.event import MouseEvent


class MouseMotionListener(ABC):
    """This class mimics the java.awt.MouseMotionListener interface for backwards compatibility with Jython"""

    def mouseDragged(self, e: MouseEvent) -> None:
        pass

    def mouseMoved(self, e: MouseEvent) -> None:
        pass
