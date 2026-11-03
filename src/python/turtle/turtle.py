import time
import math
from runner.runner import defaultrunner
from typing import List, Union, Tuple, Optional
from TigerPython import Color, makeColor as make_color, NotImplementedError
import inspect
import sys
import warnings
# from typeguard import typechecked

BUFFER_SIZE = 1
TURTLE_BUFFER = []
VALID_MODES = ['standard', 'logo']
EVENT_FUNC_DICT = dict()
CURRENT_TURTLE_ID = 0
TURTLE_USED = False


def reset(dispatch=True):
    global TURTLE_USED
    if dispatch and Screen().auto_repaint:
        Screen().update()
    else:
        global TURTLE_BUFFER
        TURTLE_BUFFER = []
    global BUFFER_SIZE
    BUFFER_SIZE = 1
    global CURRENT_TURTLE_ID
    CURRENT_TURTLE_ID = 0
    global EVENT_FUNC_DICT
    EVENT_FUNC_DICT = dict()
    Turtle._fullCircle = 360
    Screen()._turtlesList.clear()
    Turtle.__resetTurtleClass__()
    TURTLE_USED = False


def turtle_used():
    return TURTLE_USED


def _dispatch_buffer():
    '''
    Sends content of the buffer to PIXIJS to execute turtle movement on the Canvas
    '''
    if len(TURTLE_BUFFER) > 0:
        turtleBufferTmp = TURTLE_BUFFER.copy()
        TURTLE_BUFFER.clear()
        return defaultrunner.callback('turtle', data=turtleBufferTmp)


def _command(command, args, id):
    '''
    Builds one {name, args} entry matching @tigerpython/turtle-renderer's TurtleCommandListItem: `args` is a
    dict of named fields (matching TurtleCommandMap[command] on the JS side), with `id` (if any)
    merged in as `turtleID`.
    '''
    payload = dict(args) if args else {}
    if id is not None:
        payload["turtleID"] = id
    return {"name": command, "args": payload}


def _add_action(command, args=None, id=None):
    '''
    Adds an action to the turtle buffer. the buffer is dispatched when a limit is reached.
    Normally buffersize is 1. However, for animations, this is needed for performance.
    '''
    global TURTLE_USED
    TURTLE_USED = True
    TURTLE_BUFFER.append(_command(command, args, id))
    if len(TURTLE_BUFFER) >= BUFFER_SIZE:
        _dispatch_buffer()


def _return_action(command, args=None, id=None):
    '''
    This is used to bypass dispatching the buffer update to query key or mouse events
    '''
    return defaultrunner.callback('turtle', data=[_command(command, args, id)])


def _dispatch_return_action(command, args=None, id=None):
    TURTLE_BUFFER.append(_command(command, args, id))
    turtleBufferTmp = TURTLE_BUFFER.copy()
    TURTLE_BUFFER.clear()
    return defaultrunner.callback('turtle', data=turtleBufferTmp)


def _round(x):
    # to round minimal differences
    return float(1000 + x - 1000)


def _round(num):
    # to round minimal differences
    if num == 0:
        return 0.0  # Handle zero case
    else:
        # Calculate the order of magnitude
        magnitude = int(math.floor(math.log10(abs(num))))
        # Calculate the rounding factor
        rounding_factor = 10 ** (10 - magnitude - 1)
        return round(num * rounding_factor) / rounding_factor


def Screen():
    if Turtle.screen is None:
        Turtle.screen = _Screen()
    return Turtle.screen

# Window control


class _Screen:
    _turtlesList = []
    auto_repaint = True
    _bgcolor = Color(1.0, 1.0, 1.0, 1.0)

    def __init__(self):
        if Turtle.screen is None:
            _add_action('initCanvas')
        self.delay_time = 10

    # Canvas Functions
    def clearscreen(self):
        '''
        erases the traces and sets turtle back to starting position
        '''
        reset(False)
    clear = clearscreen

    def bgcolor(self, *args):
        if len(args) == 0:
            return self._bgcolor
        color = make_color(*args)
        self._bgcolor = color
        _add_action("setScreenColor", {"color": color._export_pixi()})

    def bgpic(self, *args):
        raise NotImplementedError()

    def resetscreen(self, *args):
        raise NotImplementedError()
    # reset = resetscreen

    def screensize(self, canvwidth=None, canvheight=None, bg=None):
        if canvwidth is None and canvheight is None and bg is None:
            return _dispatch_return_action("getWindowDims")
        if canvwidth or canvheight is not None:
            _add_action("setScreensize", {"width": canvwidth, "height": canvheight})
        if bg is not None:
            self.bgcolor(bg)

    def setworldcoordinates(self, *args):
        raise NotImplementedError()

    # Animation control
    def sleep(self, duration: float = None):
        '''
        delay turtle by duration seconds
        '''
        start = time.time()
        if duration == None:
            return self.delay_time
        if duration < 0:
            raise Exception("delay can only be used with positive numbers")
        if self.auto_repaint:
            _dispatch_buffer()
        if len(EVENT_FUNC_DICT) > 0:
            self._handle_events(False)
        end = time.time()
        self.delay_time = duration
        duration = max(duration - (end - start), 0)
        time.sleep(duration/1000)

    def delay(self, duration: int = None):
        if duration == None:
            return _return_action("getDelay")
        if duration < 0:
            raise Exception("duration must be positive")
        _add_action("setDelay", {"duration": duration})

    def update(self):
        """
        rendert den Bildschirm (nach dem Ausschalten des automatischen Rendering)
        """
        _add_action("update")
        _dispatch_buffer()

    def tracer(self, n: int = 0, delay: int = 0, hideturtle=False):
        global BUFFER_SIZE
        if hideturtle:
            n = 1
            for turtle in self._turtlesList:
                turtle.speed(100)
            self.auto_repaint = True
        elif n > 0:
            BUFFER_SIZE = n
            self.auto_repaint = True
        else:
            BUFFER_SIZE = sys.maxsize
            self.auto_repaint = False
        _add_action("tracer", {"n": n, "duration": delay})

    keydict = {
        "Right": "ArrowRight",
        "Left": "ArrowLeft",
        "Down": "ArrowDown",
        "Up": "ArrowUp",
    }
    # screen events

    def onkey(self, fun, key: str):
        if key in self.keydict:
            key = self.keydict[key]
        funcstr = 'keyup' + key
        update_func(funcstr, fun, False)
    onkeyrelease = onkey

    def onkeypress(self, fun, key: str):
        funcstr = 'keypress' + key
        update_func(funcstr, fun, False)

    def listen(self):
        _add_action("focus")
        _dispatch_buffer()

    def ontimer(self, *args):
        raise NotImplementedError()

    def _handle_events(self, blocking):
        events = get_event_log(blocking)
        for event in events:
            eventstr = event['name'] + event['key']
            pos = event['pos'] if 'pos' in event else None
            if eventstr in EVENT_FUNC_DICT:
                if pos:
                    EVENT_FUNC_DICT[eventstr](pos[0], pos[1])
                else:
                    EVENT_FUNC_DICT[eventstr]()
            eventstrany = event['name'] + 'any'
            if eventstrany in EVENT_FUNC_DICT:
                EVENT_FUNC_DICT[eventstrany](event['key'])
        _dispatch_buffer()

    def mainloop(self):
        _dispatch_buffer()
        if len(EVENT_FUNC_DICT) > 0:
            set_event_mode(True)
            while len(EVENT_FUNC_DICT) > 0:
                self._handle_events(True)

    # Settings and special methods
    def mode(self, mode: str = None):
        '''
        Select turtle mode. Valid modes are "standard" and "logo".
        '''
        if mode is None:
            return _dispatch_return_action("getMode")
        elif mode in VALID_MODES:
            _add_action("setMode", {"mode": mode})
        else:
            raise ValueError(f"mode \"{mode}\" must be in {VALID_MODES}")

    def colormode(self, *args):
        raise NotImplementedError()

    def getcanvas(self, *args):
        raise NotImplementedError()

    def getshapes(self, *args):
        raise NotImplementedError()

    def register_shape(self, *args):
        raise NotImplementedError()
    addshape = register_shape

    def turtles(self):
        return self._turtlesList

    def window_height(self, *args):
        return _dispatch_return_action("getWindowDims")[1]

    def window_width(self, *args):
        return _dispatch_return_action("getWindowDims")[0]

    # input methods
    def textinput(self, title: str, prompt: str = ''):
        return input(title + " " + prompt)

    def numinput(self, title: str, prompt: str = ''):
        return float(input(title + " " + prompt))

    # Methods specific to screen
    def bye(self):
        _dispatch_buffer()
        Turtle.screen = None

    # Events
    def onclick(self, fun, btn=1, add=False):
        funcstr = 'click' + str(btn)
        update_func(funcstr, fun, add)
    onscreenclick = onclick

    def onrelease(self, fun, btn=1, add=False):
        funcstr = 'release' + str(btn)
        update_func(funcstr, fun, add)
    onscreenrelease = onrelease

    def ondrag(self, fun, btn=1, add=False):
        funcstr = 'drag' + str(btn)
        update_func(funcstr, fun, add)

    def exitonclick(self, *args):
        raise NotImplementedError()

    def setup(self, width, height, startx=None, starty=None):
        if startx is not None or starty is not None:
            warnings.warn(
                "Paramerers startx and starty will not have an effect on setup")

        def _convert_size(value):
            if value is None:
                return None
            if isinstance(value, float):
                return {"type": "fraction", "value": value}
            if isinstance(value, int):
                return {"type": "pixel", "value": value}
            raise TypeError("width/height must be int, float, or None")

        payload = {
            "width":  _convert_size(width),
            "height": _convert_size(height),
        }

        _add_action("setupWindow", payload)

    def title(self, title):
        defaultrunner.callback("title", data=["turtle", title])

    # Our functions
    def onmove(self, fun, add=False):
        # we append a 0 for consistencty, however onmove is not mapped to a button
        funcstr = 'move'
        update_func(funcstr, fun, add)

    def add_status_bar(self, height):
        _add_action("addStatusBar", {"height": height})

    def set_status_text(self, text):
        _add_action("setStatusText", {"text": text})

    def get_key(self):
        self.listen()
        events = get_event_log(False)
        if events:
            for event in events[::-1]:
                if event['name'] == 'keypress':
                    return event['key']
                else:
                    return ""
        else:
            return ""

    def get_key_wait(self):
        self.listen()
        events = None
        set_event_mode(True)
        while not events:
            events = get_event_log(True)
            if events:
                i = 0
                while not events[i]['name'] == 'keypress':
                    i = i+1
                    if i >= len(events):
                        events = get_event_log(True)
                        i = 0
        set_event_mode(False)
        return events[i]['key']

    def is_key_pressed(self, key: str):
        return defaultrunner.callback("isKeyPressed", key=key, type="key")

    def get_key_code(self):
        self.listen()
        events = get_event_log(False)
        if events:
            for event in events[::-1]:
                if event['name'] == 'keypress':
                    return event['keyCode']
                else:
                    return ""
        else:
            return ""

    def get_key_code_wait(self):
        self.listen()
        events = None
        set_event_mode(True)
        while not events:
            events = get_event_log(True)
            if events:
                i = 0
                while not events[i]['name'] == 'keypress':
                    i = i+1
                    if i >= len(events):
                        events = get_event_log(True)
                        i = 0
        set_event_mode(False)
        return events[i]['keyCode']

    def is_key_code_pressed(self, key: int):
        return defaultrunner.callback("isKeyPressed", key=key, type="keyCode")


def Screen():
    """Return the singleton screen object.
    If none exists at the moment, create a new one and return it,
    else return the existing one."""
    if Turtle.screen is None:
        Turtle.screen = _Screen()
    return Turtle.screen

# Our functions

# @typechecked

# taken from cpython turtle https://github.com/python/cpython/blob/main/Lib/turtle.py


class Vec2D(tuple):
    """A 2 dimensional vector class, used as a helper class
    for implementing turtle graphics.
    May be useful for turtle graphics programs also.
    Derived from tuple, so a vector is a tuple!

    Provides (for a, b vectors, k number):
       a+b vector addition
       a-b vector subtraction
       a*b inner product
       k*a and a*k multiplication with scalar
       |a| absolute value of a
       a.rotate(angle) rotation
    """
    def __new__(cls, x, y):
        return tuple.__new__(cls, (x, y))

    def __add__(self, other):
        return Vec2D(self[0]+other[0], self[1]+other[1])

    def __mul__(self, other):
        if isinstance(other, Vec2D):
            return self[0]*other[0]+self[1]*other[1]
        return Vec2D(self[0]*other, self[1]*other)

    def __rmul__(self, other):
        if isinstance(other, int) or isinstance(other, float):
            return Vec2D(self[0]*other, self[1]*other)
        return NotImplemented

    def __sub__(self, other):
        return Vec2D(self[0]-other[0], self[1]-other[1])

    def __neg__(self):
        return Vec2D(-self[0], -self[1])

    def __abs__(self):
        return math.hypot(*self)

    def rotate(self, angle):
        """rotate self counterclockwise by angle
        """
        perp = Vec2D(-self[1], self[0])
        angle = math.radians(angle)
        c, s = math.cos(angle), math.sin(angle)
        return Vec2D(self[0]*c+perp[0]*s, self[1]*c+perp[1]*s)

    def __getnewargs__(self):
        return (self[0], self[1])


class Turtle:
    _pen = None
    screen = None
    _fullCircle = 360
    _pencolor = Color(0.0, 0.0, 0.0, 1.0)
    _fillcolor = Color(0.0, 0.0, 0.0, 1.0)

    def __init__(self, shape: str = None, undobuffersize: int = None, isvisible: bool = True):
        if undobuffersize:
            raise NotImplementedError()
        Screen()._turtlesList.append(self)
        global CURRENT_TURTLE_ID
        self.id = CURRENT_TURTLE_ID
        CURRENT_TURTLE_ID += 1
        self.isDisposedBool = False
        _add_action('makeTurtle', id=self.id)
        if not isvisible:
            _add_action("hideTurtle", id=self.id)
        if shape:
            if _dispatch_return_action("isShape", {"shape": shape}, id=self.id) or shape == "circle":
                _add_action("setShape", {"shape": shape}, self.id)
            else:
                raise NameError("invalid shape name")
        else:
            _add_action("setShape", {"shape": "classic"}, self.id)

    @classmethod
    def __resetTurtleClass__(cls):
        cls._pen = None
        cls.screen = None

    def clear(self, color=None):
        _add_action("clear", id=self.id)

    def clean(self, color=None):
        _add_action("clean", id=self.id)

    # Move and draw
    # @typechecked
    def forward(self, steps: float):
        '''
        move turtle steps pixels forward
        '''
        if steps is None:
            raise ValueError("Argument cannot be None")
        _add_action("moveTurtle", {"steps": steps}, self.id)
    fd = forward

    def backward(self, steps: float):
        '''
        move turtle steps pixels back
        '''
        _add_action("moveTurtle", {"steps": -steps}, self.id)
    back = backward
    bk = backward

    def right(self, deg: float):
        '''
        rotate Turtle by deg to the right
        '''
        rad = (deg/self._fullCircle) * math.pi * 2
        _add_action("rotateTurtle", {"rad": rad}, self.id)
    rt = right

    def left(self, deg: float):
        '''
        rotate Turtle by deg to the left
        '''
        rad = (deg/self._fullCircle) * math.pi * 2
        _add_action("rotateTurtle", {"rad": -rad}, self.id)
    lt = left

    def setposition(self, x: Union[float, Tuple[float, float]], y: Optional[float] = None):
        '''
        Set the absolute position of the turtle manually.
        '''
        if isinstance(x, Tuple) or isinstance(x, List) and len(x) == 2 and y == None:
            x, y = x
            _add_action("setPosition", {"x": x, "y": -y}, self.id)
        elif isinstance(x, (float, int)) and isinstance(y, (float, int)):
            _add_action("setPosition", {"x": x, "y": -y}, self.id)
        else:
            raise TypeError("invalid argument types")
    setpos = setposition
    goto = setposition

    def teleport(self, x: float = None, y: float = None, fill_gap: Optional[bool] = False):
        '''
        '''
        if isinstance(x, tuple) and y == None:
            x, y = x
            _add_action("teleport", {"x": x, "y": -y, "fillGap": fill_gap}, self.id)
        elif isinstance(x, (float, int)) and isinstance(y, (float, int)):
            _add_action("teleport", {"x": x, "y": -y, "fillGap": fill_gap}, self.id)
        elif isinstance(x, (float, int)) and y == None:
            y = self.position()[1]
            _add_action("teleport", {"x": x, "y": -y, "fillGap": fill_gap}, self.id)
        elif isinstance(y, (float, int)) and x == None:
            x = self.position()[0]
            _add_action("teleport", {"x": x, "y": -y, "fillGap": fill_gap}, self.id)
        else:
            raise TypeError("invalid argument types")

    def setx(self, x: float):
        '''
        set the absolute position of the x-coordinate of the turtle
        '''
        _add_action("setX", {"x": x}, self.id)

    def sety(self, y: float):
        '''
        set the absolute position of the x-coordinate of the turtle
        '''
        _add_action("setY", {"y": -y}, self.id)

    def setheading(self, deg: float):
        '''
        set the absolute heading of the turtle
        '''
        rad = (deg/self._fullCircle) * math.pi * 2
        _add_action("setHeading", {"rad": rad}, self.id)
    seth = setheading

    def home(self):
        '''
        return to the center and set the heading of the turtle to 0 so it's facing up
        '''
        self.setposition(0, 0)
        self.setheading(0)

    def circle(self, radius: float, extent: Optional[float] = None, steps: Optional[int] = None):
        '''
        draws an arc to the left with the given radius, angle and in the given steps
        '''
        if extent:
            rad = (extent/self._fullCircle) * math.pi * 2
        else:
            rad = math.pi*2
        _add_action("circle", {"radius": radius, "angleRad": rad, "steps": steps}, self.id)

    def dot(self, diameter=None, color=None):
        '''
        draws a filled circle
        '''
        if diameter != None and diameter < 0:
            raise Exception("diameter has to be positive")
        if diameter == None:
            diameter = -1
        lastColor = self._pencolor
        if color:
            self.pencolor(color)
            _add_action("dot", {"diameter": diameter}, self.id)
            self.pencolor(lastColor)
        else:
            _add_action("dot", {"diameter": diameter}, self.id)

    def stamp(self):
        '''
        stamp a copy of the turtle shape onto the canvas at the current position. return a stamp_id for that stamp
        '''
        return _dispatch_return_action("stamp", id=self.id)

    def clearstamp(self, stamp_id: int):
        '''
        delete stamp with given stampid
        '''
        _add_action("clearStamp", {"objID": stamp_id}, self.id)

    def clearstamps(self, stamp_ids: Optional[int] = None):
        '''
        delete all stamps if no args given
        -2 deletes the last two stamps
        2 deletes the first two stamps
        '''
        if stamp_ids == None:
            stamp_ids = 0
        _add_action("clearStamps", {"count": stamp_ids}, self.id)

    def undo(self, *args):
        raise NotImplementedError()

    def speed(self, newSpeed: Union[float, str] = None):
        '''
        taken from cpython turtle https://github.com/python/cpython/blob/main/Lib/turtle.py
        Return or set the turtle's speed 
        If input is a number greater than 10 or smaller than 0.5,
        speed is set to 0.
        Speedstrings  are mapped to speedvalues in the following way:
            'fastest' :  0
            'fast'    :  10
            'normal'  :  6
            'slow'    :  3
            'slowest' :  1
        '''
        speeds = {'fastest': 0, 'fast': 10,
                  'normal': 6, 'slow': 3, 'slowest': 1}

        if newSpeed or newSpeed == 0:
            if newSpeed in speeds:
                newSpeed = speeds[newSpeed]
            elif 0.5 <= newSpeed <= 10:
                newSpeed = int(round(newSpeed))
            else:
                newSpeed = 0
            newSpeed *= 4
            self.speed_100(newSpeed)
            return self
        else:
            turtle_speed = self.speed_100()
            return int(round(turtle_speed/4))

    def speed_100(self, newSpeed: int = None):
        if newSpeed == None:
            return _return_action("getSpeed", id=self.id)
        else:
            return _add_action("setSpeed", {"speed": newSpeed}, self.id)

    def position(self):
        '''
        returns the coordinates of the current turtle position
        '''
        posArray = _dispatch_return_action("getPosition", id=self.id)
        x = float(posArray[0])
        y = float(-posArray[1])
        return (Vec2D(x, y))
    pos = position

    # def dispose(self):
    #     self.isDisposedBool = True
    #     defaultrunner.callback("closeTab", data=["turtle"])

    def isDisposed(self):
        return self.isDisposedBool

    def towards(self, x: Union[float, Tuple[float, float]], y: Optional[float] = None):
        '''
        returns the angle between the line from turtle position to position specified by (x,y)
        '''
        if isinstance(x, Tuple) or isinstance(x, List) and len(x) == 2 and y == None:
            x, y = x
            angle = _dispatch_return_action("getTowards", {"x": x, "y": -y}, id=self.id)
            angle = (angle*self._fullCircle)/(math.pi*2)
            return angle
        elif isinstance(x, (float, int)) and isinstance(y, (float, int)):
            angle = _dispatch_return_action("getTowards", {"x": x, "y": -y}, id=self.id)
            angle = (angle*self._fullCircle)/(math.pi*2)
            return angle
        else:
            raise TypeError("invalid argument types")

    def xcor(self):
        '''
        return the global x-coordinate
        '''
        x = float(_dispatch_return_action("getX", id=self.id))
        return float(x)

    def ycor(self):
        '''
        return the global y-coordinate
        '''
        y = float(-_dispatch_return_action("getY", id=self.id))
        return float(y)

    def heading(self):
        '''
        return the current heading of the turtle
        the turtle's heading is zero at the start
        '''
        pixiheading = _dispatch_return_action("getHeading", id=self.id)
        pixiheading = (pixiheading*self._fullCircle)/(math.pi*2)
        return _round(-pixiheading % self._fullCircle)

    def distance(self,  x: Union[float, Tuple[float, float]], y: Optional[float] = None):
        '''
        returns the distance from turtle to (x,y)
        '''
        if hasattr(x, "position") and y is None:
            x, y = x.position()
            return float(_dispatch_return_action("getDistance", {"x": x, "y": -y}, self.id))
        if isinstance(x, Tuple) and y == None:
            x, y = x
            return float(_dispatch_return_action("getDistance", {"x": x, "y": -y}, self.id))
        elif isinstance(x, (float, int)) and isinstance(y, (float, int)):
            return float(_dispatch_return_action("getDistance", {"x": x, "y": -y}, self.id))
        else:
            raise TypeError("invalid argument types")

    # Setting and measurement
    def degrees(self, fullcircle: float = 360):
        '''
        Set angle measurement units, i.e. set number of “degrees” for a full circle. Default value is 360 degrees.
        '''
        self._fullCircle = fullcircle

    def radians(self):
        '''
        Set the angle measurement units to radians. Equivalent to degrees(2*math.pi).
        '''
        self._fullCircle = 2*math.pi
    # Drawing state

    def pendown(self):
        '''
        pull the pen down - drawing when moving
        '''
        _add_action("penDown", id=self.id)
    pd = pendown
    down = pendown

    def penup(self):
        '''
        pull the pen up - no drawing when moving
        '''
        _add_action("penUp", id=self.id)
    pu = penup
    up = penup

    def pensize(self, width: float = None):
        '''
        change the width of the pen
        '''
        if width == None:
            return _return_action("getPenSize", id=self.id)
        else:
            _add_action("setPenSize", {"width": width}, self.id)
    width = pensize

    def isdown(self):
        '''
        return a boolean which tells if the turtle is drawing
        '''
        return _dispatch_return_action("isDown", id=self.id)

    def color(self, *args):
        '''
        Set and get fill and pencolor.
        If called with 0 arguments: returns a tuple with pencolor and fillcolor.
        If called with 1 arguments: Sets fill and pencolor to specified color.
        If called with 2 arguments: Sets pencolor to first argument and second color to second argument. 
        '''
        if len(args) == 0:
            return (self.pencolor(), self.fillcolor())
        elif len(args) == 1:
            self.pencolor(args[0])
            self.fillcolor(args[0])
        elif len(args) == 2:
            self.pencolor(args[0])
            self.fillcolor(args[1])
        elif len(args) == 3:
            self.pencolor(*args)
            self.fillcolor(*args)
        else:
            raise ValueError("Invalid number of arguments")

    # Color control
    def pencolor(self, *args):
        '''
        Change color of the pen
        :param color: can either be the color as a string e.g 'black' or its hex code or "rgb(r, g, b)"
        '''
        if len(args) == 0:
            return self._pencolor
        else:
            color = make_color(*args)
            self._pencolor = color
            _add_action("setPenColor", {"color": color._export_pixi()}, self.id)

    def fillcolor(self, *args):
        '''
        change the color when filling
        :param color: can either be the color as a string e.g 'black' or its hex code or "rgb(r, g, b)"
        '''
        if len(args) == 0:
            return self._fillcolor
        else:
            color = make_color(*args)
            self._fillcolor = color
            _add_action("setFillColor", {"color": color._export_pixi()}, self.id)

    # Filling
    def filling(self):
        '''
        check if begin_fill was called
        '''
        return _dispatch_return_action("getFilling", id=self.id)

    def begin_fill(self):
        '''
        start recording all drawing-functions to be filled
        '''
        _add_action("beginFill", id=self.id)

    def end_fill(self):
        '''
        fill the shape drawn after the last call to begin_fill
        '''
        _add_action("endFill", id=self.id)

    # More drawing control
    def write(self, text: str, move=False, align='left', font=('arial', 8, 'normal')):
        '''
        writes text on the canvas at the turtle position.
        '''
        _add_action("write", {"text": text, "moveTo": move, "align": align, "font": font}, self.id)

    # Visibility
    def showturtle(self):
        '''
        Makes the turtle visible. Sets speed to 20.
        '''
        _add_action("showTurtle", id=self.id)
    st = showturtle

    def hideturtle(self):
        '''
        Makes the turtle invisible. Sets speed to -1.
        '''
        _add_action("hideTurtle", id=self.id)
    ht = hideturtle

    def isvisible(self):
        '''
        return True if the turtle is shown, False if it’s hidden
        '''
        return _dispatch_return_action("isVisible", id=self.id)

    # Appearance
    def shape(self, shape: str = None):
        """Set turtle shape to shape with given name / return current shapename.

        Optional argument:
        name -- a string, which is a valid shapename

        Set turtle shape to shape with given name or, if name is not given,
        return name of current shape.
        Shape with name must exist in the TurtleScreen's shape dictionary.
        Initially there are the following polygon shapes:
        'arrow', 'turtle', 'circle', 'square', 'triangle', 'classic'.
        To learn about how to deal with shapes see Screen-method register_shape.

        Example (for a Turtle instance named turtle):
        >>> turtle.shape()
        'arrow'
        >>> turtle.shape("turtle")
        >>> turtle.shape()
        'turtle'
        """
        if shape:
            if _dispatch_return_action("isShape", {"shape": shape}, id=self.id) or shape == "circle":
                _add_action("setShape", {"shape": shape}, self.id)
            else:
                raise NameError("invalid shape name")
        else:
            return _dispatch_return_action("getShape", id=self.id)

    def resizemode(self, rmode: str = None):
        raise NotImplementedError()

    def shapesize(self, *args):
        raise NotImplementedError()
    turtlesize = shapesize

    def shearfactor(self, *args):
        raise NotImplementedError()

    def settiltangle(self, *args):
        raise NotImplementedError()

    def tiltangle(self, *args):
        raise NotImplementedError()

    def tilt(self, *args):
        raise NotImplementedError()

    def shapetransform(self, *args):
        raise NotImplementedError()

    def get_shapepoly(self):
        """Return the current shape polygon as tuple of coordinate pairs.

        No argument.

        Examples (for a Turtle instance named turtle):
        >>> turtle.shape("square")
        >>> turtle.shapetransform(4, -1, 0, 2)
        >>> turtle.get_shapepoly()
        ((50, -20), (30, 20), (-50, 20), (-30, -20))

        """
        return _dispatch_return_action("getShapePoly", id=self.id)

    # Special Methods
    def begin_poly(self, *args):
        raise NotImplementedError()

    def end_poly(self, *args):
        raise NotImplementedError()

    def get_poly(self, *args):
        raise NotImplementedError()

    def clone(self):
        """
        Create and return a clone of the turtle with same position, heading
        and turtle properties.
        """

        current_shape = self.shape()
        current_pos = self.position()           
        current_heading = self.heading()        
        current_pen_down = self.isdown()
        current_pen_size = self.pensize()
        current_speed = self.speed_100()
        current_visible = self.isvisible()

        # Create the new turtle. __init__ handles makeTurtle + id assignment
        # and appends it to Screen()._turtlesList.
        turtleClone = Turtle(shape=current_shape if current_shape else None,
                isvisible=False)

        # Share angle-unit setting (degrees vs radians vs custom fullCircle)
        turtleClone._fullCircle = self._fullCircle

        # Colors: copy the cached Color objects and push them to the canvas
        turtleClone._pencolor = self._pencolor
        turtleClone._fillcolor = self._fillcolor
        turtleClone.pencolor(turtleClone._pencolor)
        turtleClone.fillcolor(turtleClone._fillcolor)

        # Pen size
        turtleClone.pensize(current_pen_size)

        # Speed (use the raw 0-100 channel to avoid the speed() remapping)
        turtleClone.speed_100(current_speed)

        # Move clone to the same place WITHOUT drawing a line.
        # teleport() takes user coordinates and flips y internally.
        turtleClone.penup()
        turtleClone.teleport(current_pos[0], current_pos[1], fill_gap=False)
        turtleClone.setheading(current_heading)
        if current_pen_down:
            turtleClone.pendown()
        if current_visible:
            turtleClone.showturtle()
        return turtleClone    

    def getturtle(self, *args):
        raise NotImplementedError()
    getpen = getturtle

    def getscreen(self, *args):
        raise NotImplementedError()

    def setundobuffer(self, *args):
        raise NotImplementedError()

    def undobufferentries(self, *args):
        raise NotImplementedError()

    # Events
    onclick = _Screen.onclick
    onrelease = _Screen.onrelease
    ondrag = _Screen.ondrag
    onmove = _Screen.onmove

    # Our Methods
    def get_pixel_color(self):
        '''
        return the color the turtle is standing on
        '''
        color = list(
            map(float, _dispatch_return_action("getPixelColor", id=self.id)))
        return make_color(*color)

    def get_pixel_color_str(self):
        '''
        return the color string of the color the turtle is standing on
        '''
        return self.get_pixel_color().colorstr

    def save_playground(self, fileName=None, imgType=None):
        if imgType == "png" or imgType == "jpeg" or imgType == "webp" or imgType == None:
            _add_action("savePlayground", {"name": fileName, "extension": imgType}, id=self.id)
        else:
            raise TypeError("invalid image type")


Pen = Turtle


def get_event_log(blocking: bool = True):
    eventLog = _return_action("getEventLog", {"blocking": blocking})
    return eventLog.to_py()


def set_event_mode(state: bool):
    _return_action("setEventMode", {"state": state})


def update_func(funcstr: str, fun, add=False):
    if fun:
        if add:
            func1 = EVENT_FUNC_DICT[funcstr]
            func2 = fun

            def newfunc(*args):
                func1(*args)
                func2(*args)
            EVENT_FUNC_DICT[funcstr] = newfunc
        else:
            EVENT_FUNC_DICT[funcstr] = fun
    else:
        try:
            EVENT_FUNC_DICT.pop(funcstr)
        except:
            pass


class Shape(object):
    """Data structure modeling shapes.

    attribute _type is one of "polygon", "image", "compound"
    attribute _data is - depending on _type a poygon-tuple,
    an image or a list constructed using the addcomponent method.
    """

    def __init__(self, type_, data=None):
        self._type = type_
        if type_ == "polygon":
            if isinstance(data, list):
                data = tuple(data)
        elif type_ == "image":
            if isinstance(data, str):
                if data.lower().endswith(".gif") and isfile(data):
                    data = _Screen._image(data)
                # else data assumed to be PhotoImage
        elif type_ == "compound":
            data = []
        else:
            raise TypeError("There is no shape type %s" % type_)
        self._data = data

    def addcomponent(self, poly: tuple, fill, outline=None):
        """Add component to a shape of type compound.

        Arguments: poly is a polygon, i. e. a tuple of number pairs.
        fill is the fillcolor of the component,
        outline is the outline color of the component.

        call (for a Shapeobject namend s):
        --   s.addcomponent(((0,0), (10,10), (-10,10)), "red", "blue")

        Example:
        >>> poly = ((0,0),(10,-5),(0,10),(-10,-5))
        >>> s = Shape("compound")
        >>> s.addcomponent(poly, "red", "blue")
        >>> # .. add more components and then use register_shape()
        """
        if self._type != "compound":
            raise TurtleGraphicsError("Cannot add component to %s Shape"
                                      % self._type)
        if outline is None:
            outline = fill
        self._data.append([poly, fill, outline])


# Adapted from turtle.py
_tg_classes = ['ScrolledCanvas', 'TurtleScreen', 'Screen',
               'RawTurtle', 'Turtle', 'RawPen', 'Pen', 'Shape', 'Vec2D']
_tg_turtle_functions = [method for method in dir(
    Turtle) if (method.startswith('_') or method in ["onclick", "onrelease", "ondrag", "onmove"]) is False]
_tg_screen_functions = [method for method in dir(
    _Screen) if method.startswith('_') is False]
_tg_utilities = ['write_docstringdict', 'done']

# __all__ = (_tg_classes + _tg_screen_functions + _tg_turtle_functions +
#            _tg_utilities + ['Terminator'])

_alias_list = ['addshape', 'backward', 'bk', 'fd', 'ht', 'lt', 'pd', 'pos',
               'pu', 'rt', 'seth', 'setpos', 'setposition', 'st',
               'turtlesize', 'up', 'width']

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
        try:
            method = getattr(cls, methodname)
            pl1, pl2 = getmethparlist(method)
            if pl1 == "":
                print(">>>>>>", pl1, pl2)
                continue
            defstr = __func_body.format(obj=obj, init=init, name=methodname,
                                        paramslist=pl1, argslist=pl2)
            exec(defstr, globals())
            globals()[methodname].__doc__ = docrevise(method.__doc__)
        except:
            pass


_make_global_funcs(_tg_screen_functions, _Screen,
                   'Turtle.screen', 'Screen()', _screen_docrevise)
_make_global_funcs(_tg_turtle_functions, Turtle,
                   'Turtle._pen', 'Turtle()', _turtle_docrevise)
done = mainloop
