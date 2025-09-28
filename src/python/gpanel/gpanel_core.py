import asyncio
import PIXI_WEB as PIXI
import math
from enum import Enum
import inspect
import gpanel_js
from pyodide.ffi import create_proxy
from typing import Callable
from js import Uint8Array
from time import sleep
from TigerPython import Color, makeColor
from runner import is_async
from runner.runner import defaultrunner
import js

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


# Contains the Pyodide proxy objects for callback functions
# Need to persist across different runs so that they can be
# properly destroyed
active_proxies = []
error_list = []


class GPanel:
    CANVAS_HEIGHT = 500
    CANVAS_WIDTH = 500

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
        self.canvasHeight = GPanel.CANVAS_HEIGHT
        self.canvasWidth = GPanel.CANVAS_WIDTH
        self.bottomLeftOrigin = True
        if len(args) == 0:
            pass
        elif len(args) == 1:
            assert type(args[0]) == Size
            self.window(0, args[0].width, 0, args[0].height)
            self.canvasHeight = args[0].height
            self.canvasWidth = args[0].width
        elif len(args) == 4:
            self.window(args[0], args[1], args[2], args[3])
        else:
            raise ValueError("Illegal parameter list")

        # The background is also made up of an additional graphics object.
        # This helps with getting the pixel color, as the PixiJS view background
        # is always considered to be black, no matter what color it is.
        self.bgGraphics = PIXI.Graphics.new()
        self.bgGraphics.beginFill(0xFFFFFF)
        self.bgGraphics.drawRect(0, 0, self.canvasWidth, self.canvasHeight)
        self.bgGraphics.endFill()

        # We use a global graphics object for each draw operation. Immensly increases
        # performance. It is important to always call `graphics.endFill()` and
        # `graphics.lineStyle(0)` to properly reset the fill and line styles for the
        # next draw operation
        self.graphics = PIXI.Graphics.new()

        import pyodide_js
        canvas = pyodide_js.canvas.getCanvas2D()
        self._app = PIXI.Application.new(
            view=canvas,
            backgroundColor=0xFFFFFF,
            width=self.canvasWidth,
            height=self.canvasHeight,
            antialias=True,
        )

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
        Adds a callback proxy to a defined event. Events are
        triggered even after the program ends.
        """

        if hasattr(cb, "__async_version__"):
            cb = cb.__async_version__

        def isDrag(dataty):
            return (
                self.isDragging
                and EventTypes(dataty) == EventTypes.mousemove
                and ty == EventTypes.drag
            )

        async def checkedCallback(event):
            """
            Every callback is wrapped with this function
            to ensure that a given postmessage event contains
            the correct data and event we're expecting
            """
            try:
                if not hasattr(event, "data"):
                    return
                data = event.data
                if not hasattr(data, "type"):
                    return
                # if ty="drag", data.type is allowed to be "mousemove"
                if data.type not in [e.value for e in EventTypes] or (
                    ty != EventTypes(data.type) and not isDrag(data.type)
                ):
                    return
                args = inspect.signature(cb).parameters
                argc = len(args)
                if hasattr(data, "x") and hasattr(data, "y") and argc == 2:  # mouse events
                    x, y = self.__convertCoordsToGPanel(data.x, data.y)
                    if data.button == 0:
                        self.leftClicked = True
                    elif data.button == 2:
                        self.rightClicked = True
                    if inspect.iscoroutinefunction(cb):
                        await cb(x, y)
                    else:
                        cb(x, y)
                elif hasattr(data, "key") and hasattr(data, "keyCode") and argc == 2:  # keyboard
                    if inspect.iscoroutinefunction(cb):
                        await cb(data.key, data.keyCode)
                    else:
                        cb(data.key, data.keyCode)
                elif hasattr(data, "key") and hasattr(data, "keyCode") and argc == 1 and not code:  # keyboard
                    if inspect.iscoroutinefunction(cb):
                        await cb(data.key)
                    else:
                        cb(data.key)
                elif hasattr(data, "key") and hasattr(data, "keyCode") and argc == 1 and code:  # keyboard
                    if inspect.iscoroutinefunction(cb):
                        await cb(data.keyCode)
                    else:
                        cb(data.keyCode)
                else:
                    if inspect.iscoroutinefunction(cb):
                        await cb()
                    else:
                        cb()
            except Exception as e:
                global error_list
                error_list.append(e)

        proxy = create_proxy(checkedCallback)
        global active_proxies
        active_proxies.append(proxy)
        js.addEventListener("message", proxy)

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
        for p in active_proxies:
            js.removeEventListener("message", p)
            p.destroy()
        active_proxies = []
        global error_list
        error_list = []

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
        x_scale = self.xmax - self.xmin
        y_scale = self.ymax - self.ymin
        x_new = self.xmin + x_scale * x / self.winWidth
        if self.bottomLeftOrigin:
            y_new = self.ymax - y_scale * y / self.winHeight
        else:
            y_new = self.ymin + y_scale * y / self.winHeight
        return x_new, y_new

    async def flatten(self):
        """
        Turns the drawn graphics into
        a flattened texture which is more optimized.
        """
        await asyncio.sleep(ASYNCIO_SLEEP_TIME)
        texture = gpanel_js.takeScreenshot(self._app)
        sprite = PIXI.Sprite.new(texture)
        self._app.stage.removeChildren()
        self.graphics.clear()
        self._app.stage.addChild(self.bgGraphics)
        self._app.stage.addChild(sprite)
        self._app.stage.addChild(self.graphics)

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
        self._app.renderer.resize(x, y)

    def erase(self):
        """
        Erases all graphics from the screen and
        resets the background color to white.
        """
        self._app.stage.removeChildren()
        self.graphics.clear()
        self._app.stage.addChild(self.bgGraphics)
        self._app.stage.addChild(self.graphics)
        self._app.renderer.background.color = 0xFFFFFF
        self.bgGraphics.tint = 0xFFFFFF

    def setBgColor(self, color: Color):
        """
        Sets the background color of the canvas
        """
        oldColor = self.bgColor
        self.bgColor = color
        self._app.renderer.background.color = color.value
        self.bgGraphics.tint = color.value
        return oldColor

    def setColor(self, color: Color):
        """
        Sets the line and fill color
        """
        oldColor = self.color
        self.color = color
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
        graphics.lineStyle(self.lineWidth, self.color.value)
        graphics.moveTo(x1, y1)
        graphics.lineTo(x2, y2)
        return graphics

    def draw(self, x: float, y: float):
        """
        Draws a line from the current cursor position to (x, y)
        and moves the cursor to (x, y)
        """
        graphics = self.line(self.x, self.y, x, y)
        self.move(x, y)
        return graphics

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
            graphics.beginFill(backgroundColor.value, backgroundColor.alpha)
            graphics.drawRect(text_obj.x, text_obj.y,
                              text_obj.width, text_obj.height)
            graphics.endFill()

        self._app.stage.addChild(text_obj)
        return text_obj

    def circle(self, radius: float, fill=False):
        """
        Draws a circle with the given radius. Center point
        is on the cursor.
        """
        return self.ellipse(radius, radius, fill)

    def ellipse(self, a, b, fill=False):
        """
        Draws an ellipse with the given semi-major and semi-minor axis lengths.
        Center point is on the cursor.
        """
        x, y = self.__convertCoordsToPixiJS(self.x, self.y)
        graphics = self.graphics

        # Calculate the scaled sizes of the ellipse
        width = a / (self.xmax - self.xmin) * self.winWidth
        height = b / (self.ymax - self.ymin) * self.winHeight

        if fill:
            graphics.beginFill(self.color.value, self.color.alpha)
            graphics.lineStyle(0)
        else:
            graphics.lineStyle(
                self.lineWidth, self.color.value, self.color.alpha)
        graphics.drawEllipse(x, y, width, height)
        if fill:
            graphics.endFill()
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
        if fill:
            graphics.beginFill(self.color.value, self.color.alpha)
            graphics.lineStyle(0)
        else:
            graphics.lineStyle(
                self.lineWidth, self.color.value, self.color.alpha)
        graphics.drawRect(x, y, width, height)
        if fill:
            graphics.endFill()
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

        if fill:
            graphics.beginFill(self.color.value, self.color.alpha)
            graphics.lineStyle(0)
        else:
            graphics.lineStyle(
                self.lineWidth, self.color.value, self.color.alpha)

        graphics.drawPolygon(*pixi_points)

        if fill:
            graphics.endFill()
        else:
            graphics.lineStyle(0)

    def quadraticBezier(self, x1, y1, xc, yc, x2, y2):
        """
        Draws a quadratic bezier line
        """
        x1_pixi, y1_pixi = self.__convertCoordsToPixiJS(x1, y1)
        xc_pixi, yc_pixi = self.__convertCoordsToPixiJS(xc, yc)
        x2_pixi, y2_pixi = self.__convertCoordsToPixiJS(x2, y2)

        graphics = self.graphics
        graphics.lineStyle(self.lineWidth, self.color.value, self.color.alpha)
        graphics.moveTo(x1_pixi, y1_pixi)
        graphics.quadraticCurveTo(xc_pixi, yc_pixi, x2_pixi, y2_pixi)
        graphics.lineStyle()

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
        if fill:
            graphics.beginFill(self.color.value, self.color.alpha)
            # graphics.lineStyle(0) ?
        else:
            graphics.lineStyle(
                self.lineWidth, self.color.value, self.color.alpha)

        graphics.moveTo(x1_pixi, y1_pixi)
        graphics.bezierCurveTo(
            xc1_pixi, yc1_pixi, xc2_pixi, yc2_pixi, x2_pixi, y2_pixi)
        if fill:
            if (
                extraMove
            ):  # extra coordinates to combine two filled arcs into a single one
                x, y = self.__convertCoordsToPixiJS(extraMove[0], extraMove[1])
                graphics.lineTo(x, y)
            graphics.endFill()
        else:
            graphics.lineStyle(0)

    def __point(self, x, y):
        """
        Takes pixijs coordinates as arguments
        """
        graphics = self.graphics
        graphics.beginFill(self.color.value, self.color.alpha)
        graphics.drawRect(x, y, 1, 1)
        graphics.endFill()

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
        self._app.render()  # important for the correct pixels to be extracted
        pixels = self._app.renderer.extract.pixels()
        pixels = pixels.to_py()
        index = 4 * (x + y * self.winWidth)
        rgb = [pixels[index], pixels[index + 1], pixels[index + 2]]
        return makeColor(rgb, pixels[index + 3] / 255)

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
