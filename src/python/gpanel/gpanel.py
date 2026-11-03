"""
GPanel for WebTigerPython
Adapted from TigerJython GPanel module with a Canvas backend.
"""

from .gpanel_core import GPanel, Size, Font, EventTypes, ASYNCIO_SLEEP_TIME
from TigerPython import makeColor, Color, X11Color, NotImplementedError
import asyncio
import inspect
from time import sleep
import time
from runner import set_autorender, set_repaint, is_async, defaultrunner

# Global GPanel window. Is used in all GPanel functions.
# Should not be modified outside of this scope.
_p: GPanel | None = None
last_render_time = time.time()


class WindowNotInitialized(Exception):
    """
    Exception for when a GPanel function is executed
    while GPanel is not yet initialized.
    """

    pass


class IllegalNumberOfArguments(Exception):
    """
    Exception for cases where the wrong amount of arguments
    was passed to a function.
    """

    def __init__(self):
        super().__init__("Illegal number of arguments")


"""
##############################

CANVAS SETUP

##############################
"""


def resize(width, height=None):
    if height is None:
        height = width
    GPanel.CANVAS_WIDTH = width
    GPanel.CANVAS_HEIGHT = height


"""
##############################

INTERNAL VALIDATION

##############################
"""


def isGPanelValid():
    """
    Checks if GPanel is initialized
    """
    if _p is None:
        raise WindowNotInitialized(
            'Use "makeGPanel()" to create the graphics window before calling GPanel methods.'
        )


def __validateCoordinates(*coordinates):
    """
    Helper function which validates if each of
    the given arguments is a proper list/tuple
    of ints/floats.

    Throws a `ValueError` if not.

    Examples:
    - `__validateCoordinates([3, 1], [-1, 5])`
    - `__validateCoordinates(*[[3, 1], [-1, 5]])`
    """
    for i, coord in enumerate(coordinates):
        if (
            type(coord) not in [list, tuple]
            or len(coord) != 2
            or type(coord[0]) not in [int, float]
            or type(coord[1]) not in [int, float]
        ):
            raise ValueError(
                f"Coordinate {i+1} is invalid. Has to be a list/tuple of int/floats."
            )


def __validateNumbers(*numbers):
    """
    Helper function which validates if each of
    the given arguments is an int or float.

    Throws a `ValueError` if not.
    """
    for i, num in enumerate(numbers):
        if type(num) not in [int, float]:
            raise ValueError(
                f"Number {i+1} is invalid. Has to be int or float.")


def __validateFunction(func):
    """
    Helper function which validates if a given argument
    is a function (either synchronous or asynchronous).

    Throws a `ValueError` if not.
    """
    if not (inspect.isfunction(func) or inspect.iscoroutinefunction(func)):
        raise ValueError("Value is not a valid function")


def async_render(f):
    """
    Decorator to add around draw operations
    to ensure post-draw render operations are handled.
    This includes keeping a count of drawn graphics to
    flatten the canvas.
    """

    def _fn(*args, **kwargs):
        res = f(*args, **kwargs)
        if _p:
            _p.increase_object_count()
        return res

    async def _async_fn(*args, **kwargs):
        res = await is_async(f, *args, **kwargs)
        if _p:
            await _p.render()
        global last_render_time
        if (time.time() - last_render_time) > 0.05:
            last_render_time = time.time()
            await asyncio.sleep(ASYNCIO_SLEEP_TIME)
        return res

    if inspect.iscoroutinefunction(f):
        return _async_fn
    else:
        _fn.__async_version__ = _async_fn
        return _fn


"""
##############################

GENERAL

##############################
"""


@async_render
async def makeGPanel(*args, **kwargs):
    """
    Constructs a GPanel in the browser canvas.

    GPanel can be initialized in multiple ways:
    - No arguments: Initialized with the x/y range (0..1, 0..1)
    - `Size` object: Initialized with given canvas size and x/y range (0..width, 0..height)
        - Example: `makeGPanel(Size(300, 200))`
    - `xmin`, `xmax`, `ymin`, `ymax`: Initialized with the x/y range (xmin..xmax, ymin..ymax)
        - Example: `makeGPanel(-10, 10, -10, 10)`

    Event callbacks can be passed as keyworded arguments. For example:
    `makeGPanel(-5, 5, -100, 10, mouseClicked=callback)`

    Valid callbacks:
    - `mousePressed`: Takes 0 or 2 arguments (x, y)
    - `mouseReleased`: Takes 0 or 2 arguments (x, y)
    - `mouseClicked`: Takes 0 or 2 arguments (x, y)
    - `mouseSingleClicked` (same as `mouseClicked`): Takes 0 or 2 arguments (x, y)
    - `mouseDragged`: Takes 0 or 2 arguments (x, y)
    - `mouseMoved`: Takes 0 or 2 arguments (x, y)
    - `mouseEntered`: Takes 0 or 2 arguments (x, y)
    - `mouseExited`: Takes 0 or 2 arguments (x, y)
    - `mouseDoubleClicked`: Takes 0 or 2 arguments (x, y)
    - `keyPressed`: Takes 0 or 1 argument (key)
    - `keyReleased`: Takes 0 or 1 argument (key)

    The `(x,y)` coordinates are float values of where the mouse was in GPanel coordinates. The `key`
    argument is the key that was pressed as a string.

    If GPanel seems to start lagging quite quickly, one can additionally add a lower
    `graphicsLimit` (defaults to 100). This can be added with `makeGPanel(..., graphicsLimit=100)`.
    Reducing this value results in GPanel flattening the image more often.
    """
    global _p
    if len(args) == 0:
        _p = GPanel(**kwargs)
    elif len(args) == 1 and type(args[0]) == Size:
        _p = GPanel(args[0], **kwargs)
    elif len(args) == 4:
        __validateNumbers(*args)
        _p = GPanel(*args, **kwargs)
    else:
        raise IllegalNumberOfArguments()
    await _p.setup()
    return _p


'''
# Event decorators
# Write a decorator before a function and it will be called every time said event occurs

e.g.
@mouseClicked
def test(x,y):
    print(x)
'''


def mouseClicked(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.click, func)
    return func


def mouseSingleClicked(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.click, func)
    return func


def mouseDoubleClicked(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.dblclick, func)
    return func


def mousePressed(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.mousedown, func)
    return func


def mouseReleased(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.mouseup, func)
    return func


def mouseDragged(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.drag, func)
    return func


def mouseMoved(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.mousemove, func)
    return func


def mouseEntered(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.mousemove, func)
    return func


def mouseExited(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.mouseleave, func)
    return func


def keyPressed(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.keydown, func)
    return func


def keyReleased(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.keyup, func)
    return func


def keyCodePressed(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.keydown, func, code=True)
    return func


def keyCodeReleased(func):
    isGPanelValid()
    if inspect.iscoroutinefunction(func):
        _p.addEvent(EventTypes.keyup, func, code=True)
    return func


def getScreenWidth():
    """
    Gets the current screen width in pixels.
    """
    isGPanelValid()
    return _p.winWidth


def getScreenHeight():
    """
    Gets the current screen height in pixels.
    """
    isGPanelValid()
    return _p.winHeight


def window(xmin, xmax, ymin, ymax):
    """
    Modifies the existing coordinate-system by adjusting the
    scale used for new drawings. Pre-existing drawings will not be updated. Flipping `ymin` and `ymax`
    so that `ymin > ymax` flips the point of orign to be in the top left instead of bottom left of the canvas.
    """
    isGPanelValid()
    _p.window(xmin, xmax, ymin, ymax)


def windowSize(x, y):
    '''
    changes the size of the gpanel canvas
    '''
    isGPanelValid()
    _p.windowSize(x, y)


@async_render
async def flattenGraphics():
    """
    Optimizes the currently drawn graphics by flattening them into a single sprite.
    Is executed automatically, but can be executed manually if required for testing
    or performance purposes.
    """
    isGPanelValid()
    _p.flatten()


@async_render
def drawGrid(*args):
    """
    Draws grid lines on the canvas.

    - `drawGrid(x1, x2, y1, y2)`: Draws grid in area (x1..x2, y1..y2) with 10 cells in x- and y-direction
    - `drawGrid(x1, x2, y1, y2, color)`: Same, but in the given color. Color should be a x11 color code, a hexadecimal or a Color object.
    - `drawGrid(x1, x2, y1, y2, xCells, yCells)`: Draws grid in area (x1..x2, y1..y2) with xCells cells in x-direction and yCells in y-direction.
    - `drawGrid(x1, x2, y1, y2, xCells, yCells, color)`: Same, but in the given color.
    """
    isGPanelValid()
    if len(args) == 2:
        __validateNumbers(*args)
        _p.drawGrid(args[0], args[1], 10, 10, 10, 10)
    elif len(args) == 3:
        __validateNumbers(*args[:2])
        color = args[2] if type(args[2]) == Color else makeColor(args[2])
        _p.drawGrid(args[0], args[1], 10, 10, 10, 10, color)
    elif len(args) == 4:
        __validateNumbers(*args)
        _p.drawGrid(args[0], args[1], args[2], args[3], 10, 10)
    elif len(args) == 5:
        __validateNumbers(*args[:4])
        color = args[4] if type(args[4]) == Color else makeColor(args[4])
        _p.drawGrid(args[0], args[1], args[2], args[3], 10, 10, color)
    elif len(args) == 6:
        __validateNumbers(*args)
        _p.drawGrid(args[0], args[1], args[2], args[3], args[4], args[5])
    elif len(args) == 7:
        __validateNumbers(*args[:6])
        color = args[6] if type(args[6]) == Color else makeColor(args[6])
        _p.drawGrid(args[0], args[1], args[2],
                    args[3], args[4], args[5], color)
    else:
        raise IllegalNumberOfArguments()


@async_render
def drawPanelGrid(p: GPanel, *args):
    if p is None:
        raise AttributeError("GPanel reference is None")

    global _p
    old_p = _p
    try:
        _p = p
        drawGrid(*args)
    finally:
        _p = old_p


async def delay(time):
    """
    Stops the program execution for `time` milliseconds.
    """
    if time < 0:
        raise ValueError("delay can only be used with positive numbers")
    await asyncio.sleep(time / 1000)


@async_render
def clear():
    """
    Clears the screen, resets the background color, and
    moves the cursor back to (0,0).
    """
    isGPanelValid()
    erase()
    _p.move(0, 0)


@async_render
def erase():
    """
    Clears the screen and resets the background color. Does not
    reset the cursor. Use `clear` for that.
    """
    isGPanelValid()
    _p.erase()


"""
##############################

DRAWING

##############################
"""


def lineWidth(width: int | float):
    """
    Sets the current pen size (width) (>=1). Returns the previous pen size.
    `lineWidth()` and `setPenSize()` are aliases.
    """
    isGPanelValid()
    return _p.setLineWidth(width)


# Alias
setPenSize = lineWidth


def bgColor(*args):
    """
    Sets the background color of the canvas.

    Valid inputs include any valid `value` input for the `makeColor` function plus
    `Color` objects created from `makeColor`.
    """
    isGPanelValid()
    if len(args) == 1 and isinstance(args[0], Color):
        return _p.setBgColor(args[0])
    elif len(args) == 1:
        return _p.setBgColor(makeColor(args[0]))
    elif len(args) == 2 and type(args[1]) in [float]:
        return _p.setBgColor(makeColor(args[0], args[1]))
    elif len(args) == 3 or len(args) == 4:
        return _p.setBgColor(makeColor(args))


setBgColor = bgColor


def setColor(*args):
    """
    Sets the color used for drawing lines and filling shapes.

    Valid inputs include any valid `value` input for the `makeColor` function plus
    `Color` objects created from `makeColor`.
    """
    isGPanelValid()
    _p.setColor(*args)


def move(*args):
    """
    Sets the current graph cursor position to given
    user coordinates (without drawing anything).

    Accepted parameters:
    - `x, y`
    - `[x, y]` / `(x, y)`
    - `complex(x, y)`
    `move()` and `pos()` are aliases.
    """
    isGPanelValid()
    if len(args) == 1 and type(args[0]) in [list, tuple] and len(args[0]) == 2:
        __validateNumbers(*args[0])
        _p.move(args[0][0], args[0][1])
    elif len(args) == 1 and type(args[0]) == complex:
        _p.move(args[0].real, args[0].imag)
    elif len(args) == 2:
        __validateNumbers(*args)
        _p.move(args[0], args[1])
    else:
        raise IllegalNumberOfArguments()


# Alias
pos = move


def getPosX():
    """
    Gets the x coordinate of the cursor.
    """
    isGPanelValid()
    return _p.x


def getPosY():
    """
    Gets the y coordinate of the cursor.
    """
    isGPanelValid()
    return _p.y


def getPos():
    """
    Gets the (x, y) coordinates of the cursor as a tuple.
    """
    isGPanelValid()
    return (_p.x, _p.y)


@async_render
def draw(*args):
    """
    Draws a line to the given point and moves the cursor to the point.

    Parameters:
    - `x, y` or `(x, y)` or `[x, y]` or `complex(x, y)`:
    Draws line and moves to coordinates (x, y).
    - `[[x1, y1], ..., [xn, yn]]`: Draws multiple lines from one coordinate to the next.
    Cursor ends on (xn, yn).
    """
    isGPanelValid()
    # [[1, 2], [2, 2], [5, 5]]
    if (
        len(args) == 1
        and type(args[0]) in [list, tuple]
        and type(args[0][0]) in [list, tuple]
    ):
        for coords in args[0]:
            __validateNumbers(*coords)
            if len(coords) != 2:
                raise ValueError("Exactly two coordinates are required")
            _p.draw(coords[0], coords[1])
    # [1, 2]
    elif len(args) == 1 and type(args[0]) in [list, tuple]:
        __validateNumbers(*args[0])
        if len(args[0]) != 2:
            raise ValueError("Exactly two coordinates are required")
        _p.draw(args[0][0], args[0][1])
    # 1, 2
    elif len(args) == 2:
        __validateNumbers(*args)
        _p.draw(args[0], args[1])
    elif len(args) == 1 and type(args[0]) == complex:
        _p.draw(args[0].real, args[0].imag)
    else:
        raise IllegalNumberOfArguments()


@async_render
def line(*args):
    """
    Draws a line from (x1, y1) to (x2, y2) without adjusting the cursor.

    Accepted parameters:
    - `x1, y1, x2, y2`
    - `[x1, y1], [x2, y2]`
    - `complex(x1, y1), complex(x2, y2)`
    """
    isGPanelValid()
    if len(args) == 2:
        if type(args[0]) == complex and type(args[1]) == complex:
            _p.line(args[0].real, args[0].imag, args[1].real, args[1].imag)
        else:
            __validateCoordinates(*args)
            _p.line(args[0][0], args[0][1], args[1][0], args[1][1])
    elif len(args) == 4:
        __validateNumbers(*args)
        _p.line(*args)
    else:
        raise IllegalNumberOfArguments()


@async_render
def circle(radius):
    """
    Draws a circle outline at the current position with
    the given radius.
    """
    isGPanelValid()
    _p.circle(radius)


@async_render
def fillCircle(radius):
    """
    Draws a filled circle at the current position with
    the given radius.
    """
    isGPanelValid()
    _p.circle(radius, True)


@async_render
def ellipse(a, b):
    """
    Draws an ellipse outline with the given semi-major length
    (a = width / 2) and semi-minor axis (b = height / 2).
    """
    isGPanelValid()
    _p.ellipse(a, b)


@async_render
def fillEllipse(a, b):
    """
    Draws a filled ellipse with the given semi-major length
    (a = width / 2) and semi-minor axis (b = height / 2).
    """
    isGPanelValid()
    _p.ellipse(a, b, True)


@async_render
def rectangle(*args, fill=False):
    """
    Draws a rectangle outline.

    Parameters:
    - `w, h`: Draws a rectangle with the width `w`, height `h` and the center
    point on the cursor.
    - `x1, y1, x2, y2` or `[x1, y1], [x2, y2]` or `complex(x1, y1), complex(x2, y2)`:
    Draws a rectangle from the corner (x1, y1) to (x2, y2).
    """
    isGPanelValid()
    if (
        len(args) == 2
        and type(args[0]) in [int, float]
        and type(args[1]) in [int, float]
    ):
        # Calculate the top-left corner coordinates
        x1 = _p.x - args[0] / 2
        y1 = _p.y - args[1] / 2
        _p.rectangle(x1, y1, args[0], args[1], fill)
    elif (
        len(args) == 2
        and type(args[0]) in [list, tuple]
        and type(args[1]) in [list, tuple]
    ):
        __validateCoordinates(*args)
        x1, y1 = args[0]
        x2, y2 = args[1]
        if x1 > x2:
            x1, x2 = x2, x1
        if y1 > y2:
            y1, y2 = y2, y1
        width = x2 - x1
        height = y2 - y1
        _p.rectangle(x1, y1, width, height, fill)
    elif len(args) == 2 and type(args[0]) == complex and type(args[1]) == complex:
        width = args[1].real - args[0].real
        height = args[1].imag - args[0].imag
        _p.rectangle(args[0].real, args[0].imag, width, height, fill)
    elif len(args) == 4:
        __validateNumbers(*args)
        x1, y1, x2, y2 = args
        if x1 > x2:
            x1, x2 = x2, x1
        if y1 > y2:
            y1, y2 = y2, y1
        width = x2 - x1
        height = y2 - y1
        _p.rectangle(x1, y1, width, height, fill)
    else:
        raise IllegalNumberOfArguments()


@async_render
def fillRectangle(*args):
    """
    Draws a filled rectangle.

    Parameters:
    - `w, h`: Draws a rectangle with the width `w` and height `h` and the center
    point on the cursor.
    - `x1, y1, x2, y2` or `[x1, y1], [x2, y2]` or `complex(x1, y1), complex(x2, y2)`:
    Draws a rectangle from the corner (x1, y1) to (x2, y2).
    """
    rectangle(*args, fill=True)


@async_render
def arc(radius, startAngle, extendAngle):
    """
    Draws an arc outline around a `radius` wide circle
    from the given `startAngle` to the `extendAngle`.
    The angle is in degrees. The start (0) is to the east. Positive
    is counterclockwise.

    `arc(0.5, 0, 360)` is equivalent to `circle(0.5)`.
    """
    isGPanelValid()
    _p.arc(radius, startAngle, extendAngle)


@async_render
def fillArc(radius, startAngle, extendAngle):
    """
    Draws a filled arc around a `radius` wide circle
    from the given `startAngle` to the `extendAngle`.
    The angle is in degrees. The start (0) is to the east. Positive
    is counterclockwise.

    `fillArc(0.5, 0, 360)` is equivalent to `fillCircle(0.5)`.
    """
    isGPanelValid()
    _p.arc(radius, startAngle, extendAngle, fill=True)


@async_render
def polygon(*args, fill=False):
    """
    Draws a polygon outline with each coordinates being
    a vertex.

    Accepted parameters:
    - `[[x1, y1], ..., [xn, yn]]`
    - `[complex(x1, y1), ..., (complex(xn, yn))]`
    - `[[x1, ..., xn], [y1, ..., yn]]`
    """
    isGPanelValid()
    if len(args) == 1 and type(args[0]) in [tuple, list] and len(args[0]) >= 0:
        if type(args[0][0]) in [tuple, list]:
            __validateCoordinates(*args[0])
            _p.polygon(args[0], fill)
        elif type(args[0][0]) == complex:
            coords = []
            for c in args[0]:
                if type(c) == complex:
                    coords.append([c.real, c.real])
                else:
                    raise ValueError(
                        "Can't mix complex and non-complex coordinates.")
        else:
            raise IllegalNumberOfArguments()
    elif (
        len(args) == 2
        and type(args[0]) in [tuple, list]
        and type(args[1]) in [tuple, list]
    ):
        __validateNumbers(args[0])
        __validateNumbers(args[1])
        if len(args[0]) != len(args[1]):
            raise ValueError(
                "x and y lists don't have the same amount of elements.")
        _p.polygon(list(zip(args[0], args[1])), fill)
    else:
        raise IllegalNumberOfArguments()


def fillPolygon(*args):
    """
    Draws a filled polygon with each coordinates being
    a vertex.

    Accepted parameters:
    - `[[x1, y1], ..., [xn, yn]]`
    - `[complex(x1, y1), ..., (complex(xn, yn))]`
    - `[[x1, ..., xn], [y1, ..., yn]]`
    """
    polygon(*args, fill=True)


@async_render
def quadraticBezier(*args):
    """
    Draws a quadratic bezier line with the start point (x1, y1),
    control point (xc, yc), and end point (x2, y2).

    Accepted parameters:
    - `x1, y1, xc, yc, y2, x2`
    - `[x1, y1], [xc, yc], [y2, x2]`
    - `complex(x1, y1), complex(xc, yc), complex(y2, x2)`
    """
    isGPanelValid()
    if len(args) == 3:
        if type(args[0]) in [list, tuple]:
            __validateCoordinates(args)
            coords = []
            for c in args:
                coords.append(c[0])
                coords.append(c[1])
            _p.quadraticBezier(*coords)
        elif type(args[0]) == complex:
            coords = []
            for c in args:
                if type(c) != complex:
                    raise ValueError(
                        "Can't mix complex and non-complex coordinates.")
                coords.append(c.real)
                coords.append(c.imag)
            _p.quadraticBezier(*coords)
        else:
            IllegalNumberOfArguments()
    elif len(args) == 6:
        _p.quadraticBezier(*args)
    else:
        IllegalNumberOfArguments()


@async_render
def cubicBezier(*args):
    """
    Draws a cubic bezier line with the start point (x1, y1),
    control points (xc1, yc1) and (xc2, yc2), and end point (x2, y2).

    Accepted parameters:
    - `x1, y1, xc1, yc1, xc2, yc2, y2, x2`
    - `[x1, y1], [xc1, yc1], [xc2, yc2], [y2, x2]`
    - `complex(x1, y1), complex(xc1, yc1), complex(xc2, yc2), complex(y2, x2)`
    """
    isGPanelValid()
    if len(args) == 4:
        if type(args[0]) in [list, tuple]:
            __validateCoordinates(args)
            coords = []
            for c in args:
                coords.append(c[0])
                coords.append(c[1])
            _p.cubicBezier(*coords)
        elif type(args[0]) == complex:
            coords = []
            for c in args:
                if type(c) != complex:
                    raise ValueError(
                        "Can't mix complex and non-complex coordinates.")
                coords.append(c.real)
                coords.append(c.imag)
            _p.cubicBezier(*coords)
        else:
            IllegalNumberOfArguments()
    elif len(args) == 8:
        _p.cubicBezier(*args)
    else:
        IllegalNumberOfArguments()


@async_render
def triangle(*args, fill=False):
    """
    Draws a triangle outline with the given three points
    (x1, y1), (x2, y2), (x3, y3).

    Accepted parameters:
    - `x1, y1, x2, y2, x3, y3`
    - `[x1, y1], [x2, y2], [x3, y3]`
    - `complex(x1, y1), complex(x2, y2), complex(x3, y3)`
    """
    if len(args) == 3:
        polygon(args, fill=fill)
    elif len(args) == 6:
        polygon(
            [[args[0], args[1]], [args[2], args[3]], [args[4], args[5]]], fill=fill
        )
    else:
        IllegalNumberOfArguments()


def fillTriangle(*args):
    """
    Draws a filled triangle with the given three points
    (x1, y1), (x2, y2), (x3, y3).

    Accepted parameters:
    - `x1, y1, x2, y2, x3, y3`
    - `[x1, y1], [x2, y2], [x3, y3]`
    - `complex(x1, y1), complex(x2, y2), complex(x3, y3)`
    """
    triangle(*args, fill=True)


@async_render
def point(*args):
    """
    Draws a single pixel at the given coordinates (x, y).

    Accepted parameters:
    - `x, y`
    - `[x, y]`
    - `(x, y)`
    - `complex(x, y)`
    """
    isGPanelValid()
    if len(args) == 1 and type(args[0]) in [tuple, list]:
        __validateCoordinates(args[0])
        _p.point(args[0][0], args[0][1])
    elif len(args) == 1 and type(args[0]) == complex:
        _p.point(args[0].real, args[0].imag)
    elif len(args) == 2:
        __validateNumbers(*args)
        _p.point(args[0], args[1])
    else:
        IllegalNumberOfArguments()


@async_render
def fill(*args):
    """
    Performs flood fill on a given coordinates (x, y).

    Coordinates can be given as `x, y`, `(x, y)`, `[x, y]`,
    `complex(x, y)`.

    Parameters:
    - `Coordinates, color`: Replaces all touching pixels that are the same
    color as the starting pixel with the given `color`.
    - `Coordinates, colorToReplace, color`: Replaces all touching pixels
    that are the same color as `colorToReplace` with `color`. If the given
    coordinates `(x, y)` are not `colorToReplace`, nothing happens.
    """
    isGPanelValid()
    if (len(args) == 2 or len(args) == 3) and type(args[0]) in [tuple, list]:
        __validateCoordinates(args[0])
        if len(args) == 2:
            color = args[1] if type(args[1]) == Color else makeColor(args[1])
            _p.fill(args[0][0], args[0][1], color)
        else:
            colorToReplace = args[1] if type(
                args[1]) == Color else makeColor(args[1])
            color = args[2] if type(args[2]) == Color else makeColor(args[2])
            _p.fill(args[0][0], args[0][1], color, colorToReplace)
    elif (len(args) == 2 or len(args) == 3) and type(args[0]) == complex:
        if len(args) == 2:
            color = args[1] if type(args[1]) == Color else makeColor(args[1])
            _p.fill(args[0].real, args[0].imag, color)
        else:
            colorToReplace = args[1] if type(
                args[1]) == Color else makeColor(args[1])
            color = args[2] if type(args[2]) == Color else makeColor(args[2])
            _p.fill(args[0].real, args[0].imag, color, colorToReplace)
    elif len(args) == 3:
        __validateNumbers(args[0], args[1])
        color = args[2] if type(args[2]) == Color else makeColor(args[2])
        _p.fill(args[0], args[1], color)
    elif len(args) == 4:
        __validateNumbers(args[0], args[1])
        colorToReplace = args[2] if type(
            args[2]) == Color else makeColor(args[2])
        color = args[3] if type(args[3]) == Color else makeColor(args[3])
        _p.fill(args[0], args[1], color, colorToReplace)
    else:
        raise IllegalNumberOfArguments()


def getPixelColor(*args):
    """
    Returns the `Color` object for the given coordinates (x, y).

    Accepted parameters:
    - `x, y`
    - `(x, y)`
    - `[x, y]`
    - `complex(x, y)`
    """
    isGPanelValid()
    if len(args) == 1 and type(args[0]) in [tuple, list]:
        __validateCoordinates(args[0])
        return makeColor(_p.getPixel(args[0][0], args[0][1]))
    elif len(args) == 1 and type(args[0]) == complex:
        return makeColor(_p.getPixel(args[0].real, args[0].imag))
    elif len(args) == 2:
        __validateNumbers(*args)
        return makeColor(_p.getPixel(args[0], args[1]))
    else:
        raise IllegalNumberOfArguments()


def getPixelColorStr(*args):
    return (getPixelColor(*args)).colorstr


"""
##############################

TEXT

##############################
"""


def makeFont(name="Arial", style=0, size=12):
    """
    Creates and returns a `Font` object.

    Parameters (all optional):
    - `name`: A string value of the font name. Needs to be a
    font available in your browser. Defaults to `"Arial"`.
    - `style`: The specific style (bold, italic) the font
    should have. Accepted combinations are `Font.PLAIN`,
    `Font.BOLD`, `Font.ITALIC`, or `Font.BOLD + Font.ITALIC`.
    Defaults to `Font.PLAIN`.
    - `size`: The size of the text as an integer. Defaults to `12`.
    """
    return Font(name, style, size)


@async_render
def text(*args):
    """
    Draws text at the given coordinates, color and style.

    Coordinates can be given as `x, y`, `(x, y)`, `[x, y]`,
    `complex(x, y)`.

    Parameters:
    - `text`: Text is drawn at the current cursor position.
    - `Coordinate, text`: Text is drawn at (x, y).
    - `Coordinate, text, font, textColor, backgroundColor`:
    Text is drawn at (x, y) with the given `Font` (read `makeFont`),
    textColor and backgroundColor (read `makeColor` and `setColor`)
    """
    isGPanelValid()
    if len(args) == 1:
        _p.text(_p.x, _p.y, str(args[0]))
    elif len(args) == 2 and type(args[0]) == complex:
        _p.text(args[0].real, args[0].imag, str(args[1]))
    elif len(args) == 2 and type(args[0]) in [tuple, list]:
        __validateNumbers(*args[0])
        _p.text(args[0][0], args[0][1], str(args[1]))
    elif len(args) == 3:
        __validateNumbers(args[0], args[1])
        _p.text(args[0], args[1], str(args[2]))
    elif len(args) == 5:
        x, y = 0, 0
        if type(args[0]) == complex:
            x = args[0].real
            y = args[0].imag
        elif type(args[0]) in [tuple, list] and len(args[0]) == 2:
            __validateNumbers(*args[0])
            x, y = args[0]
        else:
            IllegalNumberOfArguments()
        textFont = args[2]
        if type(textFont) != Font:
            raise ValueError("Invalid font type. Needs to be of type 'Font'")
        textColor = args[3] if type(args[3]) == Color else makeColor(args[3])
        backgroundColor = args[4] if type(
            args[4]) == Color else makeColor(args[4])
        _p.text(
            x,
            y,
            str(args[1]),
            font=textFont,
            textColor=textColor,
            backgroundColor=backgroundColor,
        )
    elif len(args) == 6:
        __validateNumbers(args[0], args[1])
        x = args[0]
        y = args[1]
        textFont = args[3]
        if type(textFont) != Font:
            raise ValueError("Invalid font type. Needs to be of type 'Font'")
        textColor = args[4] if type(args[4]) == Color else makeColor(args[4])
        backgroundColor = args[5] if type(
            args[5]) == Color else makeColor(args[5])
        _p.text(
            x,
            y,
            str(args[2]),
            font=textFont,
            textColor=textColor,
            backgroundColor=backgroundColor,
        )
    else:
        raise IllegalNumberOfArguments()


"""
##############################

CALLBACKS

##############################
"""


def addKeyPressListener(cb):
    """
    Adds the given function as a callback
    to key-press (key-down) events.

    Callback can take 0 arguments or 1 string
    argument to receive the pressed key.
    """
    isGPanelValid()
    __validateFunction(cb)
    _p.addEvent(EventTypes.keydown, cb)


def addKeyReleaseListener(cb):
    """
    Adds the given function as a callback
    to key-release (key-up) events.

    Callback can take 0 arguments or 1 string
    argument to receive the pressed key.
    """
    isGPanelValid()
    __validateFunction(cb)
    _p.addEvent(EventTypes.keyup, cb)


def addMouseDragListener(cb):
    """
    Adds the given function as a callback
    to mouse-drag events.

    Callback can take 0 arguments or 2 float
    arguments to receive the GPanel coordinates of
    the mouse.
    """
    isGPanelValid()
    __validateFunction(cb)
    _p.addEvent(EventTypes.drag, cb)


def addMousePressListener(cb):
    """
    Adds the given function as a callback
    to mouse-press (mouse-down) events.

    Callback can take 0 arguments or 2 float
    arguments to receive the GPanel coordinates of
    the mouse.
    """
    isGPanelValid()
    __validateFunction(cb)
    _p.addEvent(EventTypes.mousedown, cb)


def addMouseReleaseListener(cb):
    """
    Adds the given function as a callback
    to mouse-release (mouse-up) events.

    Callback can take 0 arguments or 2 float
    arguments to receive the GPanel coordinates of
    the mouse.
    """
    isGPanelValid()
    __validateFunction(cb)
    _p.addEvent(EventTypes.mouseup, cb)


def addMouseClickListener(cb):
    """
    Adds the given function as a callback
    to mouse-click events.

    Callback can take 0 arguments or 2 float
    arguments to receive the GPanel coordinates of
    the mouse.
    """
    isGPanelValid()
    __validateFunction(cb)
    _p.addEvent(EventTypes.click, cb)


def addMouseDoubleClickListener(cb):
    """
    Adds the given function as a callback
    to mouse-double-click events.

    Callback can take 0 arguments or 2 float
    arguments to receive the GPanel coordinates of
    the mouse.
    """
    isGPanelValid()
    __validateFunction(cb)
    _p.addEvent(EventTypes.dblclick, cb)


def addMouseMoveListener(cb):
    """
    Adds the given function as a callback
    to mouse-move events.

    Callback can take 0 arguments or 2 float
    arguments to receive the GPanel coordinates of
    the mouse.
    """
    isGPanelValid()
    __validateFunction(cb)
    _p.addEvent(EventTypes.mousemove, cb)


def addMouseEnterListener(cb):
    """
    Adds the given function as a callback
    to when the mouse enters the canvas.

    Callback can take 0 arguments or 2 float
    arguments to receive the GPanel coordinates of
    the mouse.
    """
    isGPanelValid()
    __validateFunction(cb)
    _p.addEvent(EventTypes.mouseenter, cb)


def addMouseExitListener(cb):
    """
    Adds the given function as a callback
    to when the mouse leaves the canvas.

    Callback can take 0 arguments or 2 float
    arguments to receive the GPanel coordinates of
    the mouse.
    """
    isGPanelValid()
    __validateFunction(cb)
    _p.addEvent(EventTypes.mouseleave, cb)


"""
##############################

KEYBOARD

##############################
"""


def isKeyPressed(key: str):
    """
    Returns if a given key is currently pressed.

    The given parameter `keycode` can be of type string
    to depict a specific key or an int to depict the code value
    of a character.
    """
    isGPanelValid()
    return _p.isKeyPressed(key)


def isKeyCodePressed(keycode: int):
    """
    Returns if a given key is currently pressed.

    The given parameter `keycode` can be of type string
    to depict a specific key or an int to depict the code value
    of a character.
    """
    isGPanelValid()
    return _p.isKeyCodePressed(keycode)


async def getKey():
    """
    Returns the key of the last pressed key as a string.
    Returns "" if no key has been pressed yet or an illegal
    key is entered.

    A single key can only be fetched once:
    ```
    getKey()
    getKey()
    ```
    The second call will result in `""` if no key
    was pressed between the two function calls.
    """
    isGPanelValid()
    return await _p.getKey()


async def getKeyCode():
    """
    Returns the key code of the last pressed key as an int.
    Returns `0` if no key has been pressed yet.

    A single key can only be fetched once:
    ```
    getKeyCode()
    getKeyCode()
    ```
    The second call will result in `0` if no key
    was pressed between the two function calls.
    """
    return await _p.getKeyCode()


async def getKeyWait():
    """
    Waits until a key is pressed and returns
    the corresponding key.
    """
    isGPanelValid()
    return await _p.getKeyWait()


async def getKeyCodeWait():
    """
    Waits until a key is pressed and returns
    the corresponding key code.
    """
    isGPanelValid()
    return await _p.getKeyCodeWait()


def isLeftMouseButton():
    return _p.isLeftMouseButton()


def isRightMouseButton():
    return _p.isRightMouseButton()


def kbhit():
    """
    Returns a boolean whether `getKey()` or `getKeyCode()`
    will return a key.
    """
    isGPanelValid()
    return _p.lastPressed is not None


def title(title: str):
    """
    Sets the title of the GPanel window to the given string.
    """
    isGPanelValid()
    return _p.title(title)


async def mainloop():
    from .gpanel_core import active_proxies, error_list
    from runner.async_parser import stop_requested
    from time import sleep
    # 3 functions needed for checking if it is dragging (mousedown, mouseup) and one for logging Keys (keydown)
    # if no additionaly callbacks have been registrated, the program can end.
    while len(active_proxies) > 3:
        # Stop was relying entirely on the blocking sleep() below being
        # interrupted. For gpanel programs it never is: the code is asyncified,
        # and runner.py installs a SIGINT handler for those that swallows the
        # signal and only records the request (see request_stop). Nothing here
        # looked at that, so a program idling on events could not be stopped -
        # it ran on until the tab was closed.
        if stop_requested():
            raise KeyboardInterrupt
        await asyncio.sleep(ASYNCIO_SLEEP_TIME)
        # This is needed to make the program cancellable
        sleep(0.01)
        if len(error_list) > 0:
            raise error_list[-1]


def enableRepaint(val: bool):
    set_autorender(val)


def repaint():
    set_repaint(True)


def quit():
    GPanel.clearProxies()
    global _p
    _p = None
    set_autorender(True)


def dispose():
    _p.dispose()


def isDisposed():
    return _p.isDisposedBool


def addStatusBar(height: int):
    """
    adds a status bar at the bottom of the window with given height (in pixels)
    """
    isGPanelValid()
    _p.addStatusBar(height)


def setStatusText(text: str, font=None, color=None):
    """
    displays text in the status bar with given font and color (old text is erased)
    """
    isGPanelValid()
    _p.setStatusText(text)


def windowPosition(ulx: int, uly: int):
    """
    sets screen position (in pixels)
    """
    isGPanelValid()
    raise NotImplementedError("windowPosition() is not implemented in WebTigerPython")

@async_render
def image(path: str, x: int, y: int):
    isGPanelValid()
    _p.image(path, x, y)

def getImage(path: str):
    isGPanelValid()
    return _p.getImage(path)


def toWindowX(pixelX):
    isGPanelValid()
    return _p.toWindowX(pixelX)


def toWindowY(pixelY):
    isGPanelValid()
    return _p.toWindowY(pixelY)


def toWindowWidth(pixelWidth):
    isGPanelValid()
    return _p.toWindowWidth(pixelWidth)


def toWindowHeight(pixelHeight):
    isGPanelValid()
    return _p.toWindowHeight(pixelHeight)


def toUserX(userX):
    isGPanelValid()
    return _p.toUserX(userX)


def toUserY(userY):
    isGPanelValid()
    return _p.toUserY(userY)


def toUserWidth(userWidth):
    isGPanelValid()
    return _p.toUserWidth(userWidth)


def toUserHeight(userHeight):
    isGPanelValid()
    return _p.toUserHeight(userHeight)
