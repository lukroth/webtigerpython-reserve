import pygame
from typing import Optional, Union


class GGKeyEvent:
    """
    Python equivalent of java.awt.event.KeyEvent
    Provides the same interface as Java's KeyEvent class
    """

    # Key event types
    KEY_FIRST = 400
    KEY_LAST = 402
    KEY_TYPED = 400
    KEY_PRESSED = 401
    KEY_RELEASED = 402

    # Character constant
    CHAR_UNDEFINED = '\uffff'

    # Key location constants
    KEY_LOCATION_UNKNOWN = 0
    KEY_LOCATION_STANDARD = 1
    KEY_LOCATION_LEFT = 2
    KEY_LOCATION_RIGHT = 3
    KEY_LOCATION_NUMPAD = 4

    # Virtual key codes - matching Java's KeyEvent constants exactly
    VK_UNDEFINED = 0
    VK_ENTER = 10
    VK_BACK_SPACE = 8
    VK_TAB = 9
    VK_CANCEL = 3
    VK_CLEAR = 12
    VK_SHIFT = 16
    VK_CONTROL = 17
    VK_ALT = 18
    VK_PAUSE = 19
    VK_CAPS_LOCK = 20
    VK_ESCAPE = 27
    VK_SPACE = 32
    VK_PAGE_UP = 33
    VK_PAGE_DOWN = 34
    VK_END = 35
    VK_HOME = 36
    VK_LEFT = 37
    VK_UP = 38
    VK_RIGHT = 39
    VK_DOWN = 40
    VK_COMMA = 44
    VK_MINUS = 45
    VK_PERIOD = 46
    VK_SLASH = 47
    VK_0 = 48
    VK_1 = 49
    VK_2 = 50
    VK_3 = 51
    VK_4 = 52
    VK_5 = 53
    VK_6 = 54
    VK_7 = 55
    VK_8 = 56
    VK_9 = 57
    VK_SEMICOLON = 59
    VK_EQUALS = 61
    VK_A = 65
    VK_B = 66
    VK_C = 67
    VK_D = 68
    VK_E = 69
    VK_F = 70
    VK_G = 71
    VK_H = 72
    VK_I = 73
    VK_J = 74
    VK_K = 75
    VK_L = 76
    VK_M = 77
    VK_N = 78
    VK_O = 79
    VK_P = 80
    VK_Q = 81
    VK_R = 82
    VK_S = 83
    VK_T = 84
    VK_U = 85
    VK_V = 86
    VK_W = 87
    VK_X = 88
    VK_Y = 89
    VK_Z = 90
    VK_OPEN_BRACKET = 91
    VK_BACK_SLASH = 92
    VK_CLOSE_BRACKET = 93
    VK_NUMPAD0 = 96
    VK_NUMPAD1 = 97
    VK_NUMPAD2 = 98
    VK_NUMPAD3 = 99
    VK_NUMPAD4 = 100
    VK_NUMPAD5 = 101
    VK_NUMPAD6 = 102
    VK_NUMPAD7 = 103
    VK_NUMPAD8 = 104
    VK_NUMPAD9 = 105
    VK_MULTIPLY = 106
    VK_ADD = 107
    VK_SEPARATER = 108  # Obsolete, included for backwards compatibility
    VK_SEPARATOR = 108
    VK_SUBTRACT = 109
    VK_DECIMAL = 110
    VK_DIVIDE = 111
    VK_DELETE = 127
    VK_NUM_LOCK = 144
    VK_SCROLL_LOCK = 145
    VK_F1 = 112
    VK_F2 = 113
    VK_F3 = 114
    VK_F4 = 115
    VK_F5 = 116
    VK_F6 = 117
    VK_F7 = 118
    VK_F8 = 119
    VK_F9 = 120
    VK_F10 = 121
    VK_F11 = 122
    VK_F12 = 123
    VK_F13 = 61440
    VK_F14 = 61441
    VK_F15 = 61442
    VK_F16 = 61443
    VK_F17 = 61444
    VK_F18 = 61445
    VK_F19 = 61446
    VK_F20 = 61447
    VK_F21 = 61448
    VK_F22 = 61449
    VK_F23 = 61450
    VK_F24 = 61451
    VK_PRINTSCREEN = 154
    VK_INSERT = 155
    VK_HELP = 156
    VK_META = 157
    VK_BACK_QUOTE = 192
    VK_QUOTE = 222

    # Keypad arrow keys
    VK_KP_UP = 224
    VK_KP_DOWN = 225
    VK_KP_LEFT = 226
    VK_KP_RIGHT = 227

    # Dead keys
    VK_DEAD_GRAVE = 128
    VK_DEAD_ACUTE = 129
    VK_DEAD_CIRCUMFLEX = 130
    VK_DEAD_TILDE = 131
    VK_DEAD_MACRON = 132
    VK_DEAD_BREVE = 133
    VK_DEAD_ABOVEDOT = 134
    VK_DEAD_DIAERESIS = 135
    VK_DEAD_ABOVERING = 136
    VK_DEAD_DOUBLEACUTE = 137
    VK_DEAD_CARON = 138
    VK_DEAD_CEDILLA = 139
    VK_DEAD_OGONEK = 140
    VK_DEAD_IOTA = 141
    VK_DEAD_VOICED_SOUND = 142
    VK_DEAD_SEMIVOICED_SOUND = 143

    # Additional symbols
    VK_AMPERSAND = 150
    VK_ASTERISK = 151
    VK_QUOTEDBL = 152
    VK_LESS = 153
    VK_GREATER = 160
    VK_BRACELEFT = 161
    VK_BRACERIGHT = 162
    VK_AT = 512
    VK_COLON = 513
    VK_CIRCUMFLEX = 514
    VK_DOLLAR = 515
    VK_EURO_SIGN = 516
    VK_EXCLAMATION_MARK = 517
    VK_INVERTED_EXCLAMATION_MARK = 518
    VK_LEFT_PARENTHESIS = 519
    VK_NUMBER_SIGN = 520
    VK_PLUS = 521
    VK_RIGHT_PARENTHESIS = 522
    VK_UNDERSCORE = 523

    # Windows keys
    VK_WINDOWS = 524
    VK_CONTEXT_MENU = 525

    # Function keys
    VK_FINAL = 24
    VK_CONVERT = 28
    VK_NONCONVERT = 29
    VK_ACCEPT = 30
    VK_MODECHANGE = 31
    VK_KANA = 21
    VK_KANJI = 25

    # Additional function keys
    VK_ALPHANUMERIC = 240
    VK_KATAKANA = 241
    VK_HIRAGANA = 242
    VK_FULL_WIDTH = 243
    VK_HALF_WIDTH = 244
    VK_ROMAN_CHARACTERS = 245
    VK_ALL_CANDIDATES = 256
    VK_PREVIOUS_CANDIDATE = 257
    VK_CODE_INPUT = 258
    VK_JAPANESE_KATAKANA = 259
    VK_JAPANESE_HIRAGANA = 260
    VK_JAPANESE_ROMAN = 261
    VK_KANA_LOCK = 262
    VK_INPUT_METHOD_ON_OFF = 263

    # Edit keys
    VK_CUT = 65489
    VK_COPY = 65485
    VK_PASTE = 65487
    VK_UNDO = 65483
    VK_AGAIN = 65481
    VK_FIND = 65488
    VK_PROPS = 65482
    VK_STOP = 65480

    # Additional keys
    VK_COMPOSE = 65312
    VK_ALT_GRAPH = 65406
    VK_BEGIN = 65368

    # Modifier constants
    SHIFT_MASK = 1
    CTRL_MASK = 2
    META_MASK = 4
    ALT_MASK = 8

    # Pygame to Java key mapping
    _PYGAME_TO_JAVA_KEY_MAP = {
        pygame.K_RETURN: VK_ENTER,
        pygame.K_BACKSPACE: VK_BACK_SPACE,
        pygame.K_TAB: VK_TAB,
        pygame.K_LSHIFT: VK_SHIFT,
        pygame.K_RSHIFT: VK_SHIFT,
        pygame.K_LCTRL: VK_CONTROL,
        pygame.K_RCTRL: VK_CONTROL,
        pygame.K_LALT: VK_ALT,
        pygame.K_RALT: VK_ALT,
        pygame.K_PAUSE: VK_PAUSE,
        pygame.K_CAPSLOCK: VK_CAPS_LOCK,
        pygame.K_ESCAPE: VK_ESCAPE,
        pygame.K_SPACE: VK_SPACE,
        pygame.K_PAGEUP: VK_PAGE_UP,
        pygame.K_PAGEDOWN: VK_PAGE_DOWN,
        pygame.K_END: VK_END,
        pygame.K_HOME: VK_HOME,
        pygame.K_LEFT: VK_LEFT,
        pygame.K_UP: VK_UP,
        pygame.K_RIGHT: VK_RIGHT,
        pygame.K_DOWN: VK_DOWN,
        pygame.K_COMMA: VK_COMMA,
        pygame.K_MINUS: VK_MINUS,
        pygame.K_PERIOD: VK_PERIOD,
        pygame.K_SLASH: VK_SLASH,
        pygame.K_0: VK_0,
        pygame.K_1: VK_1,
        pygame.K_2: VK_2,
        pygame.K_3: VK_3,
        pygame.K_4: VK_4,
        pygame.K_5: VK_5,
        pygame.K_6: VK_6,
        pygame.K_7: VK_7,
        pygame.K_8: VK_8,
        pygame.K_9: VK_9,
        pygame.K_SEMICOLON: VK_SEMICOLON,
        pygame.K_EQUALS: VK_EQUALS,
        pygame.K_a: VK_A,
        pygame.K_b: VK_B,
        pygame.K_c: VK_C,
        pygame.K_d: VK_D,
        pygame.K_e: VK_E,
        pygame.K_f: VK_F,
        pygame.K_g: VK_G,
        pygame.K_h: VK_H,
        pygame.K_i: VK_I,
        pygame.K_j: VK_J,
        pygame.K_k: VK_K,
        pygame.K_l: VK_L,
        pygame.K_m: VK_M,
        pygame.K_n: VK_N,
        pygame.K_o: VK_O,
        pygame.K_p: VK_P,
        pygame.K_q: VK_Q,
        pygame.K_r: VK_R,
        pygame.K_s: VK_S,
        pygame.K_t: VK_T,
        pygame.K_u: VK_U,
        pygame.K_v: VK_V,
        pygame.K_w: VK_W,
        pygame.K_x: VK_X,
        pygame.K_y: VK_Y,
        pygame.K_z: VK_Z,
        pygame.K_LEFTBRACKET: VK_OPEN_BRACKET,
        pygame.K_BACKSLASH: VK_BACK_SLASH,
        pygame.K_RIGHTBRACKET: VK_CLOSE_BRACKET,
        pygame.K_KP0: VK_NUMPAD0,
        pygame.K_KP1: VK_NUMPAD1,
        pygame.K_KP2: VK_NUMPAD2,
        pygame.K_KP3: VK_NUMPAD3,
        pygame.K_KP4: VK_NUMPAD4,
        pygame.K_KP5: VK_NUMPAD5,
        pygame.K_KP6: VK_NUMPAD6,
        pygame.K_KP7: VK_NUMPAD7,
        pygame.K_KP8: VK_NUMPAD8,
        pygame.K_KP9: VK_NUMPAD9,
        pygame.K_KP_MULTIPLY: VK_MULTIPLY,
        pygame.K_KP_PLUS: VK_ADD,
        pygame.K_KP_MINUS: VK_SUBTRACT,
        pygame.K_KP_PERIOD: VK_DECIMAL,
        pygame.K_KP_DIVIDE: VK_DIVIDE,
        pygame.K_DELETE: VK_DELETE,
        pygame.K_NUMLOCK: VK_NUM_LOCK,
        pygame.K_SCROLLOCK: VK_SCROLL_LOCK,
        pygame.K_F1: VK_F1,
        pygame.K_F2: VK_F2,
        pygame.K_F3: VK_F3,
        pygame.K_F4: VK_F4,
        pygame.K_F5: VK_F5,
        pygame.K_F6: VK_F6,
        pygame.K_F7: VK_F7,
        pygame.K_F8: VK_F8,
        pygame.K_F9: VK_F9,
        pygame.K_F10: VK_F10,
        pygame.K_F11: VK_F11,
        pygame.K_F12: VK_F12,
        pygame.K_PRINT: VK_PRINTSCREEN,
        pygame.K_INSERT: VK_INSERT,
        pygame.K_HELP: VK_HELP,
        pygame.K_LMETA: VK_META,
        pygame.K_RMETA: VK_META,
        pygame.K_BACKQUOTE: VK_BACK_QUOTE,
        pygame.K_QUOTE: VK_QUOTE,
    }

    def __init__(self, source=None, id: int = KEY_PRESSED, when: int = 0,
                 modifiers: int = 0, keyCode: int = VK_UNDEFINED,
                 keyChar: str = CHAR_UNDEFINED, keyLocation: int = KEY_LOCATION_UNKNOWN):
        """
        Initialize GGKeyEvent

        Args:
            source: The Component that originated the event (can be None for Python)
            id: Event type (KEY_PRESSED, KEY_RELEASED, KEY_TYPED)
            when: Timestamp when event occurred
            modifiers: Modifier keys pressed
            keyCode: Virtual key code
            keyChar: Character representation
            keyLocation: Key location
        """
        # Validate parameters according to Java specification
        if id == self.KEY_TYPED and keyChar == self.CHAR_UNDEFINED:
            raise ValueError("KEY_TYPED events must have a valid keyChar")
        if id == self.KEY_TYPED and keyCode != self.VK_UNDEFINED:
            raise ValueError("KEY_TYPED events must have keyCode VK_UNDEFINED")
        if id == self.KEY_TYPED and keyLocation != self.KEY_LOCATION_UNKNOWN:
            raise ValueError(
                "KEY_TYPED events must have keyLocation KEY_LOCATION_UNKNOWN")
        if keyLocation not in [self.KEY_LOCATION_UNKNOWN, self.KEY_LOCATION_STANDARD,
                               self.KEY_LOCATION_LEFT, self.KEY_LOCATION_RIGHT, self.KEY_LOCATION_NUMPAD]:
            raise ValueError("Invalid keyLocation")

        self._source = source
        self._id = id
        self._when = when
        self._modifiers = modifiers
        self._keyCode = keyCode
        self._keyChar = keyChar
        self._keyLocation = keyLocation
        self._consumed = False

    @staticmethod
    def fromPygameEvent(pygame_event) -> 'GGKeyEvent':
        """
        Convert a pygame event to a GGKeyEvent

        Args:
            pygame_event: pygame event object

        Returns:
            GGKeyEvent equivalent
        """
        if pygame_event.type == pygame.KEYDOWN:
            event_type = GGKeyEvent.KEY_PRESSED
        elif pygame_event.type == pygame.KEYUP:
            event_type = GGKeyEvent.KEY_RELEASED
        else:
            event_type = GGKeyEvent.KEY_TYPED

        # Map pygame key to Java key code
        key_code = GGKeyEvent._PYGAME_TO_JAVA_KEY_MAP.get(
            pygame_event.key, GGKeyEvent.VK_UNDEFINED)

        # Get character representation
        key_char = GGKeyEvent.CHAR_UNDEFINED
        if hasattr(pygame_event, 'unicode') and pygame_event.unicode:
            key_char = pygame_event.unicode
        elif 32 <= pygame_event.key <= 126:  # Printable ASCII
            key_char = chr(pygame_event.key)

        # Get modifiers
        modifiers = 0
        if hasattr(pygame_event, 'mod'):
            if pygame_event.mod & pygame.KMOD_SHIFT:
                modifiers |= GGKeyEvent.SHIFT_MASK
            if pygame_event.mod & pygame.KMOD_CTRL:
                modifiers |= GGKeyEvent.CTRL_MASK
            if pygame_event.mod & pygame.KMOD_ALT:
                modifiers |= GGKeyEvent.ALT_MASK
            if pygame_event.mod & pygame.KMOD_META:
                modifiers |= GGKeyEvent.META_MASK

        # Determine key location
        key_location = GGKeyEvent.KEY_LOCATION_STANDARD
        if pygame_event.key in [pygame.K_KP0, pygame.K_KP1, pygame.K_KP2, pygame.K_KP3, pygame.K_KP4,
                                pygame.K_KP5, pygame.K_KP6, pygame.K_KP7, pygame.K_KP8, pygame.K_KP9,
                                pygame.K_KP_MULTIPLY, pygame.K_KP_PLUS, pygame.K_KP_MINUS,
                                pygame.K_KP_PERIOD, pygame.K_KP_DIVIDE]:
            key_location = GGKeyEvent.KEY_LOCATION_NUMPAD
        elif pygame_event.key == pygame.K_LSHIFT or pygame_event.key == pygame.K_LCTRL or pygame_event.key == pygame.K_LALT:
            key_location = GGKeyEvent.KEY_LOCATION_LEFT
        elif pygame_event.key == pygame.K_RSHIFT or pygame_event.key == pygame.K_RCTRL or pygame_event.key == pygame.K_RALT:
            key_location = GGKeyEvent.KEY_LOCATION_RIGHT

        return GGKeyEvent(
            source=None,
            id=event_type,
            when=pygame.time.get_ticks(),
            modifiers=modifiers,
            keyCode=key_code,
            keyChar=key_char,
            keyLocation=key_location
        )

    def getID(self) -> int:
        """Get the event type ID"""
        return self._id

    id = property(getID)

    def getWhen(self) -> int:
        """Get the timestamp when the event occurred"""
        return self._when

    when = property(getWhen)

    def getKeyCode(self) -> int:
        """Get the virtual key code"""
        return self._keyCode

    def setKeyCode(self, keyCode: int) -> None:
        """Set the keyCode value to indicate a physical key"""
        self._keyCode = keyCode

    keyCode = property(getKeyCode, setKeyCode)

    def getKeyChar(self) -> str:
        """Get the character representation of the key"""
        return self._keyChar

    def setKeyChar(self, keyChar: str) -> None:
        """Set the keyChar value to indicate a logical character"""
        self._keyChar = keyChar

    keyChar = property(getKeyChar, setKeyChar)

    def getModifiers(self) -> int:
        """Get the modifier keys that were pressed"""
        return self._modifiers

    def setModifiers(self, modifiers: int) -> None:
        """Set the modifiers (deprecated as of JDK1.1.4)"""
        self._modifiers = modifiers

    modifiers = property(getModifiers, setModifiers)

    def getKeyLocation(self) -> int:
        """Get the location of the key"""
        return self._keyLocation

    keyLocation = property(getKeyLocation)

    def getExtendedKeyCode(self) -> int:
        """
        Returns an extended key code for the event.
        For now, this returns the same as getKeyCode().
        In a full implementation, this would return layout-dependent codes.
        """
        return self._keyCode

    extendedKeyCode = property(getExtendedKeyCode)

    @staticmethod
    def getExtendedKeyCodeForChar(c: int) -> int:
        """
        Returns an extended key code for a unicode character.
        For characters with VK_ constants, returns that constant.
        For others, returns VK_UNDEFINED.
        """
        # Simple implementation - in reality this would be more complex
        if 65 <= c <= 90:  # A-Z
            return c
        elif 48 <= c <= 57:  # 0-9
            return c
        else:
            return GGKeyEvent.VK_UNDEFINED

    def isActionKey(self) -> bool:
        """Check if this is an action key (non-character key)"""
        return self._keyCode in [
            self.VK_HOME, self.VK_END, self.VK_PAGE_UP, self.VK_PAGE_DOWN,
            self.VK_UP, self.VK_DOWN, self.VK_LEFT, self.VK_RIGHT,
            self.VK_F1, self.VK_F2, self.VK_F3, self.VK_F4, self.VK_F5, self.VK_F6,
            self.VK_F7, self.VK_F8, self.VK_F9, self.VK_F10, self.VK_F11, self.VK_F12,
            self.VK_F13, self.VK_F14, self.VK_F15, self.VK_F16, self.VK_F17, self.VK_F18,
            self.VK_F19, self.VK_F20, self.VK_F21, self.VK_F22, self.VK_F23, self.VK_F24,
            self.VK_INSERT, self.VK_DELETE, self.VK_ENTER, self.VK_BACK_SPACE,
            self.VK_TAB, self.VK_ESCAPE, self.VK_PAUSE, self.VK_CAPS_LOCK,
            self.VK_NUM_LOCK, self.VK_SCROLL_LOCK, self.VK_PRINTSCREEN, self.VK_HELP,
            self.VK_KP_UP, self.VK_KP_DOWN, self.VK_KP_LEFT, self.VK_KP_RIGHT
        ]

    def isControlDown(self) -> bool:
        """Check if the Control key is pressed"""
        return (self._modifiers & self.CTRL_MASK) != 0

    def isMetaDown(self) -> bool:
        """Check if the Meta key is pressed"""
        return (self._modifiers & self.META_MASK) != 0

    def isAltDown(self) -> bool:
        """Check if the Alt key is pressed"""
        return (self._modifiers & self.ALT_MASK) != 0

    def isShiftDown(self) -> bool:
        """Check if the Shift key is pressed"""
        return (self._modifiers & self.SHIFT_MASK) != 0

    def consume(self) -> None:
        """Mark this event as consumed"""
        self._consumed = True

    def isConsumed(self) -> bool:
        """Check if this event has been consumed"""
        return self._consumed

    @staticmethod
    def getKeyText(keyCode: int) -> str:
        """Get text representation of a key code"""
        key_text_map = {
            GGKeyEvent.VK_ENTER: "Enter",
            GGKeyEvent.VK_BACK_SPACE: "Backspace",
            GGKeyEvent.VK_TAB: "Tab",
            GGKeyEvent.VK_CANCEL: "Cancel",
            GGKeyEvent.VK_CLEAR: "Clear",
            GGKeyEvent.VK_SHIFT: "Shift",
            GGKeyEvent.VK_CONTROL: "Ctrl",
            GGKeyEvent.VK_ALT: "Alt",
            GGKeyEvent.VK_PAUSE: "Pause",
            GGKeyEvent.VK_CAPS_LOCK: "Caps Lock",
            GGKeyEvent.VK_ESCAPE: "Escape",
            GGKeyEvent.VK_SPACE: "Space",
            GGKeyEvent.VK_PAGE_UP: "Page Up",
            GGKeyEvent.VK_PAGE_DOWN: "Page Down",
            GGKeyEvent.VK_END: "End",
            GGKeyEvent.VK_HOME: "Home",
            GGKeyEvent.VK_LEFT: "Left",
            GGKeyEvent.VK_UP: "Up",
            GGKeyEvent.VK_RIGHT: "Right",
            GGKeyEvent.VK_DOWN: "Down",
            GGKeyEvent.VK_COMMA: "Comma",
            GGKeyEvent.VK_MINUS: "Minus",
            GGKeyEvent.VK_PERIOD: "Period",
            GGKeyEvent.VK_SLASH: "Slash",
            GGKeyEvent.VK_SEMICOLON: "Semicolon",
            GGKeyEvent.VK_EQUALS: "Equals",
            GGKeyEvent.VK_OPEN_BRACKET: "Open Bracket",
            GGKeyEvent.VK_BACK_SLASH: "Back Slash",
            GGKeyEvent.VK_CLOSE_BRACKET: "Close Bracket",
            GGKeyEvent.VK_DELETE: "Delete",
            GGKeyEvent.VK_NUM_LOCK: "Num Lock",
            GGKeyEvent.VK_SCROLL_LOCK: "Scroll Lock",
            GGKeyEvent.VK_PRINTSCREEN: "Print Screen",
            GGKeyEvent.VK_INSERT: "Insert",
            GGKeyEvent.VK_HELP: "Help",
            GGKeyEvent.VK_META: "Meta",
            GGKeyEvent.VK_BACK_QUOTE: "Back Quote",
            GGKeyEvent.VK_QUOTE: "Quote",
            GGKeyEvent.VK_WINDOWS: "Windows",
            GGKeyEvent.VK_CONTEXT_MENU: "Context Menu",
        }

        # Handle number keys
        if GGKeyEvent.VK_0 <= keyCode <= GGKeyEvent.VK_9:
            return str(keyCode - GGKeyEvent.VK_0)

        # Handle letter keys
        if GGKeyEvent.VK_A <= keyCode <= GGKeyEvent.VK_Z:
            return chr(keyCode)

        # Handle function keys F1-F12
        if GGKeyEvent.VK_F1 <= keyCode <= GGKeyEvent.VK_F12:
            return f"F{keyCode - GGKeyEvent.VK_F1 + 1}"

        # Handle function keys F13-F24
        if GGKeyEvent.VK_F13 <= keyCode <= GGKeyEvent.VK_F24:
            return f"F{keyCode - GGKeyEvent.VK_F13 + 13}"

        # Handle numpad keys
        if GGKeyEvent.VK_NUMPAD0 <= keyCode <= GGKeyEvent.VK_NUMPAD9:
            return f"NumPad-{keyCode - GGKeyEvent.VK_NUMPAD0}"

        # Handle special numpad keys
        special_numpad = {
            GGKeyEvent.VK_MULTIPLY: "NumPad *",
            GGKeyEvent.VK_ADD: "NumPad +",
            GGKeyEvent.VK_SEPARATOR: "NumPad Separator",
            GGKeyEvent.VK_SUBTRACT: "NumPad -",
            GGKeyEvent.VK_DECIMAL: "NumPad .",
            GGKeyEvent.VK_DIVIDE: "NumPad /",
        }
        if keyCode in special_numpad:
            return special_numpad[keyCode]

        # Return from map or "Unknown keyCode"
        return key_text_map.get(keyCode, f"Unknown keyCode: 0x{keyCode:x}")

    @staticmethod
    def getKeyModifiersText(modifiers: int) -> str:
        """
        Returns a String describing the modifier key(s) (deprecated)
        """
        parts = []
        if modifiers & GGKeyEvent.META_MASK:
            parts.append("Meta")
        if modifiers & GGKeyEvent.CTRL_MASK:
            parts.append("Ctrl")
        if modifiers & GGKeyEvent.ALT_MASK:
            parts.append("Alt")
        if modifiers & GGKeyEvent.SHIFT_MASK:
            parts.append("Shift")

        return "+".join(parts) if parts else ""

    def paramString(self) -> str:
        """Get a string representation of the event parameters"""
        type_str = ""
        if self._id == self.KEY_PRESSED:
            type_str = "KEY_PRESSED"
        elif self._id == self.KEY_RELEASED:
            type_str = "KEY_RELEASED"
        elif self._id == self.KEY_TYPED:
            type_str = "KEY_TYPED"
        else:
            type_str = "unknown type"

        return f"{type_str},keyCode={self._keyCode},keyText={self.getKeyText(self._keyCode)},keyChar={repr(self._keyChar)},modifiers={self._modifiers}"

    def __str__(self) -> str:
        """String representation of the GGKeyEvent"""
        return f"GGKeyEvent[{self.paramString()}]"

    def __repr__(self) -> str:
        """Detailed string representation"""
        return self.__str__()
