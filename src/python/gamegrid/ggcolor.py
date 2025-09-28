from dataclasses import dataclass
import math
import re
from .ggtypechecking import register_type, gg_isinstance as isinstance
from TigerPython.color_list import hex_to_name, name_to_hex

# Mock classes to simulate Java's ColorSpace and Transparency


@register_type
class ColorSpace:
    CS_sRGB = 1
    TYPE_RGB = 0
    TYPE_CMYK = 1

    def __init__(self, type_val):
        self.type = type_val

    @staticmethod
    def getInstance(color_space_type):
        return ColorSpace(color_space_type)

    def getType(self):
        return self.type

    def getNumComponents(self):
        if self.type == ColorSpace.TYPE_RGB:
            return 3
        elif self.type == ColorSpace.TYPE_CMYK:
            return 4
        return 0

# Mock classes to simulate Java AWT interfaces


@register_type
class Transparency:
    OPAQUE = 1
    BITMASK = 2
    TRANSLUCENT = 3


@register_type
@dataclass
class GGColor:
    r: int
    g: int
    b: int
    a: int = 255  # Adding alpha component with default 255 (fully opaque)

    def __init__(self, *args, **kwargs):
        """Initialize a color with RGB or RGBA values

        Multiple signatures supported:
        - GGColor(r, g, b)
        - GGColor(r, g, b, a)
        - GGColor(rgb)
        - GGColor(rgba, hasalpha)
        - GGColor(r_float, g_float, b_float)
        - GGColor(r_float, g_float, b_float, a_float)
        - GGColor(colorspace, components, alpha)
        """
        self.color_space = None

        if len(args) == 1 and isinstance(args[0], int):
            # GGColor(rgb)
            rgb = args[0]
            self.r = (rgb >> 16) & 0xFF
            self.g = (rgb >> 8) & 0xFF
            self.b = rgb & 0xFF
            self.a = 255
        elif len(args) == 2 and isinstance(args[0], int) and isinstance(args[1], bool):
            # GGColor(rgba, hasalpha)
            rgba = args[0]
            has_alpha = args[1]
            self.r = (rgba >> 16) & 0xFF
            self.g = (rgba >> 8) & 0xFF
            self.b = rgba & 0xFF
            self.a = (rgba >> 24) & 0xFF if has_alpha else 255
        elif len(args) == 3 and isinstance(args[0], ColorSpace):
            # GGColor(colorspace, components, alpha)
            self.color_space = args[0]
            components = args[1]
            alpha = args[2]

            # Check components validity
            for comp in components:
                if comp < 0.0 or comp > 1.0:
                    raise ValueError(
                        "Color component outside of range 0.0 to 1.0")
            if alpha < 0.0 or alpha > 1.0:
                raise ValueError("Alpha component outside of range 0.0 to 1.0")

            # Convert to RGB
            if self.color_space.getType() == ColorSpace.TYPE_RGB:
                self.r = int(components[0] * 255)
                self.g = int(components[1] * 255)
                self.b = int(components[2] * 255)
            else:
                # For other color spaces, a conversion would be needed
                # This is a simplification
                self.r = int(components[0] * 255)
                self.g = int(components[1] * 255)
                self.b = int(components[2] * 255)

            self.a = int(alpha * 255)
        elif len(args) == 3:
            # Check if floats or ints
            if all(isinstance(arg, float) for arg in args):
                # GGColor(r_float, g_float, b_float)
                for val in args:
                    if val < 0.0 or val > 1.0:
                        raise ValueError(
                            "Color component outside of range 0.0 to 1.0")
                self.r = int(args[0] * 255)
                self.g = int(args[1] * 255)
                self.b = int(args[2] * 255)
                self.a = 255
            else:
                # GGColor(r, g, b)
                for val in args:
                    if val < 0 or val > 255:
                        raise ValueError(
                            "Color component outside of range 0 to 255")
                self.r = args[0]
                self.g = args[1]
                self.b = args[2]
                self.a = 255
        elif len(args) == 4:
            # Check if floats or ints
            if all(isinstance(arg, float) for arg in args):
                # GGColor(r_float, g_float, b_float, a_float)
                for val in args:
                    if val < 0.0 or val > 1.0:
                        raise ValueError(
                            "Color component outside of range 0.0 to 1.0")
                self.r = int(args[0] * 255)
                self.g = int(args[1] * 255)
                self.b = int(args[2] * 255)
                self.a = int(args[3] * 255)
            else:
                # GGColor(r, g, b, a)
                for val in args:
                    if val < 0 or val > 255:
                        raise ValueError(
                            "Color component outside of range 0 to 255")
                self.r = args[0]
                self.g = args[1]
                self.b = args[2]
                self.a = args[3]
        else:
            # Default initialization
            self.r = 0
            self.g = 0
            self.b = 0
            self.a = 255

    def __str__(self):
        if self.a == 255:
            return f'GGColor({self.r}, {self.g}, {self.b})'
        return f'GGColor({self.r}, {self.g}, {self.b}, {self.a})'

    def __repr__(self):
        return str(self)

    def __eq__(self, other):
        if not isinstance(other, GGColor):
            return False
        return (self.r == other.r and self.g == other.g and
                self.b == other.b and self.a == other.a)

    def __hash__(self):
        return hash((self.r, self.g, self.b, self.a))

    def __getitem__(self, item):
        if item == 0:
            return self.r
        if item == 1:
            return self.g
        if item == 2:
            return self.b
        if item == 3:
            return self.a
        raise IndexError('Index out of range')

    def __len__(self):
        return 4  # Now includes alpha

    # Factory methods
    @classmethod
    def from_rgb(cls, r: int, g: int, b: int):
        return cls(r, g, b)

    @classmethod
    def from_rgba(cls, r: int, g: int, b: int, a: int):
        return cls(r, g, b, a)

    @classmethod
    def from_hex(cls, hex_str: str):
        hex_str = hex_str.lstrip('#')
        if len(hex_str) == 6:
            return cls(int(hex_str[0:2], 16), int(hex_str[2:4], 16), int(hex_str[4:6], 16))
        elif len(hex_str) == 8:
            return cls(int(hex_str[0:2], 16), int(hex_str[2:4], 16),
                       int(hex_str[4:6], 16), int(hex_str[6:8], 16))
        raise ValueError("Invalid hex color format")

    @classmethod
    def from_int(cls, rgb: int):
        """Create a color from an integer RGB value"""
        return cls((rgb >> 16) & 0xFF, (rgb >> 8) & 0xFF, rgb & 0xFF)

    @classmethod
    def from_float(cls, r: float, g: float, b: float, a: float = 1.0):
        """Create a color from float values in range 0.0-1.0"""
        return cls(r, g, b, a)

    @classmethod
    def from_hsb(cls, h: float, s: float, b: float):
        """Create a color from HSB (Hue, Saturation, Brightness) values
        h: 0.0-1.0 (hue), s: 0.0-1.0 (saturation), b: 0.0-1.0 (brightness)
        """
        return cls.getHSBColor(h, s, b)

    @classmethod
    def from_name(cls, name: str):
        """Create a color from a color name"""
        hex_value = name_to_hex(name.lower())
        if hex_value:
            return cls.from_hex(hex_value)
        raise ValueError(f"Unknown color name: {name}")

    # Conversion methods
    def to_rgb(self):
        return self.r, self.g, self.b

    def to_rgba(self):
        return self.r, self.g, self.b, self.a

    def to_hex(self):
        if self.a == 255:
            return f'#{self.r:02x}{self.g:02x}{self.b:02x}'
        return f'#{self.r:02x}{self.g:02x}{self.b:02x}{self.a:02x}'

    def to_tuple(self):
        return self.r, self.g, self.b, self.a

    def to_int(self):
        """Convert to 24-bit RGB integer"""
        return (self.r << 16) + (self.g << 8) + self.b

    def to_string(self):
        if self.a == 255:
            return f'rgb({self.r}, {self.g}, {self.b})'
        return f'rgba({self.r}, {self.g}, {self.b}, {self.a/255:.2f})'

    def to_hsb(self):
        """Convert RGB to HSB (Hue, Saturation, Brightness) values"""
        r, g, b = self.r / 255.0, self.g / 255.0, self.b / 255.0
        max_val = max(r, g, b)
        min_val = min(r, g, b)
        brightness = max_val
        delta = max_val - min_val

        saturation = 0 if max_val == 0 else delta / max_val

        hue = 0
        if max_val == min_val:
            hue = 0  # achromatic
        else:
            if max_val == r:
                hue = (g - b) / delta + (6 if g < b else 0)
            elif max_val == g:
                hue = (b - r) / delta + 2
            else:  # max_val == b
                hue = (r - g) / delta + 4
            hue /= 6

        return hue, saturation, brightness

    # Getter methods - Java compatible names
    def getRed(self):
        """Returns the red component in the range 0-255"""
        return self.r

    def getGreen(self):
        """Returns the green component in the range 0-255"""
        return self.g

    def getBlue(self):
        """Returns the blue component in the range 0-255"""
        return self.b

    def getAlpha(self):
        """Returns the alpha component in the range 0-255"""
        return self.a

    def getRGB(self):
        """Returns the RGB value representing the color in the default sRGB ColorModel"""
        return ((self.a & 0xFF) << 24) | ((self.r & 0xFF) << 16) | ((self.g & 0xFF) << 8) | (self.b & 0xFF)

    def get_red(self):
        """Alias for getRed() to maintain compatibility"""
        return self.getRed()

    def get_green(self):
        """Alias for getGreen() to maintain compatibility"""
        return self.getGreen()

    def get_blue(self):
        """Alias for getBlue() to maintain compatibility"""
        return self.getBlue()

    def get_alpha(self):
        """Alias for getAlpha() to maintain compatibility"""
        return self.getAlpha()

    def get_rgb(self):
        """Alias for getRGB() to maintain compatibility"""
        return self.getRGB()

    def get_components(self):
        """Return all components as a tuple"""
        return self.to_tuple()

    # Color modification methods
    def brighter(self, factor=0.7):
        """Creates a new Color that is a brighter version of this Color"""
        i = 3
        if self.r == 0 and self.g == 0 and self.b == 0:
            return GGColor(i, i, i, self.a)

        factor = 1.0 / factor

        r = self.r
        g = self.g
        b = self.b

        if r > 0 and r < i:
            r = i
        if g > 0 and g < i:
            g = i
        if b > 0 and b < i:
            b = i

        r = min(255, int(r / factor))
        g = min(255, int(g / factor))
        b = min(255, int(b / factor))

        return GGColor(r, g, b, self.a)

    def darker(self, factor=0.7):
        """Creates a new Color that is a darker version of this Color"""
        r = max(0, int(self.r * factor))
        g = max(0, int(self.g * factor))
        b = max(0, int(self.b * factor))
        return GGColor(r, g, b, self.a)

    # Java-compatible methods for component access
    def getRGBComponents(self, comp_array=None):
        """Returns a float array containing the color and alpha components of the Color"""
        if comp_array is None:
            comp_array = [0.0] * 4
        comp_array[0] = self.r / 255.0
        comp_array[1] = self.g / 255.0
        comp_array[2] = self.b / 255.0
        comp_array[3] = self.a / 255.0
        return comp_array

    def getRGBColorComponents(self, comp_array=None):
        """Returns a float array containing only the color components of the Color"""
        if comp_array is None:
            comp_array = [0.0] * 3
        comp_array[0] = self.r / 255.0
        comp_array[1] = self.g / 255.0
        comp_array[2] = self.b / 255.0
        return comp_array

    def getComponents(self, color_space=None, comp_array=None):
        """Returns a float array containing the color and alpha components"""
        if color_space is None:
            # Use the color's own color space
            num_components = 3  # RGB by default
            if comp_array is None:
                comp_array = [0.0] * (num_components + 1)
            comp_array[0] = self.r / 255.0
            comp_array[1] = self.g / 255.0
            comp_array[2] = self.b / 255.0
            comp_array[3] = self.a / 255.0
        else:
            # Convert to the specified color space
            num_components = color_space.getNumComponents()
            if comp_array is None:
                comp_array = [0.0] * (num_components + 1)

            # This is a simplified conversion
            if color_space.getType() == ColorSpace.TYPE_RGB:
                comp_array[0] = self.r / 255.0
                comp_array[1] = self.g / 255.0
                comp_array[2] = self.b / 255.0
                comp_array[3] = self.a / 255.0
            elif color_space.getType() == ColorSpace.TYPE_CMYK:
                # Simple RGB to CMYK conversion for demonstration
                r, g, b = self.r / 255.0, self.g / 255.0, self.b / 255.0
                k = 1 - max(r, g, b)
                if k == 1:
                    c, m, y = 0, 0, 0
                else:
                    c = (1 - r - k) / (1 - k)
                    m = (1 - g - k) / (1 - k)
                    y = (1 - b - k) / (1 - k)
                comp_array[0] = c
                comp_array[1] = m
                comp_array[2] = y
                comp_array[3] = k
                comp_array[4] = self.a / 255.0

        return comp_array

    def getColorComponents(self, color_space=None, comp_array=None):
        """Returns a float array containing only the color components"""
        if color_space is None:
            # Use the color's own color space
            num_components = 3  # RGB by default
            if comp_array is None:
                comp_array = [0.0] * num_components
            comp_array[0] = self.r / 255.0
            comp_array[1] = self.g / 255.0
            comp_array[2] = self.b / 255.0
        else:
            # Convert to the specified color space
            num_components = color_space.getNumComponents()
            if comp_array is None:
                comp_array = [0.0] * num_components

            # This is a simplified conversion
            if color_space.getType() == ColorSpace.TYPE_RGB:
                comp_array[0] = self.r / 255.0
                comp_array[1] = self.g / 255.0
                comp_array[2] = self.b / 255.0
            elif color_space.getType() == ColorSpace.TYPE_CMYK:
                # Simple RGB to CMYK conversion for demonstration
                r, g, b = self.r / 255.0, self.g / 255.0, self.b / 255.0
                k = 1 - max(r, g, b)
                if k == 1:
                    c, m, y = 0, 0, 0
                else:
                    c = (1 - r - k) / (1 - k)
                    m = (1 - g - k) / (1 - k)
                    y = (1 - b - k) / (1 - k)
                comp_array[0] = c
                comp_array[1] = m
                comp_array[2] = y
                comp_array[3] = k

        return comp_array

    def getColorSpace(self):
        """Returns the ColorSpace of this Color"""
        if self.color_space:
            return self.color_space
        # Default to sRGB
        return ColorSpace.getInstance(ColorSpace.CS_sRGB)

    def getTransparency(self):
        """Returns the transparency mode for this Color"""
        if self.a == 0:
            return Transparency.BITMASK
        elif self.a < 255:
            return Transparency.TRANSLUCENT
        return Transparency.OPAQUE

    def createContext(self, cm, r, r2d, xform, hints):
        raise NotImplementedError(
            "Color.createContext() is not implemented in WebTigerPython")

    # Static utility methods

    @staticmethod
    def HSBtoRGB(h: float, s: float, b: float):
        """Convert HSB values to RGB value as an integer
        h: 0.0-1.0 (hue), s: 0.0-1.0 (saturation), b: 0.0-1.0 (brightness)
        """
        if s == 0:
            r = g = b_val = int(b * 255)
            return (r << 16) | (g << 8) | b_val

        h = (h - math.floor(h)) * 6.0
        f = h - math.floor(h)
        p = b * (1.0 - s)
        q = b * (1.0 - s * f)
        t = b * (1.0 - s * (1.0 - f))

        h_int = int(h)
        if h_int == 0:
            r, g, b_val = b, t, p
        elif h_int == 1:
            r, g, b_val = q, b, p
        elif h_int == 2:
            r, g, b_val = p, b, t
        elif h_int == 3:
            r, g, b_val = p, q, b
        elif h_int == 4:
            r, g, b_val = t, p, b
        else:
            r, g, b_val = b, p, q

        r = int(r * 255)
        g = int(g * 255)
        b_val = int(b_val * 255)

        return (r << 16) | (g << 8) | b_val

    @staticmethod
    def RGBtoHSB(r: int, g: int, b: int, hsb_vals=None):
        """Convert RGB values to HSB values"""
        if hsb_vals is None:
            hsb_vals = [0.0] * 3

        r_frac, g_frac, b_frac = r / 255.0, g / 255.0, b / 255.0
        max_val = max(r_frac, g_frac, b_frac)
        min_val = min(r_frac, g_frac, b_frac)
        brightness = max_val

        if max_val != 0:
            saturation = (max_val - min_val) / max_val
        else:
            saturation = 0

        if saturation == 0:
            hue = 0
        else:
            delta = max_val - min_val
            if max_val == r_frac:
                hue = (g_frac - b_frac) / delta
                if g_frac < b_frac:
                    hue += 6.0
            elif max_val == g_frac:
                hue = 2.0 + (b_frac - r_frac) / delta
            else:
                hue = 4.0 + (r_frac - g_frac) / delta
            hue /= 6.0

        hsb_vals[0] = hue
        hsb_vals[1] = saturation
        hsb_vals[2] = brightness

        return hsb_vals

    @staticmethod
    def getHSBColor(h, s, b):
        """Creates a Color object based on HSB values"""
        rgb = GGColor.HSBtoRGB(h, s, b)
        return GGColor(rgb)

    @staticmethod
    def decode(nm):
        """Converts a String to an integer and returns the specified opaque Color"""
        try:
            # Handle hex formats with or without #
            if nm.startswith('#'):
                value = int(nm[1:], 16)
            # Handle 0x hex format
            elif nm.startswith('0x') or nm.startswith('0X'):
                value = int(nm, 16)
            # Handle octal format
            elif nm.startswith('0'):
                value = int(nm, 8)
            # Handle decimal
            else:
                value = int(nm)
            return GGColor(value)
        except ValueError:
            raise ValueError(f"Invalid color specification: {nm}")

    @staticmethod
    def getColor(nm, v=None):
        """Finds a color in the system properties"""
        # Simplified implementation - in Java this would check system properties
        if v is None:
            # Try to interpret nm as a color value
            try:
                return GGColor.decode(nm)
            except ValueError:
                return None
        elif isinstance(v, GGColor):
            # Use v as default color
            try:
                return GGColor.decode(nm)
            except ValueError:
                return v
        elif isinstance(v, int):
            # Use v as default integer color value
            try:
                return GGColor.decode(nm)
            except ValueError:
                return GGColor(v)
        return None

    # Predefined colors (static class attributes)
    # Basic colors (uppercase)
    BLACK = None
    BLUE = None
    CYAN = None
    DARK_GRAY = None
    GRAY = None
    GREEN = None
    LIGHT_GRAY = None
    MAGENTA = None
    ORANGE = None
    PINK = None
    RED = None
    WHITE = None
    YELLOW = None
    PURPLE = None
    VIOLET = None
    BROWN = None

    # Lowercase aliases
    black = None
    blue = None
    cyan = None
    darkGray = None
    gray = None
    green = None
    lightGray = None
    magenta = None
    orange = None
    pink = None
    red = None
    white = None
    yellow = None
    purple = None
    violet = None
    brown = None


# Initialize the predefined colors (uppercase versions)
GGColor.BLACK = GGColor(0, 0, 0)
GGColor.BLUE = GGColor(0, 0, 255)
GGColor.CYAN = GGColor(0, 255, 255)
GGColor.DARK_GRAY = GGColor(64, 64, 64)
GGColor.GRAY = GGColor(128, 128, 128)
GGColor.GREEN = GGColor(0, 255, 0)
GGColor.LIGHT_GRAY = GGColor(192, 192, 192)
GGColor.MAGENTA = GGColor(255, 0, 255)
GGColor.ORANGE = GGColor(255, 200, 0)
GGColor.PINK = GGColor(255, 175, 175)
GGColor.RED = GGColor(255, 0, 0)
GGColor.WHITE = GGColor(255, 255, 255)
GGColor.YELLOW = GGColor(255, 255, 0)
GGColor.PURPLE = GGColor(128, 0, 128)
GGColor.VIOLET = GGColor(238, 130, 238)
GGColor.BROWN = GGColor(165, 42, 42)

# Initialize lowercase aliases of predefined colors
GGColor.black = GGColor.BLACK
GGColor.blue = GGColor.BLUE
GGColor.cyan = GGColor.CYAN
GGColor.darkGray = GGColor.DARK_GRAY
GGColor.gray = GGColor.GRAY
GGColor.green = GGColor.GREEN
GGColor.lightGray = GGColor.LIGHT_GRAY
GGColor.magenta = GGColor.MAGENTA
GGColor.orange = GGColor.ORANGE
GGColor.pink = GGColor.PINK
GGColor.red = GGColor.RED
GGColor.white = GGColor.WHITE
GGColor.yellow = GGColor.YELLOW
GGColor.purple = GGColor.PURPLE
GGColor.violet = GGColor.VIOLET
GGColor.brown = GGColor.BROWN


def makeColor(*args) -> GGColor:
    """
    Creates and returns a color.

    The alpha argument (optional) has to be a float between 0.0 and 1.0

    Accepted parameters:
    - `string`: String of the x11 color ("red", "yellow", etc.). [Extensive list of colors](https://www.w3.org/TR/css-color-4/#named-colors)
    - `hex` as string
    - `int`
    - `[int, int, int]`: Integer list/tuple with values 0-255
    - `[float, float, float]`: Float list/tuple with values 0-1
    - `[int, int, int], alpha` or `[float, float, float], alpha`: Additional alpha
    value for slightly a slightly transparent color.
    - `r, g, b`: Red, Green, Blue as integer or float.
    - `r, g, b, alpha`: Red, Green, Blue, Alpha. Alpha has to be a float.

    Examples of legal inputs:
    - "red"
    - "7FFED4"
    - 0x7FFED4
    - 8388564
    - (0.5, 1.0, 0.83)
    - (128, 255, 212),
    """

    """Initializer"""

    '''
    To make recursion possible
    e.g. makeColor(makeColor(...)) 
    '''
    if len(args) == 1 and type(args[0]) == GGColor:
        return args[0]

    # Parse arguments according to first parameter
    elif len(args) > 0 and args[0] in ["rgb", "hsl", "hsb", "rainbow"]:
        if args[0] == "rainbow":
            if (len(args) == 3):
                a = args[2]
            else:
                a = 1.0
            c = GGColor.getHSBColor(args[1], 0.5, 1)
            c.a = int(a * 255)
            return c
        else:
            if len(args) == 2:
                (val1, val2, val3) = args[1]
            elif len(args) == 4:
                val1, val2, val3 = args[1], args[2], args[3]
            else:
                raise TypeError(
                    f"invalid number of arguments for 'makeColor()': {len(args)}")

            if args[0] == "rgb":
                c = GGColor(val1, val2, val3)
            elif args[0] in ["hsl", "hsb"]:
                c = GGColor.getHSBColor(val1, val3, val2)
            return c

    # parse args according to length
    elif len(args) == 1:
        if type(args[0]) == int:
            return GGColor.from_int(args[0])
        elif type(args[0]) == str:
            return GGColor.from_name(args[0])
        elif type(args[0]) in [tuple, list]:
            return makeColor(*args[0])
        else:
            raise TypeError(f"invalid argument(s) for 'makeColor()': {args}")
    elif len(args) == 2:
        if type(args[0]) in [tuple, list]:
            return makeColor(*args[0], args[1])
        elif type(args[0]) == int:
            c = GGColor.from_int(args[0])
            c.a = int(args[1] * 255)
            return c
        elif type(args[0]) == str:
            c = GGColor.from_name(args[0])
            c.a = args[1]
            return c
        else:
            raise TypeError(f"invalid argument(s) for 'makeColor()': {args}")
    elif len(args) in [3, 4]:
        return GGColor(*args)
    else:
        raise TypeError(f"invalid argument(s) for 'makeColor()': {args}")
