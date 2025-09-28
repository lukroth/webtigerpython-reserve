
import pygame
from typing import Optional, Union, Tuple


class JavaMouseEvent:
    """
    Python equivalent of java.awt.event.MouseEvent
    Provides the same interface as Java's MouseEvent class
    """

    # Mouse event types
    MOUSE_FIRST = 500
    MOUSE_LAST = 507
    MOUSE_CLICKED = 500
    MOUSE_PRESSED = 501
    MOUSE_RELEASED = 502
    MOUSE_MOVED = 503
    MOUSE_ENTERED = 504
    MOUSE_EXITED = 505
    MOUSE_DRAGGED = 506
    MOUSE_WHEEL = 507

    # Mouse button constants
    NOBUTTON = 0
    BUTTON1 = 1
    BUTTON2 = 2
    BUTTON3 = 3

    # Modifier constants (inherited from InputEvent)
    SHIFT_MASK = 1
    CTRL_MASK = 2
    META_MASK = 4
    ALT_MASK = 8
    ALT_GRAPH_MASK = 32

    # Extended modifier constants
    SHIFT_DOWN_MASK = 64
    CTRL_DOWN_MASK = 128
    META_DOWN_MASK = 256
    ALT_DOWN_MASK = 512
    BUTTON1_DOWN_MASK = 1024
    BUTTON2_DOWN_MASK = 2048
    BUTTON3_DOWN_MASK = 4096
    ALT_GRAPH_DOWN_MASK = 8192

    # Pygame to Java button mapping
    _PYGAME_TO_JAVA_BUTTON_MAP = {
        1: BUTTON1,  # Left button
        2: BUTTON2,  # Middle button
        3: BUTTON3,  # Right button
    }

    def __init__(self, source=None, id: int = MOUSE_CLICKED, when: int = 0,
                 modifiers: int = 0, x: int = 0, y: int = 0, clickCount: int = 0,
                 popupTrigger: bool = False, button: int = NOBUTTON):
        """
        Initialize JavaMouseEvent

        Args:
            source: The Component that originated the event (can be None for Python)
            id: Event type (MOUSE_CLICKED, MOUSE_PRESSED, etc.)
            when: Timestamp when event occurred
            modifiers: Modifier keys pressed
            x: X coordinate of mouse position
            y: Y coordinate of mouse position
            clickCount: Number of mouse clicks
            popupTrigger: Whether this event is a popup trigger
            button: Which mouse button (BUTTON1, BUTTON2, BUTTON3)
        """
        # Validate parameters according to Java specification
        if id < self.MOUSE_FIRST or id > self.MOUSE_LAST:
            raise ValueError(f"Invalid mouse event ID: {id}")

        if clickCount < 0:
            raise ValueError("clickCount must be non-negative")

        if button not in [self.NOBUTTON, self.BUTTON1, self.BUTTON2, self.BUTTON3]:
            raise ValueError(f"Invalid button: {button}")

        self._source = source
        self._id = id
        self._when = when
        self._modifiers = modifiers
        self._x = x
        self._y = y
        self._clickCount = clickCount
        self._popupTrigger = popupTrigger
        self._button = button
        self._consumed = False

    @staticmethod
    def fromPygameEvent(pygame_event, component_x: int = 0, component_y: int = 0) -> 'JavaMouseEvent':
        """
        Convert a pygame event to a JavaMouseEvent

        Args:
            pygame_event: pygame event object
            component_x: X offset of the component (default 0)
            component_y: Y offset of the component (default 0)

        Returns:
            JavaMouseEvent equivalent
        """
        # Determine event type
        event_type = JavaMouseEvent.MOUSE_CLICKED
        if pygame_event.type == pygame.MOUSEBUTTONDOWN:
            event_type = JavaMouseEvent.MOUSE_PRESSED
        elif pygame_event.type == pygame.MOUSEBUTTONUP:
            event_type = JavaMouseEvent.MOUSE_RELEASED
        elif pygame_event.type == pygame.MOUSEMOTION:
            # Check if any button is pressed during motion
            if any(pygame.mouse.get_pressed()):
                event_type = JavaMouseEvent.MOUSE_DRAGGED
            else:
                event_type = JavaMouseEvent.MOUSE_MOVED
        elif pygame_event.type == pygame.MOUSEWHEEL:
            event_type = JavaMouseEvent.MOUSE_WHEEL

        # Get mouse position
        if hasattr(pygame_event, 'pos'):
            x, y = pygame_event.pos
            x -= component_x
            y -= component_y
        else:
            x, y = pygame.mouse.get_pos()
            x -= component_x
            y -= component_y

        # Get button information
        button = JavaMouseEvent.NOBUTTON
        click_count = 0
        if hasattr(pygame_event, 'button'):
            button = JavaMouseEvent._PYGAME_TO_JAVA_BUTTON_MAP.get(
                pygame_event.button, JavaMouseEvent.NOBUTTON)
            # For button events, assume single click unless specified
            if pygame_event.type in [pygame.MOUSEBUTTONDOWN, pygame.MOUSEBUTTONUP]:
                click_count = 1

        # Get modifiers from current keyboard state
        modifiers = 0
        keys = pygame.key.get_pressed()
        if keys[pygame.K_LSHIFT] or keys[pygame.K_RSHIFT]:
            modifiers |= JavaMouseEvent.SHIFT_MASK
        if keys[pygame.K_LCTRL] or keys[pygame.K_RCTRL]:
            modifiers |= JavaMouseEvent.CTRL_MASK
        if keys[pygame.K_LALT] or keys[pygame.K_RALT]:
            modifiers |= JavaMouseEvent.ALT_MASK
        if keys[pygame.K_LMETA] or keys[pygame.K_RMETA]:
            modifiers |= JavaMouseEvent.META_MASK

        # Add button state to modifiers
        mouse_buttons = pygame.mouse.get_pressed()
        if len(mouse_buttons) >= 1 and mouse_buttons[0]:  # Left button
            modifiers |= JavaMouseEvent.BUTTON1_DOWN_MASK
        if len(mouse_buttons) >= 2 and mouse_buttons[1]:  # Middle button
            modifiers |= JavaMouseEvent.BUTTON2_DOWN_MASK
        if len(mouse_buttons) >= 3 and mouse_buttons[2]:  # Right button
            modifiers |= JavaMouseEvent.BUTTON3_DOWN_MASK

        # Check for popup trigger (typically right-click)
        popup_trigger = (button == JavaMouseEvent.BUTTON3 and
                         pygame_event.type == pygame.MOUSEBUTTONDOWN)

        return JavaMouseEvent(
            source=None,
            id=event_type,
            when=pygame.time.get_ticks(),
            modifiers=modifiers,
            x=x,
            y=y,
            clickCount=click_count,
            popupTrigger=popup_trigger,
            button=button
        )

    def getID(self) -> int:
        """Get the event type ID"""
        return self._id

    id = property(getID)

    def getWhen(self) -> int:
        """Get the timestamp when the event occurred"""
        return self._when

    when = property(getWhen)

    def getX(self) -> int:
        """Get the horizontal x position of the event relative to the source component"""
        return self._x

    x = property(getX)

    def getY(self) -> int:
        """Get the vertical y position of the event relative to the source component"""
        return self._y

    y = property(getY)

    def getPoint(self) -> Tuple[int, int]:
        """Get the x,y position of the mouse pointer in the event's coordinate system"""
        return (self._x, self._y)

    point = property(getPoint)

    def translatePoint(self, x: int, y: int) -> None:
        """Translates the event's coordinates to a new position by adding specified x and y offsets"""
        self._x += x
        self._y += y

    def getLocationOnScreen(self) -> Tuple[int, int]:
        """
        Get the absolute x, y position of the event.
        In pygame context, this is the same as getPoint() since we don't have component hierarchy
        """
        return self.getPoint()

    locationOnScreen = property(getLocationOnScreen)

    def getXOnScreen(self) -> int:
        """Get the absolute horizontal x position of the event"""
        return self._x

    xOnScreen = property(getXOnScreen)

    def getYOnScreen(self) -> int:
        """Get the absolute vertical y position of the event"""
        return self._y

    yOnScreen = property(getYOnScreen)

    def getModifiers(self) -> int:
        """Get the modifier keys and mouse buttons that were down during the event"""
        return self._modifiers

    def setModifiers(self, modifiers: int) -> None:
        """Set the modifiers (deprecated as of JDK1.1.4)"""
        self._modifiers = modifiers

    modifiers = property(getModifiers, setModifiers)

    def getModifiersEx(self) -> int:
        """
        Get the extended modifier keys and mouse buttons for this event.
        Returns the extended modifiers mask.
        """
        return self._modifiers & (self.SHIFT_DOWN_MASK | self.CTRL_DOWN_MASK |
                                  self.META_DOWN_MASK | self.ALT_DOWN_MASK |
                                  self.BUTTON1_DOWN_MASK | self.BUTTON2_DOWN_MASK |
                                  self.BUTTON3_DOWN_MASK | self.ALT_GRAPH_DOWN_MASK)

    modifiersEx = property(getModifiersEx)

    def getClickCount(self) -> int:
        """Get the number of mouse clicks associated with this event"""
        return self._clickCount

    clickCount = property(getClickCount)

    def getButton(self) -> int:
        """Get which, if any, of the mouse buttons has changed state"""
        return self._button

    button = property(getButton)

    def isPopupTrigger(self) -> bool:
        """Check if this mouse event is the popup menu trigger event for the platform"""
        return self._popupTrigger

    popupTrigger = property(isPopupTrigger)

    def isControlDown(self) -> bool:
        """Check if the Control key is down during this event"""
        return (self._modifiers & self.CTRL_MASK) != 0

    def isMetaDown(self) -> bool:
        """Check if the Meta key is down during this event"""
        return (self._modifiers & self.META_MASK) != 0

    def isAltDown(self) -> bool:
        """Check if the Alt key is down during this event"""
        return (self._modifiers & self.ALT_MASK) != 0

    def isShiftDown(self) -> bool:
        """Check if the Shift key is down during this event"""
        return (self._modifiers & self.SHIFT_MASK) != 0

    def isAltGraphDown(self) -> bool:
        """Check if the AltGraph key is down during this event"""
        return (self._modifiers & self.ALT_GRAPH_MASK) != 0

    def consume(self) -> None:
        """Mark this event as consumed"""
        self._consumed = True

    def isConsumed(self) -> bool:
        """Check if this event has been consumed"""
        return self._consumed

    @staticmethod
    def getMouseModifiersText(modifiers: int) -> str:
        """Get a string describing the modifier keys and mouse buttons"""
        parts = []

        # Check extended modifiers first
        if modifiers & JavaMouseEvent.META_DOWN_MASK:
            parts.append("Meta")
        elif modifiers & JavaMouseEvent.META_MASK:
            parts.append("Meta")

        if modifiers & JavaMouseEvent.CTRL_DOWN_MASK:
            parts.append("Ctrl")
        elif modifiers & JavaMouseEvent.CTRL_MASK:
            parts.append("Ctrl")

        if modifiers & JavaMouseEvent.ALT_DOWN_MASK:
            parts.append("Alt")
        elif modifiers & JavaMouseEvent.ALT_MASK:
            parts.append("Alt")

        if modifiers & JavaMouseEvent.SHIFT_DOWN_MASK:
            parts.append("Shift")
        elif modifiers & JavaMouseEvent.SHIFT_MASK:
            parts.append("Shift")

        if modifiers & JavaMouseEvent.ALT_GRAPH_DOWN_MASK:
            parts.append("Alt Graph")
        elif modifiers & JavaMouseEvent.ALT_GRAPH_MASK:
            parts.append("Alt Graph")

        if modifiers & JavaMouseEvent.BUTTON1_DOWN_MASK:
            parts.append("Button1")
        if modifiers & JavaMouseEvent.BUTTON2_DOWN_MASK:
            parts.append("Button2")
        if modifiers & JavaMouseEvent.BUTTON3_DOWN_MASK:
            parts.append("Button3")

        return "+".join(parts) if parts else ""

    @staticmethod
    def getButtonText(button: int) -> str:
        """Get text representation of a mouse button"""
        button_text_map = {
            JavaMouseEvent.NOBUTTON: "No Button",
            JavaMouseEvent.BUTTON1: "Button1",
            JavaMouseEvent.BUTTON2: "Button2",
            JavaMouseEvent.BUTTON3: "Button3",
        }
        return button_text_map.get(button, f"Unknown Button: {button}")

    def paramString(self) -> str:
        """Get a string representation of the event parameters"""
        type_str = ""
        if self._id == self.MOUSE_PRESSED:
            type_str = "MOUSE_PRESSED"
        elif self._id == self.MOUSE_RELEASED:
            type_str = "MOUSE_RELEASED"
        elif self._id == self.MOUSE_CLICKED:
            type_str = "MOUSE_CLICKED"
        elif self._id == self.MOUSE_MOVED:
            type_str = "MOUSE_MOVED"
        elif self._id == self.MOUSE_ENTERED:
            type_str = "MOUSE_ENTERED"
        elif self._id == self.MOUSE_EXITED:
            type_str = "MOUSE_EXITED"
        elif self._id == self.MOUSE_DRAGGED:
            type_str = "MOUSE_DRAGGED"
        elif self._id == self.MOUSE_WHEEL:
            type_str = "MOUSE_WHEEL"
        else:
            type_str = "unknown type"

        button_str = ""
        if self._button != self.NOBUTTON:
            button_str = f",button={self.getButtonText(self._button)}"

        click_str = ""
        if self._clickCount > 0:
            click_str = f",clickCount={self._clickCount}"

        modifiers_str = ""
        if self._modifiers != 0:
            modifiers_str = f",modifiers={self.getMouseModifiersText(self._modifiers)}"

        popup_str = ""
        if self._popupTrigger:
            popup_str = ",popupTrigger"

        return f"{type_str},({self._x},{self._y}){button_str}{click_str}{modifiers_str}{popup_str}"

    def __str__(self) -> str:
        """String representation of the JavaMouseEvent"""
        return f"JavaMouseEvent[{self.paramString()}]"

    def __repr__(self) -> str:
        """Detailed string representation"""
        return self.__str__()
