import os
import platform
from typing import Any, Dict, List, Optional, Union

import pygame


class Font:
    """Python implementation of java.awt.Font"""

    # Font style constants
    PLAIN = 0
    BOLD = 1
    ITALIC = 2

    # Text attribute constants
    FAMILY = "family"
    WEIGHT = "weight"
    POSTURE = "posture"
    SIZE = "size"
    TRANSFORM = "transform"
    SUPERSCRIPT = "superscript"
    FONT = "font"
    CHAR_REPLACEMENT = "char_replacement"
    FOREGROUND = "foreground"
    BACKGROUND = "background"
    UNDERLINE = "underline"
    STRIKETHROUGH = "strikethrough"
    RUN_DIRECTION = "run_direction"
    BIDI_EMBEDDING = "bidi_embedding"
    JUSTIFICATION = "justification"
    INPUT_METHOD_HIGHLIGHT = "input_method_highlight"
    INPUT_METHOD_UNDERLINE = "input_method_underline"
    SWAP_COLORS = "swap_colors"
    NUMERIC_SHAPING = "numeric_shaping"
    KERNING = "kerning"
    LIGATURES = "ligatures"
    TRACKING = "tracking"

    # Weight constants
    WEIGHT_EXTRA_LIGHT = 0.5
    WEIGHT_LIGHT = 0.75
    WEIGHT_DEMILIGHT = 0.875
    WEIGHT_REGULAR = 1.0
    WEIGHT_SEMIBOLD = 1.25
    WEIGHT_MEDIUM = 1.5
    WEIGHT_DEMIBOLD = 1.75
    WEIGHT_BOLD = 2.0
    WEIGHT_HEAVY = 2.25
    WEIGHT_EXTRABOLD = 2.5
    WEIGHT_ULTRABOLD = 2.75

    # Posture constants
    POSTURE_REGULAR = 0.0
    POSTURE_OBLIQUE = 0.2

    # Superscript constants
    SUPERSCRIPT_NONE = 0
    SUPERSCRIPT_SUPER = 1
    SUPERSCRIPT_SUB = -1

    # Underline constants
    UNDERLINE_NONE = -1
    UNDERLINE_ON = 0
    UNDERLINE_LOW_ONE_PIXEL = 1
    UNDERLINE_LOW_TWO_PIXEL = 2
    UNDERLINE_LOW_DOTTED = 5
    UNDERLINE_LOW_GRAY = 6
    UNDERLINE_LOW_DASHED = 7

    # Justification constants
    JUSTIFICATION_NONE = 0.0
    JUSTIFICATION_FULL = 1.0

    # Kerning constants
    KERNING_NONE = 0
    KERNING_ON = 1

    # Ligatures constants
    LIGATURES_NONE = 0
    LIGATURES_ON = 1

    # Layout flags
    LAYOUT_LEFT_TO_RIGHT = 0
    LAYOUT_RIGHT_TO_LEFT = 1
    LAYOUT_NO_START_CONTEXT = 2
    LAYOUT_NO_LIMIT_CONTEXT = 4

    def __init__(self, name: Optional[str] = None, style: Optional[int] = None, size: Optional[int] = None, attributes: Optional[Dict[str, Any]] = None):
        """
        Initialize Font with name, style, size or attributes dict
        """
        if attributes is not None:
            self._initFromAttributes(attributes)
        elif name is not None and style is not None and size is not None:
            self._name = name
            self._style = style
            self._size = size
            self._attributes = {}
        else:
            # Default font
            self._name = "Dialog"
            self._style = Font.PLAIN
            self._size = 12
            self._attributes = {}

        self._pygame_font = None

    def _initFromAttributes(self, attributes: Dict[str, Any]):
        """Initialize from attributes dictionary"""
        self._attributes = attributes.copy()
        self._name = attributes.get(Font.FAMILY, "Dialog")

        # Handle weight/style
        weight = attributes.get(Font.WEIGHT, Font.WEIGHT_REGULAR)
        posture = attributes.get(Font.POSTURE, Font.POSTURE_REGULAR)

        self._style = Font.PLAIN
        if weight >= Font.WEIGHT_BOLD:
            self._style |= Font.BOLD
        if posture != Font.POSTURE_REGULAR:
            self._style |= Font.ITALIC

        self._size = int(attributes.get(Font.SIZE, 12))

    @staticmethod
    def createFont(fontFormat: int, fontStream) -> 'Font':
        """Create font from stream - simplified implementation"""
        # not implemented
        return Font()

    @staticmethod
    def createFontFromFile(fontFile) -> 'Font':
        """Create font from file - simplified implementation"""
        # not implemented
        return Font()

    @staticmethod
    def decode(str: str) -> 'Font':
        """Decode font from string representation"""
        parts = str.split("-")
        if len(parts) >= 3:
            name = parts[0]
            style_str = parts[1].upper()
            size = int(parts[2]) if parts[2].isdigit() else 12

            style = Font.PLAIN
            if "BOLD" in style_str:
                style |= Font.BOLD
            if "ITALIC" in style_str:
                style |= Font.ITALIC

            return Font(name, style, size)
        return Font()

    def deriveFont(self, style: Optional[int] = None, size: Optional[float] = None,
                   transform=None, attributes: Optional[Dict[str, Any]] = None) -> 'Font':
        """Create derived font with modified properties"""
        if attributes is not None:
            new_attributes = self._attributes.copy()
            new_attributes.update(attributes)
            return Font(attributes=new_attributes)

        new_style = style if style is not None else self._style
        new_size = int(size) if size is not None else self._size

        if transform is not None:
            raise NotImplementedError("Transform not implemented")

        return Font(self._name, new_style, new_size)

    def equals(self, obj) -> bool:
        """Check if fonts are equal"""
        if not isinstance(obj, Font):
            return False
        return (self._name == obj._name and
                self._style == obj._style and
                self._size == obj._size)

    def getAttributes(self) -> Dict[str, Any]:
        """Get font attributes"""
        attrs = self._attributes.copy()
        attrs[Font.FAMILY] = self._name
        attrs[Font.SIZE] = float(self._size)

        if self._style & Font.BOLD:
            attrs[Font.WEIGHT] = Font.WEIGHT_BOLD
        else:
            attrs[Font.WEIGHT] = Font.WEIGHT_REGULAR

        if self._style & Font.ITALIC:
            attrs[Font.POSTURE] = Font.POSTURE_OBLIQUE
        else:
            attrs[Font.POSTURE] = Font.POSTURE_REGULAR

        return attrs

    @staticmethod
    def getAvailableFontFamilyNames() -> List[str]:
        """Get available font family names"""
        if pygame.get_init():
            return pygame.font.get_fonts()
        else:
            # Return some common font families
            return ["Arial", "Helvetica", "Times", "Courier", "Dialog", "DialogInput",
                    "Monospaced", "Serif", "SansSerif"]

    def getFamily(self) -> str:
        """Get font family name"""
        return self._name

    def getFontName(self) -> str:
        """Get font name"""
        return self._name

    def getName(self) -> str:
        """Get font name"""
        return self._name

    def getSize(self) -> int:
        """Get font size"""
        return self._size

    def getSize2D(self) -> float:
        """Get font size as float"""
        return float(self._size)

    def getStyle(self) -> int:
        """Get font style"""
        return self._style

    def getTransform(self):
        """Get font transform"""
        # not implemented
        return None

    def hashCode(self) -> int:
        """Get hash code"""
        return hash((self._name, self._style, self._size))

    def isBold(self) -> bool:
        """Check if font is bold"""
        return (self._style & Font.BOLD) != 0

    def isItalic(self) -> bool:
        """Check if font is italic"""
        return (self._style & Font.ITALIC) != 0

    def isPlain(self) -> bool:
        """Check if font is plain"""
        return self._style == Font.PLAIN

    def isTransformed(self) -> bool:
        """Check if font has transform"""
        # not implemented
        return False

    def toString(self) -> str:
        """String representation of font"""
        style_str = ""
        if self.isBold() and self.isItalic():
            style_str = "bolditalic"
        elif self.isBold():
            style_str = "bold"
        elif self.isItalic():
            style_str = "italic"
        else:
            style_str = "plain"

        return f"{self._name}-{style_str}-{self._size}"

    def __str__(self) -> str:
        """String representation"""
        return self.toString()

    def __repr__(self) -> str:
        """String representation"""
        return f"Font(name='{self._name}', style={self._style}, size={self._size})"

    def __eq__(self, other) -> bool:
        """Equality operator"""
        return self.equals(other)

    def __hash__(self) -> int:
        """Hash operator"""
        return self.hashCode()

    # Pygame integration methods
    def toPygameFont(self, pygame_font_module=None) -> pygame.font.Font:
        """Convert to pygame Font object"""
        if self._pygame_font is None:
            if pygame_font_module is None:
                pygame_font_module = pygame.font

            # Map font name to pygame font
            font_name = self._mapToPygameFontName(self._name)

            # Create pygame font
            try:
                if font_name and font_name != "default":
                    self._pygame_font = pygame_font_module.SysFont(
                        font_name,
                        self._size,
                        bold=self.isBold(),
                        italic=self.isItalic()
                    )
                else:
                    self._pygame_font = pygame_font_module.Font(
                        None, self._size)

            except:
                # Fallback to default font
                self._pygame_font = pygame_font_module.Font(None, self._size)

        return self._pygame_font

    def _mapToPygameFontName(self, java_font_name: str) -> str:
        """Map Java font name to pygame font name"""
        mapping = {}
        return mapping.get(java_font_name, "freesans")

    def getStringBounds(self, str: str, frc=None):
        """Get string bounds"""
        if pygame.get_init():
            pg_font = self.toPygameFont()
            size = pg_font.size(str)
            # Return simple bounds - should be Rectangle2D
            return {'width': size[0], 'height': size[1], 'x': 0, 'y': 0}
        return {'width': len(str) * self._size * 0.6, 'height': self._size, 'x': 0, 'y': 0}

    def canDisplay(self, codePoint: int) -> bool:
        """Check if font can display character"""
        # Simple implementation - assume most characters can be displayed
        return 32 <= codePoint <= 126 or codePoint >= 160

    def canDisplayUpTo(self, text: str) -> int:
        """Return index of first character that cannot be displayed"""
        for i, char in enumerate(text):
            if not self.canDisplay(ord(char)):
                return i
        return -1  # All characters can be displayed

    def getMissingGlyphCode(self) -> int:
        """Get missing glyph code"""
        return 0  # Default missing glyph

    def getNumGlyphs(self) -> int:
        """Get number of glyphs in font"""
        return 256  # Simplified

    def getPSName(self) -> str:
        """Get PostScript name"""
        return self._name.replace(" ", "")

    def hasUniformLineMetrics(self) -> bool:
        """Check if font has uniform line metrics"""
        return True  # Simplified assumption
