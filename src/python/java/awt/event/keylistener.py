from abc import ABC

from java.awt.event import KeyEvent


class KeyListener(ABC):

    def keyPressed(self, evt: KeyEvent):
        pass

    def keyReleased(self, evt: KeyEvent):
        pass
