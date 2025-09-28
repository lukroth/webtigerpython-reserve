import colorsys
from .color_list import hex_to_name, name_to_hex


class Color:
    """Internally we store the values for RGBA as int for PIXIJS compatibility"""
    _r = 0
    _g = 0
    _b = 0
    _a = 1
    """Externally the RGBA values behave like floats"""
    @property
    def red(self):
        return self._r / 255

    @red.setter
    def red(self, value):
        self._r = self._to_internal(value)

    @property
    def green(self):
        return self._g / 255

    @green.setter
    def green(self, value):
        self._g = self._to_internal(value)

    @property
    def blue(self):
        return self._b / 255

    @blue.setter
    def blue(self, value):
        self._b = self._to_internal(value)

    @property
    def alpha(self):
        return self._a / 255

    @alpha.setter
    def alpha(self, value):
        self._a = self._to_internal(value)

    """Additionally we added fields for setting hue, saturation and lightness"""
    @property
    def hue(self):
        return colorsys.rgb_to_hls(self.red, self.green, self.blue)[0]

    @hue.setter
    def hue(self, value):
        [h, l, s] = colorsys.rgb_to_hls(self.red, self.green, self.blue)
        h = value
        [self.red, self.green, self.blue] = colorsys.hls_to_rgb(h, l, s)

    @property
    def saturation(self):
        return colorsys.rgb_to_hls(self.red, self.green, self.blue)[2]

    @saturation.setter
    def saturation(self, value):
        [h, l, s] = colorsys.rgb_to_hls(self.red, self.green, self.blue)
        s = value
        [self.red, self.green, self.blue] = colorsys.hls_to_rgb(h, l, s)

    @property
    def lightness(self):
        return colorsys.rgb_to_hls(self.red, self.green, self.blue)[1]

    @lightness.setter
    def lightness(self, value):
        [h, l, s] = colorsys.rgb_to_hls(self.red, self.green, self.blue)
        l = value
        [self.red, self.green, self.blue] = colorsys.hls_to_rgb(h, l, s)

    # hsv is equal to hsb / brightness == value
    @property
    def brightness(self):
        return colorsys.rgb_to_hsv(self.red, self.green, self.blue)[2]

    @brightness.setter
    def brightness(self, value):
        [h, s, v] = colorsys.rgb_to_hsv(self.red, self.green, self.blue)
        v = value
        [self.red, self.green, self.blue] = colorsys.hsv_to_rgb(h, s, v)

    @property
    def value(self):
        return self.rgbToInt(self._r, self._g, self._b)

    """Initializer"""

    def __init__(self, r, g, b, a=1.0):
        self.red = r
        self.green = g
        self.blue = b
        self.alpha = a

    def __eq__(self, other):
        if type(other) == str:
            try:
                other = makeColor(other)
            except:
                return False
        elif type(other) != Color:
            return False
        return self.hex == other.hex

    def __str__(self) -> str:
        if (self.alpha != 1):
            alpha = f", alpha: {self.alpha}"
        else:
            alpha = ""
        return f"Color(red: {self.red}, green: {self.green}, blue: {self.blue}{alpha})"

    def _export_pixi(self):
        return [self.red, self.green, self.blue, self.alpha]

    @staticmethod
    def _to_internal(value):
        if type(value) == int or value > 1:
            value /= 255
        value = round(value * 255)
        return min(255, max(0, value))

    @property
    def hex(self):
        if self.alpha == 1:
            return "#{:02x}{:02x}{:02x}".format(self._r, self._g, self._b)
        else:
            return "#{:02x}{:02x}{:02x}{:02x}".format(self._r, self._g, self._b, self._a)

    @hex.setter
    def hex(self, value):
        hex_color = value.lstrip('#')
        if len(hex_color) in [3, 4]:
            hex_color = ''.join([char * 2 for char in hex_color])
        if len(hex_color) not in [6, 8]:
            raise ValueError(f"{value} is not a valid colorstring")
        if len(hex_color) == 8:
            self.alpha = int(hex_color[6:8], 16) / 255
        else:
            self.alpha = 1.0

        self.red = int(hex_color[0:2], 16) / 255
        self.green = int(hex_color[2:4], 16) / 255
        self.blue = int(hex_color[4:6], 16) / 255

    @property
    def colorstr(self):
        if self.alpha == 1:
            return hex_to_name(self.hex)
        else:
            return self.hex

    @colorstr.setter
    def colorstr(self, value):
        self.hex = name_to_hex(value)

    """
    Static Methods
    """
    @staticmethod
    def rgbToInt(r: int, g: int, b: int) -> int:
        return (r << 16) | (g << 8) | b

    @staticmethod
    def rgbToHex(r, g, b) -> str:
        return "{:02x}{:02x}{:02x}".format(r, g, b)

    @staticmethod
    def parseHex(hex: str) -> int:
        return int(hex, 16)

    @staticmethod
    def intToRGB(val: int) -> tuple[int, int, int]:
        r = (val >> 16) & 255
        g = (val >> 8) & 255
        b = val & 255
        return r, g, b


def makeColor(*args) -> Color:
    """
    Creates and returns a color.

    Supported color values build on top of
    [PIXI Color Sources](https://pixijs.download/release/docs/PIXI.html#ColorSource).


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
    if len(args) == 1 and type(args[0]) == Color:
        return args[0]

    # Parse arguments according to first parameter
    elif args[0] in ["rgb", "hsl", "hsb", "rainbow"]:
        if args[0] == "rainbow":
            if (len(args) == 3):
                a = args[2]
            else:
                a = 1.0
            r, g, b = colorsys.hls_to_rgb(args[1], 0.5, 1)
            return Color(r, g, b, a)
        else:
            if len(args) == 2:
                (val1, val2, val3) = args[1]
            elif len(args) == 4:
                val1, val2, val3 = args[1], args[2], args[3]
            if args[0] == "rgb":
                r, g, b = val1, val2, val3
            elif args[0] == "hsl":
                r, g, b = list(
                    map(float, colorsys.hls_to_rgb(val1, val3, val2)))
            elif args[0] == "hsb":
                r, g, b = list(
                    map(float, colorsys.hsv_to_rgb(val1, val2, val3)))
            return Color(r, g, b)

    # parse args according to length
    elif len(args) == 1:
        if type(args[0]) == int:
            return Color(*Color.intToRGB(args[0]))
        elif type(args[0]) == str:
            c = Color(0, 0, 0)
            c.colorstr = args[0]
            return c
        elif type(args[0]) in [tuple, list]:
            return makeColor(*args[0])
        else:
            raise TypeError(f"invalid argument(s) for 'makeColor()': {args}")
    elif len(args) == 2:
        if type(args[0]) in [tuple, list]:
            return makeColor(*args[0], args[1])
        elif type(args[0]) == int:
            return Color(*Color.intToRGB(args[0]), args[1])
        elif type(args[0]) == str:
            c = Color(0, 0, 0)
            c.colorstr = args[0]
            c.alpha = args[1]
            return c
        else:
            raise TypeError(f"invalid argument(s) for 'makeColor()': {args}")
    elif len(args) in [3, 4]:
        return Color(*args)
    else:
        raise TypeError(f"invalid argument(s) for 'makeColor()': {args}")
