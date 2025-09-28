import time
import math
from runner.runner import defaultrunner
from typing import List, Union, Tuple, Optional
from TigerPython import Color, makeColor as make_color
import inspect
from .param import *
import sys
# from typeguard import typechecked

BUFFER_SIZE = 1
TURTLE_BUFFER = []
VALID_MODES = ['standard', 'logo']
EVENT_FUNC_DICT = dict()
CURRENT_TURTLE_ID = 0


def reset(dispatch=True):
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


def _dispatch_buffer():
    '''
    Sends content of the buffer to PIXIJS to execute turtle movement on the Canvas
    '''
    if len(TURTLE_BUFFER) > 0:
        turtleBufferTmp = TURTLE_BUFFER.copy()
        TURTLE_BUFFER.clear()
        return defaultrunner.callback('turtle', data=turtleBufferTmp)


def _add_action(command, args=None, id=None):
    '''
    Adds an action to the turtle buffer. the buffer is dispatched when a limit is reached.
    Normally buffersize is 1. However, for animations, this is needed for performance.
    '''
    TURTLE_BUFFER.append([command, args, id])
    if len(TURTLE_BUFFER) >= BUFFER_SIZE:
        _dispatch_buffer()


def _return_action(command, args=None, id=None):
    '''
    This is used to bypass dispatching the buffer update to query key or mouse events
    '''
    return defaultrunner.callback('turtle', data=[[command, args, id]])


def _dispatch_return_action(command, args=None, id=None):
    _dispatch_buffer()
    TURTLE_BUFFER.append([command, args, id])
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
    if Turtle._screen is None:
        Turtle._screen = _Screen()
    return Turtle._screen

# Window control


class _Screen:
    _turtlesList = []
    auto_repaint = True

    def __init__(self):
        if Turtle._screen is None:
            _add_action(INITCANVAS)

    # Canvas Functions
    def clearscreen(self):
        '''
        erases the traces and sets turtle back to starting position
        '''
        reset(False)
    clear = clearscreen

    def bgcolor(self, *args):
        color = make_color(*args)._export_pixi()
        _add_action(SCREENCOLOR, color)

    def bgpic(self, *args):
        raise NotImplementedError()

    def resetscreen(self, *args):
        raise NotImplementedError()
    # reset = resetscreen

    def screensize(self, *args):
        raise NotImplementedError()

    def setworldcoordinates(self, *args):
        raise NotImplementedError()

    # Animation control
    def delay(self, duration: float):
        '''
        delay turtle by duration seconds
        '''
        start = time.time()
        if duration < 0:
            raise Exception("delay can only be used with positive numbers")
        if self.auto_repaint:
            _dispatch_buffer()
        if len(EVENT_FUNC_DICT) > 0:
            self._handle_events(False)
        end = time.time()
        duration = max(duration - (end - start), 0)
        time.sleep(duration/1000)

    def update(self):
        """
        rendert den Bildschirm (nach dem Ausschalten des automatischen Rendering)
        """
        _add_action(UPDATE)
        _dispatch_buffer()

    def tracer(self, n=0, delay=0, hideturtle=False):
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
        _add_action(TRACER, [n, delay])

    keydict = {
        "Right": "ArrowRight",
        "Left": "ArrowLeft",
        "Down": "ArrowDown",
        "Up": "ArrowUp",
    }
    # screen events

    def onkey(self, fun, key):
        if key in self.keydict:
            key = self.keydict[key]
        funcstr = 'keyup' + key
        update_func(funcstr, fun, False)
    onkeyrelease = onkey

    def onkeypress(self, fun, key):
        funcstr = 'keypress' + key
        update_func(funcstr, fun, False)

    def listen(self):
        _add_action(FOCUS)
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
        set_event_mode(True)
        while len(EVENT_FUNC_DICT) > 0:
            self._handle_events(True)
        set_event_mode(False)

    # Settings and special methods
    def mode(self, mode=None):
        '''
        Select turtle mode. Valid modes are "standard" and "logo".
        '''
        if mode is None:
            return _dispatch_return_action(GETMODE)
        elif mode in VALID_MODES:
            _add_action(SETMODE, mode)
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
        return _dispatch_return_action(WINDOWDIMS)[1]

    def window_width(self, *args):
        return _dispatch_return_action(WINDOWDIMS)[0]

    # input methods
    def textinput(self, title: str, prompt: str = ''):
        return input(title + " " + prompt)

    def numinput(self, title: str, prompt: str = ''):
        return float(input(title + " " + prompt))

    # Methods specific to screen
    def bye(self):
        _dispatch_buffer()
        Turtle._screen = None

    # Events
    def onclick(self, fun, btn=1, add=False):
        funcstr = 'click' + str(btn)
        update_func(funcstr, fun, add)
    onscreenclick = onclick

    def ondrag(self, fun, btn=1, add=False):
        funcstr = 'drag' + str(btn)
        update_func(funcstr, fun, add)

    def exitonclick(self, *args):
        raise NotImplementedError()

    def setup(self, *args):
        raise NotImplementedError()

    def title(self, title):
        defaultrunner.callback("title", data=["turtle", title])

    # Our functions
    def onmove(self, fun, add=False):
        # we append a 0 for consistencty, however onmove is not mapped to a button
        funcstr = 'move'
        update_func(funcstr, fun, add)

    def add_status_bar(self, height):
        _add_action(ADDSTATUSBAR, height)

    def set_status_text(self, text):
        _add_action(SETSTATUSTEXT, text)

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
    if Turtle._screen is None:
        Turtle._screen = _Screen()
    return Turtle._screen

# Our functions

# @typechecked


class Turtle:
    _pen = None
    _screen = None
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
        _add_action(MAKE, id=self.id)
        if not isvisible:
            _add_action(HIDETURTLE, 1, self.id)
        if shape:
            if _dispatch_return_action(ISSHAPE, shape, id=self.id) or shape == "circle":
                _add_action(SHAPE, shape, self.id)
            else:
                raise NameError("invalid shape name")
        else:
            _add_action(SHAPE, "classic", self.id)

    @classmethod
    def __resetTurtleClass__(cls):
        cls._pen = None
        cls._screen = None

    def clear(self, color=None):
        _add_action(CLEAR, id=self.id)

    def clean(self, color=None):
        _add_action(CLEAN, id=self.id)

    # Move and draw
    # @typechecked
    def forward(self, steps: float):
        '''
        move turtle steps pixels forward
        '''
        _add_action(MOVE, steps, self.id)
    fd = forward

    def backward(self, steps: float):
        '''
        move turtle steps pixels back
        '''
        # return defaultrunner.callback('turtle', data=[MOVE, -steps])
        _add_action(MOVE, -steps, self.id)
    back = backward
    bk = backward

    def right(self, deg: float):
        '''
        rotate Turtle by deg to the right
        '''
        rad = (deg/self._fullCircle) * math.pi * 2
        # return defaultrunner.callback('turtle', data=[ROTATE, deg])
        _add_action(ROTATE, rad, self.id)
    rt = right

    def left(self, deg: float):
        '''
        rotate Turtle by deg to the left
        '''
        rad = (deg/self._fullCircle) * math.pi * 2
        # return defaultrunner.callback('turtle', data=[ROTATE, -deg])
        _add_action(ROTATE, -rad, self.id)
    lt = left

    def setposition(self, x: Union[float, Tuple[float, float]], y: Optional[float] = None):
        '''
        Set the absolute position of the turtle manually.
        '''
        if isinstance(x, Tuple) or isinstance(x, List) and len(x) == 2 and y == None:
            x, y = x
            _add_action(SETPOSITION, [x, -y], self.id)
        elif isinstance(x, (float, int)) and isinstance(y, (float, int)):
            _add_action(SETPOSITION, [x, -y], self.id)
        else:
            raise TypeError("invalid argument types")
    setpos = setposition
    goto = setposition

    def teleport(self, x: Union[float, Tuple[float, float]], y: Optional[float] = None, fill_gap: Optional[bool] = False):
        '''
        '''
        if isinstance(x, Tuple) and y == None:
            x, y = x
            _add_action(TELEPORT, [x, -y, fill_gap], self.id)
        elif isinstance(x, (float, int)) and isinstance(y, (float, int)):
            _add_action(TELEPORT, [x, -y, fill_gap], self.id)
        else:
            raise TypeError("invalid argument types")

    def setx(self, x: float):
        '''
        set the absolute position of the x-coordinate of the turtle
        '''
        _add_action(SETX, x, self.id)

    def sety(self, y: float):
        '''
        set the absolute position of the x-coordinate of the turtle
        '''
        _add_action(SETY, -y, self.id)

    def setheading(self, deg: float):
        '''
        set the absolute heading of the turtle
        '''
        rad = (deg/self._fullCircle) * math.pi * 2
        _add_action(SETHEADING, rad, self.id)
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
        _add_action(CIRCLE, [radius, rad, steps], self.id)

    def dot(self, diameter=None):
        '''
        draws a filled circle
        '''
        if diameter != None and diameter < 0:
            raise Exception("diameter has to be positive")
        if diameter == None:
            diameter = -1
        _add_action(DOT, diameter, self.id)

    def stamp(self):
        '''
        stamp a copy of the turtle shape onto the canvas at the current position. return a stamp_id for that stamp
        '''
        return _dispatch_return_action(STAMP, id=self.id)

    def clearstamp(self, stamp_id: int):
        '''
        delete stamp with given stampid
        '''
        _add_action(CLEARSTAMP, stamp_id, self.id)

    def clearstamps(self, stamp_ids: Optional[int] = None):
        '''
        delete all stamps if no args given 
        -2 deletes the last two stamps
        2 deletes the first two stamps
        '''
        _add_action(CLEARSTAMPS, stamp_ids, self.id)

    def undo(self, *args):
        raise NotImplementedError()

    def speed(self, newSpeed: float):
        '''
        sets the speed of the turtle movement 
        :param newSpeed: (1 to 1000, default 500) With speed (-1) the turtle moves the fastest (without animation)
        '''
        _add_action(SPEED, newSpeed, self.id)

    # Tell Turtle's state

    def position(self):
        '''
        returns the coordinates of the current turtle position
        '''
        posArray = _dispatch_return_action(POSITION, id=self.id)
        x = float(posArray[0])
        y = float(-posArray[1])
        return (x, y)
    pos = position

    def towards(self, x: Union[float, Tuple[float, float]], y: Optional[float] = None):
        '''
        returns the angle between the line from turtle position to position specified by (x,y)
        '''
        if isinstance(x, Tuple) or isinstance(x, List) and len(x) == 2 and y == None:
            x, y = x
            angle = _dispatch_return_action(TOWARDS, [x, -y], id=self.id)
            angle = (angle*self._fullCircle)/(math.pi*2)
            return angle
        elif isinstance(x, (float, int)) and isinstance(y, (float, int)):
            angle = _dispatch_return_action(TOWARDS, [x, -y], id=self.id)
            angle = (angle*self._fullCircle)/(math.pi*2)
            return angle
        else:
            raise TypeError("invalid argument types")

    def xcor(self):
        '''
        return the global x-coordinate
        '''
        x = float(_dispatch_return_action(XCOR, id=self.id))
        return float(x)

    def ycor(self):
        '''
        return the global y-coordinate
        '''
        y = float(-_dispatch_return_action(YCOR, id=self.id))
        return float(y)

    def heading(self):
        '''
        return the current heading of the turtle
        the turtle's heading is zero at the start
        '''
        pixiheading = _dispatch_return_action(HEADING, id=self.id)
        pixiheading = (pixiheading*self._fullCircle)/(math.pi*2)
        return _round(-pixiheading % self._fullCircle)

    def distance(self,  x: Union[float, Tuple[float, float]], y: Optional[float] = None):
        '''
        returns the distance from turtle to (x,y)
        '''
        if isinstance(x, Tuple) and y == None:
            x, y = x
            return float(_dispatch_return_action(DISTANCE, [x, -y], self.id))
        elif isinstance(x, (float, int)) and isinstance(y, (float, int)):
            return float(_dispatch_return_action(DISTANCE, [x, -y], self.id))
        else:
            raise TypeError("invalid argument types")

    # Setting and measurement
    def degrees(self, fullcircle=360):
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
        _add_action(PEN, True, self.id)
    pd = pendown
    down = pendown

    def penup(self):
        '''
        pull the pen up - no drawing when moving
        '''
        _add_action(PEN, False, self.id)
    pu = penup
    up = penup

    def pensize(self, width: float):
        '''
        change the width of the pen
        '''
        _add_action(PENSIZE, width, self.id)
    width = pensize

    def isdown(self):
        '''
        return a boolean which tells if the turtle is drawing
        '''
        return _dispatch_return_action(ISDOWN, id=self.id)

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
            if len(args) == 1:
                args = args[0]
            self._pencolor = color
            _add_action(PENCOLOR, color._export_pixi(), self.id)

    def fillcolor(self, *args):
        '''
        change the color when filling
        :param color: can either be the color as a string e.g 'black' or its hex code or "rgb(r, g, b)"
        '''
        if len(args) == 0:
            return self._fillcolor
        else:
            color = make_color(*args)
            if len(args) == 1:
                args = args[0]
            self._fillcolor = color
            _add_action(FILLCOLOR, color._export_pixi(), self.id)

    # Filling
    def filling(self):
        '''
        check if begin_fill was called
        '''
        return _dispatch_return_action(FILLING, id=self.id)

    def begin_fill(self):
        '''
        start recording all drawing-functions to be filled
        '''
        _add_action(BEGINFILL, id=self.id)

    def end_fill(self):
        '''
        fill the shape drawn after the last call to begin_fill
        '''
        _add_action(ENDFILL, id=self.id)

    # More drawing control
    def write(self, text: str, move=False, align='left', font=('arial', 8, 'normal')):
        '''
        writes text on the canvas at the turtle position.
        '''
        _add_action(WRITE, [text, move, align, font], self.id)

    # Visibility
    def showturtle(self):
        '''
        Makes the turtle visible. Sets speed to 20.
        '''
        _add_action(HIDETURTLE, 0, self.id)
    st = showturtle

    def hideturtle(self):
        '''
        Makes the turtle invisible. Sets speed to -1.
        '''
        _add_action(HIDETURTLE, 1, self.id)
    ht = hideturtle

    def isvisible(self):
        '''
        return True if the turtle is shown, False if it’s hidden
        '''
        return _dispatch_return_action(ISVISIBLE, id=self.id)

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
            if _dispatch_return_action(ISSHAPE, shape, id=self.id) or shape == "circle":
                _add_action(SHAPE, shape, self.id)
            else:
                raise NameError("invalid shape name")
        else:
            return _dispatch_return_action(GETSHAPE, id=self.id)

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
        return _dispatch_return_action(GET_SHAPEPOLY, id=self.id)

    # Special Methods
    def begin_poly(self, *args):
        raise NotImplementedError()

    def end_poly(self, *args):
        raise NotImplementedError()

    def get_poly(self, *args):
        raise NotImplementedError()

    def clone(self, *args):
        raise NotImplementedError()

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
    ondrag = _Screen.ondrag
    onmove = _Screen.onmove

    # Our Methods
    def get_pixel_color(self):
        '''
        return the color the turtle is standing on
        '''
        color = list(
            map(float, _dispatch_return_action(GETPIXELCOLOR, id=self.id)))
        return make_color(*color)

    def get_pixel_color_str(self):
        '''
        return the color string of the color the turtle is standing on
        '''
        return self.get_pixel_color().colorstr

    def save_playground(self, fileName=None, imgType=None):
        if imgType == "png" or imgType == "jpeg" or imgType == "webp" or imgType == None:
            _add_action(SAVEPLAYGROUND, [fileName, imgType], id=self.id)
        else:
            raise TypeError("invalid image type")


Pen = Turtle


def get_event_log(blocking: bool = True):
    eventLog = _return_action(GETEVENTLOG, blocking)
    return eventLog.to_py()


def set_event_mode(state: bool):
    _return_action(SETEVENTMODE, state)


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

    def addcomponent(self, poly, fill, outline=None):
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
    Turtle) if (method.startswith('_') or method in ["onclick", "ondrag", "onmove"]) is False]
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
                   'Turtle._screen', 'Screen()', _screen_docrevise)
_make_global_funcs(_tg_turtle_functions, Turtle,
                   'Turtle._pen', 'Turtle()', _turtle_docrevise)
done = mainloop
