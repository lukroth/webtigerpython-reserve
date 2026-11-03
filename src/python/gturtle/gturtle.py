import turtle as pythonturtle
import random
import math
import sys
from typing import Callable
import inspect
from types import NoneType
try:
    from TigerPython import makeColor, getRandomX11Color, NotImplementedError
    from gmusic import playTone
except:
    pass


class ScreenObject:
    _pythonturtleScreen = None

    def __init__(self) -> NoneType:
        self._pythonturtleScreen = pythonturtle.Screen()
        self._pythonturtleScreen.mode("logo")

    def onkey(self, fun: Callable[[str], NoneType], key: str = None):
        pythonturtle.onkey(fun, key)

    def onclick(self, fun: Callable[[], NoneType], btn=1):
        pythonturtle.onclick(fun, btn)

    def getKey(self):
        return pythonturtle.get_key()

    def getKeyCode(self):
        return pythonturtle.get_key_code()

    def getKeyWait(self):
        return pythonturtle.get_key_wait()

    def getKeyCodeWait(self):
        return pythonturtle.get_key_code_wait()

    def listen(self):
        pythonturtle.listen()

    def window_width(self):
        return pythonturtle.window_width()

    def window_height(self):
        return pythonturtle.window_height()

    def addStatusBar(self, height: int):
        pythonturtle.add_status_bar(height)

    def setStatusText(self, text: str):
        pythonturtle.set_status_text(text)

    def enableRepaint(self, autoRepainting: bool):
        if autoRepainting:
            self._pythonturtleScreen.tracer(1, 0)
        else:
            self._pythonturtleScreen.tracer(0, 0)

    def repaint(self):
        pythonturtle.update()

    def isKeyPressed(self, key: str):
        return pythonturtle.is_key_pressed(key)

    def isKeyCodePressed(self, keyCode: int):
        return pythonturtle.is_key_code_pressed(keyCode)

    def setTitle(self, title):
        return pythonturtle.title(title)

    def setTitle(self, text: str):
        return pythonturtle.title(text)


def Screen():
    if GTurtle._screen is None:
        GTurtle._screen = ScreenObject()
    return GTurtle._screen


def reset():
    GTurtle.__resetTurtle__()
    pythonturtle.reset()


def TurtleFrame(mousePressed: Callable[[], None] = None, mouseClicked: Callable[[], None] = None, mouseReleased: Callable[[], None] = None, mouseDragged: Callable[[], None] = None, mouseMoved: Callable[[], None] = None, keyPressed: Callable[[str], None] = None):
    pythonturtle.clearscreen()
    if keyPressed:
        pythonturtle.onkey(keyPressed, 'any')
    if mousePressed:
        pythonturtle.onclick(mousePressed)
    if mouseClicked:
        pythonturtle.onclick(mouseClicked)
    if mouseReleased:
        pythonturtle.onrelease(mouseReleased)
    if mouseMoved:
        pythonturtle.onmove(mouseMoved)
    if mouseDragged:
        pythonturtle.ondrag(mouseDragged)
    return Screen()


# Event decorators


def keyPressed(func):
    pythonturtle.onkey(func, 'any')
    return func


def mousePressed(func):
    pythonturtle.onclick(func)
    return func


mouseClicked = mousePressed


def mouseReleased(func):
    pythonturtle.onrelease(func)
    return func


def mouseMoved(func):
    pythonturtle.onmove(func)
    return func


def mouseDragged(func):
    pythonturtle.ondrag(func)
    return func


class GTurtle:
    _pen = None
    _screen = None
    _fontSize = None
    _fontName = None
    _penDown = True
    _hidden = False
    _speed = 10

    def __init__(self, python_turtle=None):
        pythonturtle.mode("logo")
        self._screen = Screen()
        if python_turtle is None:
            self.turtle = pythonturtle.Turtle("turtle")
        else:
            self.turtle = python_turtle

    @classmethod
    def __resetTurtle__(cls):
        cls._pen = None
        cls._screen = None

    def speed(self, newSpeed: int = None):
        if newSpeed <= 0 or newSpeed >= 100:
            newSpeed = 100
        try:
            self.turtle.speed_100(newSpeed)
        except:
            # fallback for regular turtle backend
            self.turtle.speed(int(newSpeed/10))
        self._speed = newSpeed
        return self

    def forward(self, steps: int):
        self.turtle.forward(steps)
        return self
    fd = forward

    def backward(self, steps: int):
        self.turtle.backward(steps)
        return self

    back = backward
    bk = backward

    def right(self, deg: int):
        self.turtle.right(deg)
        return self
    rt = right

    def left(self, deg: int):
        self.turtle.left(deg)
        return self
    lt = left

    # Turtle State
    def hideTurtle(self):
        self.turtle.hideturtle()
        self.speed(100)
        pythonturtle.tracer(1000, 0)
        self._hidden = True
        return self
    ht = hideTurtle

    def showTurtle(self):
        self.turtle.showturtle()
        self.speed(self._speed)
        pythonturtle.tracer(1, 0)
        self._hidden = False
        return self
    st = showTurtle

    def penUp(self):
        self.turtle.penup()
        self._penDown = False
        return self
    pu = penUp
    up = penUp

    def penDown(self):
        self.turtle.pendown()
        self._penDown = True
        return self
    pd = penDown
    down = penDown

    def setPenColor(self, *args):
        if len(args) not in [1, 3]:
            raise Exception("this function needs 1 or 3 parameters")
        else:
            self.turtle.pencolor(*args)
        return self
    spc = setPenColor
    setPC = setPenColor

    def setFillColor(self, *args):
        if len(args) not in [1, 3]:
            raise Exception("this function needs 1 or 3 parameters")
        else:
            self.turtle.fillcolor(*args)
        return self
    setColor = setFillColor
    sfc = setFillColor

    def setPenWidth(self, width: int):
        self.turtle.pensize(width)
        return self

    spw = setPenWidth
    penWidth = setPenWidth
    setPW = setPenWidth
    setLineWidth = setPenWidth
    slw = setPenWidth
    setLW = setPenWidth

    def leftArc(self, radius: int, angle: int):
        '''
        moves the turtle to the left on a circle with the given radius and angle.
        '''
        if radius < 0:
            raise Exception("Radius has to be positive")
        self.turtle.circle(radius, angle)
        return self

    def rightArc(self, radius: int, angle: int):
        '''
        moves the turtle to the right on a circle with the given radius and angle.
        '''
        if radius < 0:
            raise Exception("Radius has to be positive")
        self.turtle.circle(-radius, angle)
        return self

    def leftCircle(self, radius: int):
        '''
        moves the turtle to the left on a circle with the given radius.
        '''
        if radius < 0:
            raise ValueError("Radius has to be positive")
        self.turtle.circle(radius)
        return self

    def rightCircle(self, radius: int):
        '''
        moves the turtle to the right on a circle with the given radius.
        '''
        if radius < 0:
            raise ValueError("Radius has to be positive")
        self.turtle.circle(-radius)
        return self

    def dot(self, radius: int, color=None):
        if radius < 0:
            raise ValueError("Radius has to be positive")
        self.turtle.dot(radius, color)
        return self

    # def openDot(self, radius: int):
    #     if radius < 0:
    #         raise ValueError("Radius has to be positive")
    #     self.turtle.dot(radius+1)
    #     return

    def setHeading(self, deg: int):
        self.turtle.setheading(deg)
        return self
    setH = setHeading

    def heading(self):
        return self.turtle.heading()

    def moveTo(self, x: int, y: int = None):
        self.setHeading(self.towards(x, y))
        self.turtle.setposition(x, y)
        return self

    def _setPosGturtleWrapper(func):
        def wrapper(self, *args):
            if self._penDown:
                self.turtle.penup()
            if not self._hidden:
                self.turtle.speed('fastest')
            func(self, *args)
            if self._penDown:
                self.turtle.pendown()
            if not self._hidden:
                self.speed(self._speed)
        return wrapper

    @_setPosGturtleWrapper
    def setPos(self, x: int, y: int = None):
        self.turtle.setposition(x, y)
        return self

    @_setPosGturtleWrapper
    def setX(self, x: int):
        self.turtle.setx(x)
        return self

    @_setPosGturtleWrapper
    def setY(self, y: int):
        self.turtle.sety(y)
        return self

    def setRandomPos(self):
        import random
        width = self._screen.window_width()
        height = self._screen.window_height()
        x = random.randint(-width // 2, width // 2)
        y = random.randint(-height // 2, height // 2)
        self.setPos(x, y)
        return self

    def home(self):
        self.setPos(0, 0)
        self.setHeading(0)

    def getPos(self):
        return self.turtle.position()

    def getX(self):
        return self.turtle.xcor()

    def getY(self):
        return self.turtle.ycor()

    def getColor(self):
        return self.turtle.fillcolor()
    getFillColor = getColor

    def getColorStr(self):
        return self.turtle.fillcolor().colorstr
    getFillColorStr = getColor

    def getTextHeight(self):
        return self._fontSize

    def penErase(self):
        color = pythonturtle.bgcolor()
        return self.setPenColor(color)

    def clone(self):
        '''
        Create and return a clone of this GTurtle. The new GTurtle has the same
        position, heading, color, pen state etc. as the original.
        '''
        cloned_raw = self.turtle.clone()
        new_gturtle = GTurtle(python_turtle=cloned_raw)
        new_gturtle._penDown = self._penDown
        new_gturtle._hidden = self._hidden
        new_gturtle._speed = self._speed
        new_gturtle._fontSize = self._fontSize
        new_gturtle._fontName = self._fontName
        return new_gturtle

    def direction(self, x: int, y: int = None):
        return self.turtle.towards(x, y)

    def fill(self):
        self.turtle.end_fill()
        return self

    def beep(self):
        playTone(frequency=440, duration=1000)
        return self

    def spray(self, density: int, spread: int, size: int = 1):
        self.hideTurtle()
        heading = self.heading()
        posX = int(self.getX())
        posY = int(self.getY())
        spread = round(spread*1.5)
        self.penUp()
        for i in range(density):
            self.moveTo(random.randint(posX-spread, posX + spread),
                        random.randint(posY - spread, posY + spread))
            self.turtle.dot(size)
            self.moveTo(posX, posY)
        self.setHeading(heading)
        self.penDown()
        self.showTurtle()
        return self

    def stampTurtle(self, color=None):
        if color:
            originalColor = self.getColor()
            self.setFillColor(color)
            self.turtle.stamp()
            self.setFillColor(originalColor)
        else:
            self.turtle.stamp()
        return self

    def fillToPoint(self, x: int = None, y: int = None):
        raise NotImplementedError()

    def fillToVertical(self, x: int):
        raise NotImplementedError()

    def fillToHorizontal(self, y: int):
        raise NotImplementedError()

    def fillOff(self, *args):
        raise NotImplementedError()

    def clip(self, *args):
        raise NotImplementedError()

    def wrap(self, *args):
        raise NotImplementedError()

    def getKeyModifiers(self, *args):
        raise NotImplementedError()

    def hideSimulationBar(self, *args):
        raise NotImplementedError()

    def isDisposed(self, *args):
        raise NotImplementedError()

    def isLeftMousButton(self, *args):
        raise NotImplementedError()
    isRightMouseButton = isLeftMousButton

    def popState(self, *args):
        raise NotImplementedError()

    def printerPlot(self, *args):
        raise NotImplementedError()

    def pushState(self, *args):
        raise NotImplementedError()

    def putSleep(self, *args):
        raise NotImplementedError()

    def WakeUp(self, *args):
        raise NotImplementedError()

    def setCustomCursor(self, *args):
        raise NotImplementedError()

    def setFramePosition(self, x: int, y: int):
        print("setFramePosition is ignored in WebTigerPython, the turtle window has a fixed position.")
        return self

    def setFramePositionCenter(self, *args):
        print("setFramePositionCenter is ignored in WebTigerPython, the turtle window has a fixed position.")
        return self

    def setPlaygroundSize(self, x, y, *args):
        pythonturtle.screensize(x, y)
        return self

    def setScreenPos(self, *args):
        raise NotImplementedError()

    def showSimulationBar(self, *args):
        raise NotImplementedError()

    def distance(self, x: int, y: int = None):
        return self.turtle.distance(x, y)

    def towards(self, x, y: int = None):
        if isinstance(x, GTurtle):
            return self.turtle.towards(x.getX(), x.getY())
        return self.turtle.towards(x, y)

    def setRandomHeading(self, *args):
        self.turtle.setheading(random.randint(0, 360))
        return self

    def startPath(self):
        self.turtle.begin_fill()
        return self

    def fillPath(self):
        self.turtle.end_fill()
        return self

    def getPixelColor(self):
        try:
            return self.turtle.get_pixel_color()
        except:
            raise NotImplementedError(
                "getPixelColor not implemented in the regular Python turtle")

    def getPixelColorStr(self):
        return self.getPixelColor().colorstr

    def setFontSize(self, size: int):
        self._fontSize = size
        return self

    def setFont(self, name: str):
        self._fontName = name
        return self

    def label(self, text: str):
        fontName = 'Arial'
        fontSize = 8
        if self._fontName is not None:
            fontName = self._fontName
        if self._fontSize is not None:
            fontSize = self._fontSize
        font = (fontName, fontSize, 'normal')
        self.turtle.write(text, False, font=font)
        return self

    def clean(self, color=None):
        turtles = pythonturtle.turtles()
        for turtle in turtles:
            turtle.clean()
        if color:
            pythonturtle.bgcolor(color)

    def clear(self, color=None):
        turtles = pythonturtle.turtles()
        for turtle in turtles:
            turtle.clear()
            turtle.hideturtle()
        if color:
            pythonturtle.bgcolor(color)

    def savePlayground(self, fileName=None, imgType=None):
        if imgType and fileName:
            self.turtle.save_playground(fileName, imgType)
        else:
            turtles = pythonturtle.turtles()
            for turtle in turtles:
                turtle.save_playground()


def makeTurtle(shapeOrColor='turtle', *,  mousePressed: Callable[[], None] = None, mouseClicked: Callable[[], None] = None, mouseReleased: Callable[[], None] = None, mouseDragged: Callable[[], None] = None, mouseMoved: Callable[[], None] = None, keyPressed: Callable[[str], None] = None):
    reset()
    TurtleFrame(mousePressed, mouseClicked, mouseReleased,
                mouseDragged, mouseMoved, keyPressed)
    pTurtle = pythonturtle.Turtle('turtle')
    if shapeOrColor != 'turtle':
        try:
            pTurtle.shape(shapeOrColor)
        except NameError:
            try:
                pTurtle.fillcolor(shapeOrColor)
            except:
                raise ValueError(
                    "Invalid shape or color. Use a valid turtle shape or color.")
    GTurtle._pen = GTurtle(pTurtle)
    return GTurtle._pen


cs = makeTurtle
clearScreen = makeTurtle


def Turtle(*args):
    return GTurtle()


def delay(duration: float):
    pythonturtle.sleep(duration)


wait = delay


def sqrt(x: int):
    return math.sqrt(x)


# Adapted from turtle.py
_tg_turtle_functions = [method for method in dir(
    GTurtle) if method.startswith('_') is False]
_tg_screen_functions = [method for method in dir(
    ScreenObject) if method.startswith('_') is False]


__func_body = """\
def {name}{paramslist}:
    if {obj} is None:
        {obj} = {init}
    return {obj}.{name}{argslist}
"""


def getmethparlist(ob):
    """
    Get strings describing the arguments for the given object
    Returns a pair of strings representing function parameter lists
    including parenthesis.  The first string is suitable for use in
    function definition and the second is suitable for use in function
    call.  The "self" parameter is not included.
    """
    orig_sig = inspect.signature(ob)
    # bit of a hack for methods - turn it into a function
    # but we drop the "self" param.
    # Try and build one for Python defined functions
    func_sig = orig_sig.replace(
        parameters=list(orig_sig.parameters.values())[1:],
    )

    call_args = []
    for param in func_sig.parameters.values():
        match param.kind:
            case(
                inspect.Parameter.POSITIONAL_ONLY
                | inspect.Parameter.POSITIONAL_OR_KEYWORD
            ):
                call_args.append(param.name)
            case inspect.Parameter.VAR_POSITIONAL:
                call_args.append(f'*{param.name}')
            case inspect.Parameter.KEYWORD_ONLY:
                call_args.append(f'{param.name}={param.name}')
            case inspect.Parameter.VAR_KEYWORD:
                call_args.append(f'**{param.name}')
            case _:
                raise RuntimeError('Unsupported parameter kind', param.kind)
    call_text = f'({", ".join(call_args)})'

    return str(func_sig), call_text


def _turtle_docrevise(docstr):
    """To reduce docstrings from RawTurtle class for functions
    """
    import re
    if docstr is None:
        return None
    turtlename = "turtle"
    newdocstr = docstr.replace("%s." % turtlename, "")
    parexp = re.compile(r' \(.+ %s\):' % turtlename)
    newdocstr = parexp.sub(":", newdocstr)
    return newdocstr


def _screen_docrevise(docstr):
    """To reduce docstrings from TurtleScreen class for functions
    """
    import re
    if docstr is None:
        return None
    screenname = "screen"
    newdocstr = docstr.replace("%s." % screenname, "")
    parexp = re.compile(r' \(.+ %s\):' % screenname)
    newdocstr = parexp.sub(":", newdocstr)
    return newdocstr


def _make_global_funcs(functions, cls, obj, init, docrevise):
    for methodname in functions:
        method = getattr(cls, methodname)
        pl1, pl2 = getmethparlist(method)
        if pl1 == "":
            print(">>>>>>", pl1, pl2)
            continue
        defstr = __func_body.format(obj=obj, init=init, name=methodname,
                                    paramslist=pl1, argslist=pl2)
        exec(defstr, globals())
        globals()[methodname].__doc__ = docrevise(method.__doc__)


_make_global_funcs(_tg_screen_functions, ScreenObject,
                   'GTurtle._screen', 'Screen()', _screen_docrevise)
_make_global_funcs(_tg_turtle_functions, GTurtle,
                   'GTurtle._pen', 'Turtle()', _turtle_docrevise)
