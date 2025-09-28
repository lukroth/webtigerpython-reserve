from .ggtypechecking import register_type
# from .ggmouselistener import GGMouseListener # removed to avoid circular import


@register_type
class GGMouse:
    """
    Singleton class used to report mouse events.
    For rButton events are triggered by mouse button 2 or 3.
    Be aware that for some mouse events the reported mouse coordinates
    are not strictly restricted to the display area. Therefore GameGrid.toLocation()
    may report cell indices outside the visible grid. Use GameGrid.isInGrid() to test
    if they are valid grid locations or use GameGrid.toLocationsInGrid()
    in order to get only valid grid locations.
    """

    # Static constants for mouse events

    # No mouse event occurred.
    idle = 0

    # Left mouse button down.
    lPress = 1

    # Left mouse button up.
    lRelease = 2

    # Left mouse button down and up in a quick sequence.
    # Press, release, click are also generated in this order.
    lClick = 4

    # Left mouse button down, up, down, up in a quick sequence.
    # Press, release, press, release, double-click is generated in this order.
    lDClick = 8

    # Left mouse button down and move.
    # Because many events are generated, use it with precaution.
    # getX(), getY() may report points outside the display area.
    # No move events generated.
    lDrag = 16

    # Right mouse button down.
    rPress = 32

    # Right mouse button up.
    rRelease = 64

    # Right mouse button down and up in a quick sequence.
    # Press, release, click are also generated in this order.
    rClick = 128

    # Right mouse button down, up, down, up in a quick sequence.
    # Press, release, press, release, double-click is generated in this order.
    rDClick = 256

    # Right mouse button down and move.
    # Because many events are generated, use it with precaution.
    # getX(), getY() may report points outside the display area.
    # No move events generated.
    rDrag = 512

    # Mouse cursor enters the window.
    # getX(), getY() reports a point inside the display area but not necessarily
    # at the border.
    enter = 1024

    # Mouse cursor leaves the window.
    # getX(), getY() may report a point outside the display area.
    leave = 2048

    # Mouse cursor is moved inside the window.
    # Because many events are generated, use it with precaution.
    # getX(), getY() may report points outside the display area.
    move = 4096

    _mouse = None  # Singleton instance

    def __init__(self):
        """Private constructor"""
        self.listener = None
        self.evt = GGMouse.idle
        self._x = 0
        self._y = 0

    @staticmethod
    def create(*args):
        """
        Creates a GGMouse instance with default values for the instance variables
        or with given values for the instance variables.

        Overloaded method:
        - create(): Creates with default values
        - create(listener, evt, x, y): Creates with given values

        @param listener the listener instances that created the event (optional)
        @param evt the event type (one of the predefined constants) (optional)
        @param x the x-coordinate where the event occurred (optional)
        @param y the y-coordinate where the event occurred (optional)
        @return a GGMouse instance reference
        """
        if len(args) == 0:
            # No arguments - create with default values
            GGMouse._mouse = GGMouse()
            return GGMouse._mouse
        elif len(args) == 4:
            # Four arguments - create with given values
            listener, evt, x, y = args
            GGMouse._mouse = GGMouse()
            GGMouse._mouse.setValues(listener, evt, x, y)
            return GGMouse._mouse
        else:
            raise TypeError(
                f"create() takes 0 or 4 arguments but {len(args)} were given")

    def setValues(self, listener: 'GGMouseListener', evt: int, x: int, y: int):
        """
        Sets the values for the instance variables.

        @param listener the listener instances that created the event
        @param evt the event type (one of the predefined constants)
        @param x the x-coordinate where the event occurred
        @param y the y-coordinate where the event occurred
        """
        self.listener = listener
        self.evt = evt
        self._x = x
        self._y = y

    def getSource(self) -> 'GGMouseListener | None':
        """
        Retrieves the GGMouseListener reference that created the event.
        @return a reference to the GGMouseListener that created the event
        """
        return self.listener

    source = property(getSource, None, None)

    def getEvent(self) -> int:
        """
        Retrieves the current event type as integer.
        @return one of the predefined constants
        """
        return self.evt

    event = property(getEvent, None, None)

    def getX(self) -> int:
        """
        Retrieves the current x-coordinate of the mouse cursor with respect to the upper left corner
        of the visible area in pixels. Be aware that for some events the value corresponds to a point outside the
        visible area.
        @return x-coordinate (pixel index) where the event occurred
        """
        return self._x

    x = property(getX, None, None)

    def getY(self) -> int:
        """
        Retrieves the current y-coordinate of the mouse cursor with respect to the upper left corner
        of the visible area in pixels. Be aware that for some events the value corresponds to a point outside the
        visible area.
        @return y-coordinate (pixel index) where the event occurred
        """
        return self._y

    y = property(getY, None, None)

    def getEventType(self) -> str:
        """
        Returns the event type as string.
        @return the event type
        """
        info = ""
        if (self.evt & GGMouse.idle) != 0:
            info += "idle;"
        if (self.evt & GGMouse.lPress) != 0:
            info += "lPress;"
        if (self.evt & GGMouse.lRelease) != 0:
            info += "lRelease;"
        if (self.evt & GGMouse.lClick) != 0:
            info += "lClick;"
        if (self.evt & GGMouse.lDClick) != 0:
            info += "lDClick;"
        if (self.evt & GGMouse.lDrag) != 0:
            info += "lDrag;"
        if (self.evt & GGMouse.rPress) != 0:
            info += "rPress;"
        if (self.evt & GGMouse.rRelease) != 0:
            info += "rRelease;"
        if (self.evt & GGMouse.rClick) != 0:
            info += "rClick;"
        if (self.evt & GGMouse.rDClick) != 0:
            info += "rDClick;"
        if (self.evt & GGMouse.rDrag) != 0:
            info += "rDrag;"
        if (self.evt & GGMouse.enter) != 0:
            info += "enter;"
        if (self.evt & GGMouse.leave) != 0:
            info += "leave;"
        if (self.evt & GGMouse.move) != 0:
            info += "move;"
        if len(info) > 0:
            info = info[:-1]  # Remove trailing ;
        return info

    eventType = property(getEventType, None, None)
