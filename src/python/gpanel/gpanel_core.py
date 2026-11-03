import asyncio
import inspect
import math
from enum import Enum
from time import sleep
from typing import Callable

import gpanel_js
import js
import PIXI
from js import Uint8Array
from pyodide.ffi import create_proxy
from runner import is_async
from runner.runner import defaultrunner
from TigerPython import Color, NotImplementedError, makeColor

ASYNCIO_SLEEP_TIME = 1e-3


class Size:
    def __init__(self, width, height):
        self.width = width
        self.height = height


class Font:
    PLAIN = 0
    BOLD = 1
    ITALIC = 2

    def __init__(self, name="Arial", style=0, size=12):
        self.fontSize = size
        self.fontWeight = "normal"
        self.fontFamily = name
        self.fontStyle = "normal"
        if Font.BOLD & style:
            self.fontWeight = "bold"
        if Font.ITALIC & style:
            self.fontStyle = "italic"

    def getPixiStyle(self, color=makeColor(0x0)):
        return PIXI.TextStyle.new(
            fill=color.value,
            fontFamily=self.fontFamily,
            fontSize=self.fontSize,
            fontStyle=self.fontStyle,
            fontWeight=self.fontWeight,
        )


class EventTypes(Enum):
    """
    The enum values have to match up with the events listened for
    in the `injectStore` function in `gpanel.ts`.
    """

    keydown = "keydown"
    keyup = "keyup"
    mousedown = "pointerdown"
    mouseup = "pointerup"
    click = "click"
    dblclick = "dblclick"
    mousemove = "pointermove"
    mouseenter = "pointerleave"
    mouseleave = "pointerenter"
    drag = "drag"
    contextmenu = "contextmenu"


# Contains the (target, dom_type, proxy) triples for active event listeners.
# Persisted across runs so the proxies can be removed + destroyed cleanly.
active_proxies = []
error_list = []


# Physical-key `event.code` → legacy `keyCode` mapping. Kept identical to
# the TS `codeToKeyCodeMapping` in `src/keyBoardState.ts`; gpanel handlers
# expect these numeric values regardless of the running browser.
_KEYCODE_MAP = gpanel_js.codeToKeyCodeMapping.to_py()

_KEYBOARD_TYPES = {"keydown", "keyup"}


class GPanel:
    # None until either gpanel.resize(...) sets them explicitly or __init__
    # pulls the size from the host canvas exposed by the DOM shim.
    CANVAS_WIDTH = None
    CANVAS_HEIGHT = None
    IMAGE_REFERENCE_SIZE = 600

    def __init__(
        self,
        *args,
        mousePressed=None,
        mouseReleased=None,
        mouseClicked=None,
        mouseDragged=None,
        mouseMoved=None,
        mouseEntered=None,
        mouseExited=None,
        mouseSingleClicked=None,
        mouseDoubleClicked=None,
        keyPressed=None,
        keyReleased=None,
        keyCodePressed=None,
        keyCodeReleased=None,
        graphicsLimit=1000,
    ):
        self.x = 0
        self.y = 0
        self.xmin = 0
        self.xmax = 1
        self.ymin = 0
        self.ymax = 1
        # If user code did not call gpanel.resize(...) explicitly, adopt the
        # host canvas size exposed by the DOM shim, square-cropped to the
        # short side to preserve GPanel's square-canvas assumption.
        if GPanel.CANVAS_WIDTH is None:
            side = int(min(js.canvas.width, js.canvas.height))
            GPanel.CANVAS_WIDTH = side
            GPanel.CANVAS_HEIGHT = side
        self.canvasHeight = GPanel.CANVAS_HEIGHT
        self.canvasWidth = GPanel.CANVAS_WIDTH
        self.imageReferenceWidth = GPanel.IMAGE_REFERENCE_SIZE
        self.imageReferenceHeight = GPanel.IMAGE_REFERENCE_SIZE
        self.bottomLeftOrigin = True
        self.isDisposedBool = False
        if len(args) == 0:
            pass
        elif len(args) == 1:
            assert type(args[0]) == Size
            self.window(0, args[0].width, 0, args[0].height)
            self.canvasHeight = args[0].height
            self.canvasWidth = args[0].width
            self.imageReferenceWidth = args[0].width
            self.imageReferenceHeight = args[0].height
        elif len(args) == 4:
            self.window(args[0], args[1], args[2], args[3])
        else:
            raise ValueError("Illegal parameter list")

        # The background is also made up of an additional graphics object.
        # This helps with getting the pixel color, as the PixiJS view background
        # is always considered to be black, no matter what color it is.
        self.bgGraphics = PIXI.Graphics.new()
        self.bgGraphics.rect(0, 0, self.canvasWidth, self.canvasHeight)
        self.bgGraphics.fill(0xFFFFFF)

        # We use a global graphics object for each draw operation. Immensly increases
        # performance. It is important to always call `graphics.endFill()` and
        # `graphics.lineStyle(0)` to properly reset the fill and line styles for the
        # next draw operation
        self.graphics = PIXI.Graphics.new()
        self._app = PIXI.Application.new()

        self._app.stage.addChild(self.bgGraphics)
        self._app.stage.addChild(self.graphics)
        self.flattenedTexture = PIXI.RenderTexture.create(
            width=self.canvasWidth, height=self.canvasHeight
        )
        # Contains the list of all flattened sprites
        self.sprites = []
        self.graphicsAdded = 0
        self.graphicsLimit = graphicsLimit

        self.bgColor = makeColor(0x0)
        self.color = makeColor(0x0)
        self.lineWidth = 1

        # Stores the last key that has been pressed. Is cleared when the key is fetched.
        self.lastPressed = None

        def keydown(key, keyCode):
            self.lastPressed = {"key": key, "keyCode": keyCode}

        self.addEvent(EventTypes.keydown, keydown)

        self.isDragging = False

        def changeIsDragging(b):
            self.isDragging = b

        self.leftClicked = False
        self.rightClicked = False

        self.addEvent(EventTypes.mousedown, lambda: changeIsDragging(True))
        self.addEvent(EventTypes.mouseup, lambda: changeIsDragging(False))

        if mouseClicked is not None:
            self.addEvent(EventTypes.click, mouseClicked)
        if mouseSingleClicked is not None:
            self.addEvent(EventTypes.click, mouseSingleClicked)
        if mouseDoubleClicked is not None:
            self.addEvent(EventTypes.dblclick, mouseDoubleClicked)
        if mousePressed is not None:
            self.addEvent(EventTypes.mousedown, mousePressed)
        if mouseReleased is not None:
            self.addEvent(EventTypes.mouseup, mouseReleased)
        if mouseDragged is not None:
            self.addEvent(EventTypes.drag, mouseDragged)
        if mouseMoved is not None:
            self.addEvent(EventTypes.mousemove, mouseMoved)
        if mouseEntered is not None:
            self.addEvent(EventTypes.mousemove, mouseEntered)
        if mouseExited is not None:
            self.addEvent(EventTypes.mouseleave, mouseExited)
        if keyPressed is not None:
            self.addEvent(EventTypes.keydown, keyPressed)
        if keyReleased is not None:
            self.addEvent(EventTypes.keyup, keyReleased)
        if keyCodePressed is not None:
            self.addEvent(EventTypes.keydown, keyCodePressed, code=True)
        if keyCodeReleased is not None:
            self.addEvent(EventTypes.keyup, keyCodeReleased, code=True)

    async def setup(self):
        import pyodide_js
        canvas = pyodide_js.canvas.getCanvas2D()
        await self._app.init(
            canvas=canvas,
            backgroundColor=0xFFFFFF,
            width=self.canvasWidth,
            height=self.canvasHeight,
            antialias=True,
        )

    @property
    def winWidth(self):
        import pyodide_js
        canvas = pyodide_js.canvas.getCanvas2D()
        return canvas.width

    @property
    def winHeight(self):
        import pyodide_js
        canvas = pyodide_js.canvas.getCanvas2D()
        return canvas.height

    def addEvent(self, ty: EventTypes, cb: Callable, code=False):
        import inspect
        """
        Adds a callback proxy to a DOM event. Registers directly on the fake
        canvas (mouse events) or fake window (keyboard events) exposed by
        the DOM shim — same mechanism used by pygame etc. Events keep firing
        after the program ends, until `clearProxies` runs.
        """

        if hasattr(cb, "__async_version__"):
            cb = cb.__async_version__

        # `EventTypes.drag` is synthetic: it's a pointermove that only counts
        # while the user is dragging. Everything else maps 1:1 to the DOM.
        dom_type = "pointermove" if ty == EventTypes.drag else ty.value
        target = js.window if ty.value in _KEYBOARD_TYPES else js.canvas
        is_keyboard = ty.value in _KEYBOARD_TYPES

        async def handler(event):
            try:
                if ty == EventTypes.drag and not self.isDragging:
                    return
                args = inspect.signature(cb).parameters
                argc = len(args)

                if not is_keyboard:  # mouse-family event
                    rect = js.canvas.getBoundingClientRect()
                    x_raw = event.clientX - rect.left
                    y_raw = event.clientY - rect.top
                    if x_raw < 0 or y_raw < 0:
                        return
                    x, y = self.__convertCoordsToGPanel(x_raw, y_raw)
                    if event.button == 0:
                        self.leftClicked = True
                    elif event.button == 2:
                        self.rightClicked = True
                    if argc == 2:
                        if inspect.iscoroutinefunction(cb):
                            await cb(x, y)
                        else:
                            cb(x, y)
                    else:
                        if inspect.iscoroutinefunction(cb):
                            await cb()
                        else:
                            cb()
                else:  # keyboard event
                    keyCode = _KEYCODE_MAP.get(event.code, 0)
                    if argc == 2:
                        if inspect.iscoroutinefunction(cb):
                            await cb(event.key, keyCode)
                        else:
                            cb(event.key, keyCode)
                    elif argc == 1 and not code:
                        if inspect.iscoroutinefunction(cb):
                            await cb(event.key)
                        else:
                            cb(event.key)
                    elif argc == 1 and code:
                        if inspect.iscoroutinefunction(cb):
                            await cb(keyCode)
                        else:
                            cb(keyCode)
                    else:
                        if inspect.iscoroutinefunction(cb):
                            await cb()
                        else:
                            cb()
            except Exception as e:
                global error_list
                error_list.append(e)

        proxy = create_proxy(handler)
        global active_proxies
        active_proxies.append((target, dom_type, proxy))
        target.addEventListener(dom_type, proxy)

    def increase_object_count(self):
        """
        Increses number of graphics, without flattening, 
        since flattening can only be done in an async manner.
        """
        self.graphicsAdded += 1

    async def render(self):
        """
        Keeps count of the amount of drawings that have been executed.
        Flattens the canvas if the `graphicsLimit` is overstepped.
        """
        self.graphicsAdded += 1
        if self.graphicsAdded > self.graphicsLimit:
            await self.flatten()
            self.graphicsAdded = 0

    @staticmethod
    def clearProxies():
        """
        Helper method to iterate over all previously existing
        pyodide proxies (used for event callbacks) and removes
        JavaScript event and deletes the proxies so they can
        be garbage collected.
        """
        global active_proxies
        for target, dom_type, p in active_proxies:
            target.removeEventListener(dom_type, p)
            p.destroy()
        active_proxies = []
        global error_list
        error_list = []

    def dispose(self):
        self.isDisposedBool = True
        defaultrunner.callback("closeTab", data=["gpanel"])

    def __convertCoordsToPixiJS(self, x, y) -> tuple[float, float]:
        """
        Takes given GPanel coordinates and returns their equivalent in
        pixels on the canvas. Used to calcualte where to draw exactly using
        PixiJS.
        """
        x = (x - self.xmin) / (self.xmax - self.xmin) * (self.winWidth)
        y = (y - self.ymin) / (self.ymax - self.ymin) * (self.winHeight)
        x = max(min(self.winWidth, x), 0.1)
        y = max(min(self.winHeight, y), 0.1)
        if self.bottomLeftOrigin:
            return x, self.winHeight - y
        return x, y

    def __convertCoordsToGPanel(self, x, y) -> tuple[float, float]:
        """
        Takes given pixel coordinates (x, y) and returns their equivalent
        in GPanel coordinates with the current scale.
        (0, 0) is the bottom left of the canvas. It is the top left if the
        origin has been flipped with `ymax < ymin` when using `makeGPanel`
        or `window`.
        """
        import pyodide_js
        canvas = pyodide_js.canvas.getCanvas2D()
        rect = canvas.getBoundingClientRect()
        rect_width = rect.width or canvas.width
        rect_height = rect.height or canvas.height
        scale_x = canvas.width / rect_width if rect_width else 1
        scale_y = canvas.height / rect_height if rect_height else 1
        x = x * scale_x
        y = y * scale_y

        x_scale = self.xmax - self.xmin
        y_scale = self.ymax - self.ymin
        win_width = self.winWidth or 1
        win_height = self.winHeight or 1
        x_new = self.xmin + x_scale * x / win_width
        if self.bottomLeftOrigin:
            y_new = self.ymax - y_scale * y / win_height
        else:
            y_new = self.ymin + y_scale * y / win_height
        return x_new, y_new

    async def flatten(self):
        """
        Turns the drawn graphics into
        a flattened texture which is more optimized.
        """
        await asyncio.sleep(ASYNCIO_SLEEP_TIME)
        texture = gpanel_js.takeScreenshot(self._app)
        sprite = PIXI.Sprite.new(texture)
        sprite.x = 0
        sprite.y = 0
        self._app.stage.removeChildren()
        self.graphics.clear()
        self._app.stage.addChild(self.bgGraphics)
        self._app.stage.addChild(sprite)
        self._app.stage.addChild(self.graphics)
        if hasattr(self, "fixedContainer"):
            self._app.stage.addChild(self.fixedContainer)
        if getattr(self, "_lastFlattenedTexture", None) is not None:
            self._lastFlattenedTexture.destroy(True)
        self._lastFlattenedTexture = texture

    def toWindowX(self, pixelX):
        return self.xmin + (self.xmax - self.xmin) * pixelX / self.imageReferenceWidth

    def toWindowY(self, pixelY):
        scale = (self.ymax - self.ymin) * pixelY / self.imageReferenceHeight
        if self.bottomLeftOrigin:
            return self.ymax - scale
        return self.ymin + scale

    def toWindowWidth(self, pixelWidth):
        return (self.xmax - self.xmin) * pixelWidth / self.imageReferenceWidth

    def toWindowHeight(self, pixelHeight):
        return (self.ymax - self.ymin) * pixelHeight / self.imageReferenceHeight

    def toUserX(self, userX):
        return round((userX - self.xmin) / (self.xmax - self.xmin) * self.imageReferenceWidth)

    def toUserY(self, userY):
        pixelY = (userY - self.ymin) / (self.ymax - self.ymin) * self.imageReferenceHeight
        return round(self.imageReferenceHeight - pixelY if self.bottomLeftOrigin else pixelY)

    def toUserWidth(self, userWidth):
        return round(userWidth / (self.xmax - self.xmin) * self.imageReferenceWidth)

    def toUserHeight(self, userHeight):
        return round(userHeight / (self.ymax - self.ymin) * self.imageReferenceHeight)

    def window(self, xmin, xmax, ymin, ymax):
        """
        Updates the GPanel scale used for drawing graphics
        """
        self.xmin = xmin
        self.xmax = xmax
        self.ymin = ymin
        self.ymax = ymax
        if self.ymax < self.ymin:
            self.ymin, self.ymax = self.ymax, self.ymin
            self.bottomLeftOrigin = False
        else:
            self.bottomLeftOrigin = True

    def windowSize(self, x, y):
        self.canvasHeight = y
        self.canvasWidth = x
        self.imageReferenceWidth = x
        self.imageReferenceHeight = y
        self._app.renderer.render.resize(x, y)

    def erase(self):
        """
        Erases all graphics from the screen and
        resets the background color to white.
        """
        self._app.stage.removeChildren()
        self.graphics.clear()
        self._app.stage.addChild(self.bgGraphics)
        self._app.stage.addChild(self.graphics)

    def setBgColor(self, color: Color):
        """
        Sets the background color of the canvas
        """
        oldColor = self.bgColor
        self.bgColor = color
        self._app.render.backgroundColor = color.value
        self.bgGraphics.tint = color.value
        return oldColor

    def setColor(self, *args):
        """
        Sets the line and fill color
        """
        oldColor = self.color
        if len(args) == 1 and isinstance(args[0], Color):
            self.color = args[0]
        elif len(args) == 1:
            self.color = makeColor(args[0])
        elif len(args) == 2 and type(args[1]) in [float]:
            self.color = makeColor(args[0], args[1])
        elif len(args) == 3 or len(args) == 4:
            self.color = makeColor(args)
        return oldColor

    def setLineWidth(self, width: int | float):
        """
        Sets the line width to a given width
        """
        if type(width) not in [int, float]:
            raise ValueError("Invalid int type")
        oldWidth = self.lineWidth
        self.lineWidth = width
        return oldWidth

    def move(self, x: float, y: float):
        """
        Moves the cursor to (x, y)
        """
        self.x = x
        self.y = y

    def line(self, x1: float, y1: float, x2: float, y2: float):
        """
        Draws a line from (x1, y1) to (x2, y2)
        """
        x1, y1 = self.__convertCoordsToPixiJS(x1, y1)
        x2, y2 = self.__convertCoordsToPixiJS(x2, y2)
        graphics = self.graphics
        graphics.moveTo(x1, y1)
        graphics.lineTo(x2, y2)
        graphics.stroke(width=self.lineWidth, color=self.color.value)
        return graphics

    def draw(self, x: float, y: float):
        """
        Draws a line from the current cursor position to (x, y)
        and moves the cursor to (x, y)
        """
        graphics = self.line(self.x, self.y, x, y)
        self.move(x, y)
        return graphics

    def title(self, title):
        defaultrunner.callback("title", data=["canvas", title])

    def text(
        self,
        x: float,
        y: float,
        text_str: str,
        font: Font = Font(),
        textColor: Color = makeColor(0x0),
        backgroundColor: Color = makeColor(0x0, 0),
    ):
        """
        Draws text at the given coordinates.

        The font, text color and background color can optionally
        be passed in.
        """
        x, y = self.__convertCoordsToPixiJS(x, y)
        text_obj = PIXI.Text.new(text_str, font.getPixiStyle(textColor))
        text_obj.resolution = 5
        text_obj.x = x
        if self.bottomLeftOrigin:
            text_obj.y = y - text_obj.height
        else:
            text_obj.y = y

        if backgroundColor.alpha > 0:
            graphics = self.graphics
            graphics.rect(text_obj.x, text_obj.y,
                          text_obj.width, text_obj.height)
            graphics.fill(color=backgroundColor.value,
                          alpha=backgroundColor.alpha)
        self._app.stage.addChild(text_obj)
        return text_obj

    def circle(self, radius: float, fill=False):
        """
        Draws a circle with the given radius. Center point
        is on the cursor.
        """
        return self.ellipse(radius, radius, fill, False)

    def ellipse(self, a, b, fill=False, skewed=True):
        """
        Draws an ellipse with the given semi-major and semi-minor axis lengths.
        Center point is on the cursor.
        """
        x, y = self.__convertCoordsToPixiJS(self.x, self.y)
        graphics = self.graphics

        # Calculate the scaled sizes of the ellipse
        if skewed:
            width = a / (self.xmax - self.xmin) * self.winWidth
            height = b / (self.ymax - self.ymin) * self.winHeight
        else:
            # if skewing is off, the size is calculated according to the x axis
            width = a / (self.xmax - self.xmin) * self.winWidth
            height = b / (self.xmax - self.xmin) * self.winWidth
        graphics.ellipse(x, y, width, height)
        if fill:
            graphics.fill(color=self.color.value, alpha=self.color.alpha)
        else:
            graphics.stroke(
                width=self.lineWidth, color=self.color.value, alpha=self.color.alpha)
        return graphics

    def rectangle(self, x: float, y: float, width: float, height: float, fill=False):
        """
        Draws a rectangle at the given coordinates with the given width and height
        """
        x, y = self.__convertCoordsToPixiJS(x, y)
        width = width / (self.xmax - self.xmin) * self.winWidth
        height = height / (self.ymax - self.ymin) * self.winHeight
        # adjust height, since pixijs draws rectangle from top-left instead of bottom-left like gpanel
        y -= height
        graphics = self.graphics
        graphics.rect(x, y, width, height)
        if fill:
            graphics.fill(color=self.color.value, alpha=self.color.alpha)
        else:
            graphics.stroke(
                width=self.lineWidth, color=self.color.value, alpha=self.color.alpha)
        return graphics

    def __bezierArc(
        self,
        radius: float,
        startAngle: float,
        endAngle: float,
        fill=False,
        extraMove=None,
    ):
        """
        Draws an arc using bezier curves. This allows for the line width to be consistent
        along different x/y scales.

        Returns the starting coordinates of the arc.

        Source: https://stackoverflow.com/questions/734076/how-to-best-approximate-a-geometrical-arc-with-a-bezier-curve
        """
        xc, yc = self.x, self.y
        x1 = radius * math.cos(math.radians(startAngle)) + xc
        y1 = radius * math.sin(math.radians(startAngle)) + yc
        x4 = radius * math.cos(math.radians(endAngle)) + xc
        y4 = radius * math.sin(math.radians(endAngle)) + yc
        ax = x1 - xc
        ay = y1 - yc
        bx = x4 - xc
        by = y4 - yc
        q1 = ax * ax + ay * ay
        q2 = q1 + ax * bx + ay * by
        k2 = (4 / 3) * (math.sqrt(2 * q1 * q2) - q2) / (ax * by - ay * bx)

        x2 = xc + ax - k2 * ay
        y2 = yc + ay + k2 * ax
        x3 = xc + bx + k2 * by
        y3 = yc + by - k2 * bx

        self.cubicBezier(x1, y1, x2, y2, x3, y3, x4, y4,
                         fill=fill, extraMove=extraMove)
        return x1, y1

    def arc(self, radius: float, startAngle: float, endAngle: float, fill=False):
        """
        Draws an arc by drawing one or two (if degrees > 180) bezier curves.
        """
        if abs(endAngle - startAngle) >= 360:
            self.circle(radius, fill)
            return

        # split into two parts if >=180 degrees
        if abs(endAngle - startAngle) >= 180:
            middle = (startAngle + 179) % 360
            x1, y1 = self.__bezierArc(radius, startAngle, middle, fill=fill)
            # add additional start coordinate to properly fill the arc
            self.__bezierArc(radius, middle, endAngle,
                             fill=fill, extraMove=(x1, y1))
        else:
            self.__bezierArc(radius, startAngle, endAngle, fill=fill)

    def polygon(self, points: list[tuple], fill=False):
        """
        Draws a polygon with a given list of points/corners
        """
        graphics = self.graphics
        pixi_points = []
        for px, py in points:
            x, y = self.__convertCoordsToPixiJS(px, py)
            pixi_points.append(x)
            pixi_points.append(y)

        graphics.moveTo(pixi_points[0], pixi_points[1])
        for i in range(2, len(pixi_points), 2):
            graphics.lineTo(pixi_points[i], pixi_points[i+1])
        graphics.lineTo(pixi_points[0], pixi_points[1])

        if fill:
            graphics.fill(color=self.color.value, alpha=self.color.alpha)
        else:
            graphics.stroke(width=self.lineWidth,
                            color=self.color.value, alpha=self.color.alpha)
        return graphics

    def quadraticBezier(self, x1, y1, xc, yc, x2, y2):
        """
        Draws a quadratic bezier line
        """
        x1_pixi, y1_pixi = self.__convertCoordsToPixiJS(x1, y1)
        xc_pixi, yc_pixi = self.__convertCoordsToPixiJS(xc, yc)
        x2_pixi, y2_pixi = self.__convertCoordsToPixiJS(x2, y2)

        graphics = self.graphics
        graphics.moveTo(x1_pixi, y1_pixi)
        graphics.quadraticCurveTo(xc_pixi, yc_pixi, x2_pixi, y2_pixi)
        graphics.stroke(width=self.lineWidth,
                        color=self.color.value, alpha=self.color.alpha)

    def cubicBezier(
        self, x1, y1, xc1, yc1, xc2, yc2, x2, y2, fill=False, extraMove=None
    ):
        """
        Draws a cubic spline.
        - `fill`: To fill the drawn path
        - `extraMove`: A list/tuple of coordinates (x, y) to draw a line to in the end.
        Used for ensuring two cubic bezier curves combined for an arc are
        correctly filled in.
        """
        x1_pixi, y1_pixi = self.__convertCoordsToPixiJS(x1, y1)
        xc1_pixi, yc1_pixi = self.__convertCoordsToPixiJS(xc1, yc1)
        xc2_pixi, yc2_pixi = self.__convertCoordsToPixiJS(xc2, yc2)
        x2_pixi, y2_pixi = self.__convertCoordsToPixiJS(x2, y2)

        graphics = self.graphics
        graphics.moveTo(x1_pixi, y1_pixi)
        graphics.bezierCurveTo(
            xc1_pixi, yc1_pixi, xc2_pixi, yc2_pixi, x2_pixi, y2_pixi)
        graphics.stroke(
            width=self.lineWidth, color=self.color.value, alpha=self.color.alpha)
        if fill:
            if (
                extraMove
            ):  # extra coordinates to combine two filled arcs into a single one
                x, y = self.__convertCoordsToPixiJS(extraMove[0], extraMove[1])
                graphics.lineTo(x, y)
            graphics.fill(color=self.color.value, alpha=self.color.alpha)
        else:
            graphics.stroke(0)

    def __point(self, x, y):
        """
        Takes pixijs coordinates as arguments
        """
        graphics = self.graphics
        graphics.rect(x, y, 1, 1)
        graphics.fill(color=self.color.value, alpha=self.color.alpha)

    def point(self, x, y):
        """
        Draws a single pixel on the given coordinates
        """
        x, y = self.__convertCoordsToPixiJS(x, y)
        self.__point(x, y)

    def getPixel(self, x, y):
        """
        Returns a `Color` object of the given GPanel coordinates
        """
        x, y = self.__convertCoordsToPixiJS(x, y)
        x, y = int(x), int(y)
        # important for the correct pixels to be extracted
        self._app.renderer.render(self._app.stage)
        pixels = self._app.renderer.extract.pixels(self._app.stage).pixels
        pixels = pixels.to_py()
        index = 4 * (x + y * self.winWidth)
        rgb = [pixels[index], pixels[index + 1], pixels[index + 2]]
        return makeColor(rgb, pixels[index + 3] / 255)

    def drawGrid(
        self, xmin, xmax, ymin, ymax, xcells, ycells, color: Color | None = None
    ):
        oldColor = self.color
        self.setColor(self.color if color is None else color)
        xtext = xmin - (30 / self.winHeight * (self.xmax - self.xmin))
        for i in range(ycells + 1):
            y = ymin + (ymax - ymin) / ycells * i
            self.line(xmin, y, xmax, y)
            if y == int(y):
                text = str(int(y))
            else:
                text = f"{y:.2g}"
            self.text(xtext, y, text)
        ytext = ymin - (30 / self.winHeight * (self.ymax - self.ymin))
        for i in range(xcells + 1):
            x = xmin + (xmax - xmin) / xcells * i
            self.line(x, ymin, x, ymax)
            if x == int(x):
                text = str(int(x))
            else:
                text = f"{x:.2g}"
            self.text(x, ytext, text)
        self.setColor(oldColor)

    def fill(self, x, y, color: Color, colorToReplace: Color | None = None):
        """
        Performs a flood fill at the given coordinates with the given `color` and optional
        `colorToReplace`.

        Execution takes place in JavaScript for performance sake.
        """
        x, y = self.__convertCoordsToPixiJS(x, y)
        x, y = int(x), int(y)
        # Fill is offloaded to JS for big speedup
        if colorToReplace:
            gpanel_js.borderFill(
                self._app, x, y, color.value, color.alpha, colorToReplace.value
            )
        else:
            gpanel_js.borderFill(self._app, x, y, color.value, color.alpha)

    def isLeftMouseButton(self):
        activeClick = self.leftClicked
        self.leftClicked = False
        return activeClick

    def isRightMouseButton(self):
        activeClick = self.rightClicked
        self.rightClicked = False
        return activeClick

    def isKeyPressed(self, key):
        """
        Returns if a key is currently being pressed.
        """
        return defaultrunner.callback("isKeyPressed", key=key, type="key")

    def isKeyCodePressed(self, keyCode):
        """
        Returns if a key with code is currently being pressed.
        """
        return defaultrunner.callback("isKeyPressed", key=keyCode, type="keyCode")

    async def getKey(self):
        """
        Returns the last pressed key.
        """
        await asyncio.sleep(ASYNCIO_SLEEP_TIME)
        if self.lastPressed is None:
            return ""
        else:
            key = self.lastPressed['key']
            self.lastPressed = None
            return key

    async def getKeyCode(self):
        """
        Returns the last pressed keyCode.
        """
        await asyncio.sleep(ASYNCIO_SLEEP_TIME)
        if self.lastPressed is None:
            return None
        else:
            keyCode = self.lastPressed['keyCode']
            self.lastPressed = None
            return keyCode

    async def getKeyWait(self):
        """
        Sleeps until a key is pressed. Returns the pressed key.
        """
        self.lastPressed = None
        while self.lastPressed is None:
            await asyncio.sleep(ASYNCIO_SLEEP_TIME)
            sleep(0.05)
        return self.lastPressed['key']

    async def getKeyCodeWait(self):
        """
        Sleeps until a key is pressed. Returns the pressed key.
        """
        self.lastPressed = None
        while self.lastPressed is None:
            await asyncio.sleep(ASYNCIO_SLEEP_TIME)
            sleep(0.05)
        return self.lastPressed["keyCode"]

    def addStatusBar(self, height: int):
        raise NotImplementedError()
        # style = PIXI.TextStyle.new({
        #     "fill": "black",
        #     "fontSize": 14,
        #     "fontFamily": "monospace"
        # })
        # text_sprite = PIXI.Text.new("", style)
        # screen_w = self._app.screen.width
        # screen_h = self._app.screen.height
        # text_bg = PIXI.Sprite.new(PIXI.Texture.WHITE)
        # text_bg.width = screen_w
        # text_bg.height = height
        # text_bg.x = 0
        # text_bg.y = screen_h
        # text_bg.anchor.set(0, 1)

        # stripe = PIXI.Sprite.new(PIXI.Texture.WHITE)
        # stripe.tint = 0x000000
        # stripe.width = screen_w
        # stripe.height = 2
        # stripe.x = 0
        # stripe.y = screen_h - height
        # stripe.anchor.set(0, 0)

        # text_sprite.x = 10
        # text_sprite.y = screen_h - height / 2
        # text_sprite.anchor.set(0, 0.5)

        # if not hasattr(self, "fixedContainer"):
        #     self.fixedContainer = PIXI.Container.new()
        #     self._app.stage.addChild(self.fixedContainer)

        # self.fixedContainer.addChild(text_bg)
        # self.fixedContainer.addChild(stripe)
        # self.fixedContainer.addChild(text_sprite)

        # self.statusText = text_sprite
        # self.statusBG = text_bg
        # self._app.renderer.render(self._app.stage)

    def setStatusText(self, text: str):
        raise NotImplementedError()
        # if hasattr(self, "statusText"):
        #     self.statusText.text = text
        #     self._app.renderer.render(self._app.stage)

    def getImage(self, path: str):
        return str(path)

    def image(self, path: str, x: float, y: float):
        # Cache initialisieren falls nötig
        if not hasattr(self, '_texture_cache'):
            self._texture_cache = {}

        # Wenn Texture schon im Cache → sofort Sprite erstellen (synchron, kein Flackern)
        if path in self._texture_cache:
            self.__addImageSprite(self._texture_cache[path], x, y)
            return

        # Erstes Mal: async laden und cachen
        async def _load():
            force_png = False
            if path.startswith(("http://", "https://")):
                load_path = path
            elif path.startswith("sprites/"):
                normalized_path = path.replace("\\", "/")
                try:
                    load_path = await self.__buildDataUrl(normalized_path)
                    if path.lower().endswith(".gif"):
                        load_path = load_path.replace("data:image/gif;base64,", "data:image/png;base64,")
                        force_png = True
                except Exception:
                    load_path = f"/assets/jython_assets/{normalized_path}"
                    force_png = path.lower().endswith(".gif")
            else:
                try:
                    load_path = await self.__buildDataUrl(path)
                except Exception:
                    return
            try:
                if force_png:
                    if load_path.startswith("data:"):
                        texture = await PIXI.Assets.load(load_path)
                    else:
                        response = await js.fetch(load_path)
                        buffer = await response.arrayBuffer()
                        b64 = __import__('base64').b64encode(
                            bytes(js.Uint8Array.new(buffer).to_py())
                        ).decode()
                        texture = await PIXI.Assets.load(f"data:image/png;base64,{b64}")
                elif path.lower().endswith(".gif"):
                    # GIFs als statisches PNG cachen für Performance
                    if load_path.startswith("data:"):
                        texture = await PIXI.Assets.load(
                            load_path.replace("data:image/gif;base64,", "data:image/png;base64,")
                        )
                    else:
                        response = await js.fetch(load_path)
                        buffer = await response.arrayBuffer()
                        b64 = __import__('base64').b64encode(
                            bytes(js.Uint8Array.new(buffer).to_py())
                        ).decode()
                        texture = await PIXI.Assets.load(f"data:image/png;base64,{b64}")
                else:
                    texture = await PIXI.Assets.load(load_path)
                # Im Cache speichern
                self._texture_cache[path] = texture

                # Sprite anzeigen
                self.__addImageSprite(texture, x, y)
            except Exception as e:
                raise ValueError(f"Fehler beim Laden von '{path}': {e}") from e
        
        asyncio.ensure_future(_load())

    def __addImageSprite(self, texture, x: float, y: float):
        sprite = PIXI.Sprite.new(texture)
        sprite.scale.set(
            self.winWidth / self.imageReferenceWidth,
            self.winHeight / self.imageReferenceHeight,
        )
        x_pixi, y_pixi = self.__convertCoordsToPixiJS(x, y)
        sprite.x = x_pixi
        sprite.y = y_pixi - sprite.height
        self._app.stage.addChild(sprite)

    async def __buildDataUrl(self, path: str) -> str | None:
        import base64
        MIME_TYPES = {
            "jpg": "image/jpeg", "jpeg": "image/jpeg",
            "png": "image/png",  "gif": "image/gif",
            "webp": "image/webp",
        }

        with open(path, "rb") as f:
            file_data = f.read()
        ext = path.rsplit(".", 1)[-1].lower()
        mime = MIME_TYPES.get(ext, f"image/{ext}")
        try:
            b64 = base64.b64encode(file_data).decode()
        except Exception as e:
            raise ValueError(f"Fehler bei Konvertierung von '{path}': {e}") from e

        return f"data:{mime};base64,{b64}"