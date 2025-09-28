from pyomqtt import Client
from random import randint
from . randomArgs import *
from . typeHelper import *
from . constants import *


class ClientDisconnectedError(Exception):
    """Occurs if the client was unexpectedly disconnected"""

    def __init__(self, message) -> None:
        super().__init__(message)


class NotSupported(Exception):
    """Occurs if the feature isn't yet, or can't be implemented"""

    def __init__(self, functionName) -> None:
        super().__init__(f"function {functionName} is currently not supported")


class InvalidCardType(Exception):
    """Occurs if the connected card does not support the called function"""

    def __init__(self, hardwareName) -> None:
        super().__init__(f"{hardwareName} does not implement this function")


def actionID(id):
    def wrapper(func):
        func.actionID = id
        return func
    return wrapper


def testParam(generator):
    def wrapper(func):
        func.paramGenerator = generator
        return func
    return wrapper


def hardwareNotSupported(ids):
    def wrapper(func):
        func.notSupported = ids
        return func
    return wrapper


sessionID: str
client: Client = Client()
cardType: int = -1


def setID(ID: str):
    global sessionID
    sessionID = ID


def getID() -> str:
    global sessionID
    return sessionID


def setCardType(newType: int):
    global cardType
    cardType = int(newType)


@actionID(110)
def getCardType() -> str:
    global cardType
    if cardType == -1:
        cardType = client.request(getCardType.actionID)
    match int(cardType):
        case 0:
            return "galaxy"
        case 1:
            return "artwork"
        case 2:
            return "science"
        case 3:
            return "science+"
        case 4:
            return "connect"
    return "unknown"


def resetCardType():
    global cardType
    cardType = - 1


def cardCheck(notSupportedList: list[str]):
    cardType = getCardType()
    if (cardType in notSupportedList) or cardType == 'unknown':
        raise InvalidCardType(cardType)


@actionID(0)
def greet() -> str:
    """Greet the Oxocard and get a greeting back

    Returns:
        str: Greeting from the Oxocard
    """
    result = client.request(greet.actionID)
    return result


@actionID(1)
@hardwareNotSupported(["galaxy", "artwork"])
def getTemperature() -> float:
    """Get the temperature 

    Returns:
        float: temperature in C°
    """
    cardCheck(getTemperature.notSupported)
    result = client.request(getTemperature.actionID)
    return float(result)


@actionID(2)
@hardwareNotSupported(["galaxy", "artwork"])
def getRelativeHumidity() -> float:
    """Get the relative humidty

    Returns:
        float: humidity in %
    """
    cardCheck(getRelativeHumidity.notSupported)
    result = client.request(getRelativeHumidity.actionID)
    return float(result)


@actionID(3)
@hardwareNotSupported(["galaxy", "artwork"])
def getAbsoluteHumidity() -> float:
    """Get the absolute humidtiy

    Returns:
        float: humidity in g/m^3
    """
    cardCheck(getAbsoluteHumidity.notSupported)
    result = client.request(getAbsoluteHumidity.actionID)
    return float(result)


@actionID(4)
@hardwareNotSupported(["galaxy", "artwork", "connect"])
def getPressure() -> float:
    """Get the barimetric pressure

    Returns:
        float: barimetric pressure in mbar
    """
    cardCheck(getPressure.notSupported)
    result = client.request(getPressure.actionID)
    return float(result)


@actionID(5)
@hardwareNotSupported(["galaxy", "artwork", "connect"])
def getAmbientRGB() -> list[int]:
    """Get the ambient color 

    Returns:
        list[int]: rgb values of the color
    """
    cardCheck(getAmbientRGB.notSupported)
    result = eval(client.request(getAmbientRGB.actionID))
    return result


@actionID(6)
@hardwareNotSupported(["galaxy", "artwork", "connect"])
def getAmbientIR() -> int:
    """Get the current infrared strength

    Returns:
        int: strength of the infrared in range 0-2^18
    """
    cardCheck(getAmbientIR.notSupported)
    result = client.request(getAmbientIR.actionID)
    return int(result)


@actionID(7)
@hardwareNotSupported(["galaxy", "artwork", "connect"])
def getAmbientLux() -> int:
    """Get the amount of ambient light

    Returns:
        int: ambient light in lux
    """
    cardCheck(getAmbientLux.notSupported)
    result = client.request(getAmbientLux.actionID)
    return int(result)


@actionID(8)
@hardwareNotSupported(["galaxy", "artwork"])
def getCO2() -> float:
    """Get the amount of CO2

    Returns:
        float: CO2 in parts per million
    """
    cardCheck(getCO2.notSupported)
    result = client.request(getCO2.actionID)
    return float(result)


@actionID(9)
@hardwareNotSupported(["galaxy", "artwork", "connect"])
def getIAQ() -> float:
    """Get the indoor air quality

    Returns:
        float: IAQ index
            0-2 : very good
            2-3 : good
            3-4 : fine
            4-5 : bad
            5+  : very bad
    """
    cardCheck(getIAQ.notSupported)
    result = client.request(getIAQ.actionID)
    return float(result)


@actionID(10)
@hardwareNotSupported(["galaxy", "artwork", "science+", "connect"])
def getTVOC() -> float:
    """Get the total volatile compounds

    Returns:
        float: volatile compounds in mg/m^3
            0-0.3    : very good
            0.3-1.0  : good
            1.0-3.0  : fine
            3.0-10.0 : bad
            10.0+    : very bad
    """
    cardCheck(getTVOC.notSupported)
    result = client.request(getTVOC.actionID)
    return float(result)


@actionID(11)
@hardwareNotSupported(["galaxy", "artwork", "science", "connect"])
def getVOC() -> float:
    """Get the volatile compounds

    Returns:
        float: raw volatile compounds value
    """
    cardCheck(getVOC.notSupported)
    result = client.request(getVOC.actionID)
    return float(result)


@actionID(12)
@hardwareNotSupported(["galaxy", "artwork", "science"])
def getVOCIndex() -> float:
    """Get the volatile compounds index

    Returns:
        float: index between 0-500
    """
    cardCheck(getVOCIndex.notSupported)
    result = client.request(getVOCIndex.actionID)
    return float(result)


@actionID(13)
@hardwareNotSupported(["galaxy", "artwork", "science"])
def getNOx() -> float:
    """Get the amount of nitrogen-oxide molecules

    Returns:
        float: NO value
    """
    cardCheck(getNOx.notSupported)
    result = client.request(getNOx.actionID)
    return float(result)


@actionID(14)
@hardwareNotSupported(["galaxy", "artwork", "science"])
def getNOxIndex() -> float:
    """Get the nitrogen-oxide index

    Returns:
        float: index between 0-500
    """
    cardCheck(getNOxIndex.notSupported)
    result = client.request(getNOxIndex.actionID)
    return float(result)


@actionID(15)
@hardwareNotSupported(["galaxy", "artwork", "science", "connect"])
def getTOF8x8() -> list[int]:
    """Get a depth image

    Returns:
        list[int]: Depth image of 8x8 pixels, the values correspond to a measured distance in mm
    """
    cardCheck(getTOF8x8.notSupported)
    result = client.request(getTOF8x8.actionID)
    nested_arr = []
    for i in range(8):
        sub_arr = result[i*8:i*8+7]
        nested_arr.append(sub_arr)
    return nested_arr


@actionID(16)
@hardwareNotSupported(["galaxy", "artwork", "science", "connect"])
def getTOF4x4() -> list[int]:
    """Get a depth image

    Returns:
        list[int]: Depth image of 4x4 pixels, the values correspond to a measured distance in mm
    """
    cardCheck(getTOF4x4.notSupported)
    result = client.request(getTOF4x4.actionID)
    nested_arr = []
    for i in range(4):
        sub_arr = result[i*4:i*4+3]
        nested_arr.append(sub_arr)
    return nested_arr


@actionID(17)
@hardwareNotSupported(["galaxy", "artwork", "science+", "connect"])
def getETOH() -> float:
    """Get the amount of ethanol

    Returns:
        float: Amount of ethanol
    """
    cardCheck(getETOH.notSupported)
    result = client.request(getETOH.actionID)
    return float(result)


@actionID(18)
@hardwareNotSupported(["galaxy", "artwork", "connect"])
def getMicrophoneAmplitude() -> int:
    """Get the dominant amplitude of noise

    Returns:
        int: amplitude as int value
    """
    cardCheck(getMicrophoneAmplitude.notSupported)
    result = client.request(getMicrophoneAmplitude.actionID)
    return int(result)


@actionID(19)
@hardwareNotSupported(["galaxy", "artwork", "connect"])
def getMicrophoneDecibel() -> int:
    """Get the current amount of noise

    Returns:
        int: noise in decibel
    """
    cardCheck(getMicrophoneDecibel.notSupported)
    result = client.request(getMicrophoneDecibel.actionID)
    return int(result)


@actionID(20)
@hardwareNotSupported(["galaxy", "artwork", "connect"])
def getMicFrequency() -> int:
    """Get the dominant frequency of the microphone

    Returns:
        int: frequency in Hz
    """
    cardCheck(getMicFrequency.notSupported)
    result = client.request(getMicFrequency.actionID)
    return int(result)


@actionID(21)
@testParam([randbyte, randbyte, randbyte])
def background(r: int, g: int, b: int):
    """Draws the background of the screen

    Args:
        r (int): red component (0-255)
        g (int): green component (0-255)
        b (int): blue component (0-255)
    """
    rgb = rgbCheck([r, g, b])
    client.request(background.actionID, rgb, batchExec=True)


@actionID(22)
@testParam([randbyte, randbyte, randbyte])
def backgroundHSV(h: int, s: int, v: int):
    """Draws the background of the screen

    Args:
        h (int): hue component (0-255)
        s (int): saturation component (0-255)
        v (int): value component (0-255)
    """
    hsv = rgbCheck([h, s, v])
    client.request(backgroundHSV.actionID, hsv, batchExec=True)


@actionID(23)
@testParam([randbyte, randbyte, randbyte])
def stroke(r: int, g: int, b: int):
    """Sets the color of th stroke

    Args:
        r (int): red component (0-255)
        g (int): green component (0-255)
        b (int): blue component (0-255)
    """
    rgb = rgbCheck([r, g, b])
    client.request(stroke.actionID, rgb, batchExec=True)


@actionID(24)
@testParam([randbyte, randbyte, randbyte])
def strokeHSV(h: int, s: int, v: int):
    """Sets the color of th stroke

    Args:
        h (int): hue component (0-255)
        s (int): saturation component (0-255)
        v (int): value component (0-255)
    """
    hsv = rgbCheck([h, s, v])
    client.request(strokeHSV.actionID, hsv, batchExec=True)


@actionID(25)
@testParam([randint])
def strokeWeight(weight: int):
    """Sets the thickness of the stroke

    Args:
        weight (int): thickness given as an int between 1-10
    """
    weight = clampConvert(weight, int, 1, 10)
    client.request(strokeWeight.actionID, [weight], batchExec=True)


@actionID(26)
def noStroke():
    """Sets no stroke
    """
    client.request(noStroke.actionID, batchExec=True)


@actionID(27)
@testParam([randbyte, randbyte, randbyte])
def setFill(r: int, g: int, b: int):
    """Set the fill of the next drawn items to a color

    Args:
        r (int): red component (0-255)
        g (int): green component (0-255)
        b (int): blue component (0-255)
    """
    rgb = rgbCheck([r, g, b])
    client.request(setFill.actionID, rgb, batchExec=True)


@actionID(28)
@testParam([randbyte, randbyte, randbyte])
def setFillHSV(h: int, s: int, v: int):
    """Set the fill of the next drawn items to a color

    Args:
        h (int): hue component (0-255)
        s (int): saturation component (0-255)
        v (int): value component (0-255)
    """
    hsv = rgbCheck([h, s, v])
    client.request(setFillHSV.actionID, hsv, batchExec=True)


@actionID(29)
def noFill():
    """Remove the fille for the next drawn item
    """
    client.request(noFill.actionID, batchExec=True)


@actionID(30)
@testParam([randcoord, randcoord])
def drawLine(x1: int, y1: int, x2: int, y2: int):
    """Draw a line between two points

    Args:
        x1 (int): x coordinate of first point
        y1 (int): y coordinate of first point
        x2 (int): x coordinate of second point
        y2 (int): y coordinate of second point
    """
    x = pointCheck([x1, y1], 2, int)
    y = pointCheck([x2, y2], 2, int)
    params = [x[0], x[1], y[0], y[1]]
    client.request(drawLine.actionID, params, batchExec=True)


@actionID(31)
@testParam([randcoord, randint, randint])
def drawRectangle(x: int, y: int, width: int, height: int):
    """Draw a rectangle from a starting point with width and height

    Args:
        x (int): starting x coordinate
        y (int): starting y coordinate
        width (int): width
        height (int): height
    """
    pos = pointCheck([x, y], 2, int)
    width = clampConvert(width, int)
    height = clampConvert(height, int)
    params = [pos[0], pos[1], width, height]
    client.request(drawRectangle.actionID, params, batchExec=True)


@actionID(32)
@testParam([randcoord, randint, randint, randint])
def drawRectangleRounded(x: int, y: int, width: int, height: int, radius: int):
    """Draw a rounded rectangle from a starting point with width, height and corner radius

    Args:
        x (int): starting x coordinate
        y (int): starting y coordinate
        width (int): width
        height (int): height
        radius (int): corner radius
    """
    pos = pointCheck([x, y], 2, int)
    width = clampConvert(width, int)
    height = clampConvert(height, int)
    radius = clampConvert(radius, int, (0, None))
    params = [pos[0], pos[1], width, height, radius]
    client.request(drawRectangleRounded.actionID, params, batchExec=True)


@actionID(33)
@testParam([randcoord, randcoord, randcoord])
def drawTriangle(x1: int, y1: int, x2: int, y2: int, x3: int, y3: int):
    """Draw a triangle from 3 points

    Args:
        x1 (int): x coordinate of first point
        y1 (int): y coordinate of first point
        x2 (int): x coordinate of second point
        y2 (int): y coordinate of second point
        x3 (int): x coordinate of third point
        y3 (int): y coordinate of third point
    """
    p1 = pointCheck([x1, y1], 2, int)
    p2 = pointCheck([x2, y2], 2, int)
    p3 = pointCheck([x3, y3], 2, int)
    params = [p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]]
    client.request(drawTriangle.actionID, params, batchExec=True)


@actionID(34)
@testParam([randcoord, randcoord, randcoord, randcoord])
def drawQuadrangle(x1: int, y1: int, x2: int, y2: int, x3: int, y3: int, x4: int, y4: int):
    """Draw a quadrangle from 4 points

    Args:
        x1 (int): x coordinate of first point
        y1 (int): y coordinate of first point
        x2 (int): x coordinate of second point
        y2 (int): y coordinate of second point
        x3 (int): x coordinate of third point
        y3 (int): y coordinate of third point
        x4 (int): x coordinate of fourth point
        y4 (int): y coordinate of fourth point
    """
    p1 = pointCheck([x1, y1], 2, int)
    p2 = pointCheck([x2, y2], 2, int)
    p3 = pointCheck([x3, y3], 2, int)
    p4 = pointCheck([x4, y4], 2, int)
    params = [p1[0], p1[1], p2[0], p2[1], p3[0], p3[1], p4[0], p4[1]]
    client.request(drawQuadrangle.actionID, params, batchExec=True)


@actionID(35)
@testParam([randint, randint, randint])
def drawCircle(x: int, y: int, radius: int):
    """draw a circle with a center and radius

    Args:
        x (int): center x coordinate
        y (int): center y coordinate
        radius (int): radius of circle
    """
    pos = pointCheck([x, y], 2, int)
    radius = clampConvert(radius, int, (0, 255))
    params = [pos[0], pos[1], radius]
    client.request(drawCircle.actionID, params, batchExec=True)


@actionID(36)
@testParam([randint, randint, randint, randint])
def drawEllipse(x: int, y: int, b: int, a: int):
    """draw an ellipse

    Args:
        x (int): center x coordinate
        y (int): center y coordinate
        b (int): first axis
        a (int): second axis
    """
    pos = pointCheck([x, y], 2, int)
    a = clampConvert(a, int, (0, 255))
    b = clampConvert(b, int, (0, 255))
    params = [pos[0], pos[1], b, a]
    client.request(drawEllipse.actionID, params, batchExec=True)


@actionID(37)
@testParam([randint, randint, randint, randangle, randangle])
def drawArc(x: int, y: int, radius: int, start: float, angle: float):
    """draw an arc around a center point, with a radius from angle to angle

    Args:
        x (int): center x coordinate
        y (int): center y coordinate
        radius (int): radius
        start (float): starting angle
        angle (float): ending angle
    """
    pos = pointCheck([x, y], 2, int)
    radius = clampConvert(radius, int, (0, 255))
    start = clampConvert(start, float, (0, 2 * 3.14159))
    angle = clampConvert(angle, float, (0, 2 * 3.14159))
    params = [pos[0], pos[1], radius, start, angle]
    client.request(drawArc.actionID, params, batchExec=True)


@actionID(38)
@testParam([randint, randint])
def drawPixel(x, y):
    """draw a single pixel at a point

    Args:
        x (int): pixel x coordinate
        y (int): pixel y coordinate
    """
    pos = pointCheck([x, y], 2, int)
    params = [pos[0], pos[1]]
    client.request(drawPixel.actionID, params, batchExec=True)


@actionID(39)
def drawSprite():
    raise NotSupported("drawSprite")


@actionID(40)
def drawImageMono():
    raise NotSupported("drawImageMono")


@actionID(41)
def drawImageMonoCentered():
    raise NotSupported("drawImageMonoCentered")


@actionID(42)
@testParam([randint, randint, randint, randbool])
def drawQRCode(x: int, y: int, pixelSize: int, invert: bool, string: str):
    """draw a QR code

    Args:
        x (int): beginning x coordinate
        y (int): beginning y coordinate
        pixelSize (int): size of the QR-Pixels
        invert (bool): if the code should be inverted or not
        str (str): string which the Code represents
    """
    pos = pointCheck([x, y], 2, int)
    pixelSize = clampConvert(pixelSize, int, (0, 255))
    invert = clampConvert(invert, bool)
    string = stringCheck(string)
    params = [pos[0], pos[1], pixelSize, invert, string]
    client.request(drawQRCode.actioID, params, batchExec=True)


@actionID(43)
@testParam([randint, randint, randstring])
def drawText(x: int, y: int, text: str):
    """draw text on the screen

    Args:
        x (int): x coordinate where text should start
        y (int): y coordinate where text should start
        text (str): the text that should be drawn
    """
    pos = pointCheck([x, y], 2, int)
    text = stringCheck(text)
    params = [pos[0], pos[1], text]
    client.request(drawText.actionID, params, batchExec=True)


@actionID(44)
@testParam([randalignment])
def setTextAlignment(alignment):
    """sets the alignment of text

    Args:
        alignment (str, int): sets the text alignment
            'left' = 0
            'right' = 1 
            'center' = 2
    """
    if isinstance(alignment, str):
        match alignment:
            case 'left':
                alignment = 0
            case 'right':
                alignment = 1
            case 'center':
                alignment = 2
            case _:
                raise ValueError(
                    "Please provide a string for the alignment that is either 'left', 'right' or 'center'")
    alignment = clampConvert(alignment, int, (0, 2))
    params = [alignment]
    client.request(setTextAlignment.actionID, params, batchExec=True)


@actionID(45)
@testParam([randint, randint, randstring])
def drawTextCentered(x: int, y: int, text: str):
    """draws text on the screen with a center point

    Args:
        x (int): x coordinate where text should be centered
        y (int): y coordinate where text should be centered
        text (str): the text that should be drawn
    """
    pos = pointCheck([x, y], 2, int)
    text = stringCheck(text)
    params = [pos[0], pos[1], text]
    client.request(drawTextCentered.actionID, params, batchExec=True)


@actionID(46)
@testParam([randcoord, randchar])
def drawChar(x: int, y: int, char: str):
    """draws single char on the screen

    Args:
        x (int): x coordinate where char should start
        y (int): y coordinate where char should start
        text (str): the char that should be drawn
    """
    pos = pointCheck([x, y], 2, int)
    if not isinstance(char, str) or len(char) != 1:
        raise ValueError("char should be a single character")
    params = [pos[0], pos[1], char]
    client.request(drawChar.actionID, params, batchExec=True)


@actionID(47)
@testParam([randint, randint, randchar])
def drawCharCentered(x: int, y: int, char: str):
    """draws single char on the screen with a center point

    Args:
        x (int): x coordinate where char should be centered
        y (int): y coordinate where char should be centered
        text (str): the char that should be drawn
    """
    pos = pointCheck([x, y], 2, int)
    if not isinstance(char, str) or len(char) != 1:
        raise ValueError("char should be a single character")
    params = [pos[0], pos[1], char]
    client.request(drawCharCentered.actionID, params, batchExec=True)


@actionID(48)
@testParam([randfont])
def textFont(fontid):
    """sets the text font

    Args:
        fontid (int): Identifier for the font to be used
            0 = 'roboto' 16
            1 = 'roboto' 24
            2 = 'roboto' 32
            3 = 'roboto' 48
            4 = 'roboto' 80
            5 = 'roboto' 16 bold
            6 = 'roboto' 24 bold 
            7 = 'roboto' 32 bold 
            8 = 'roboto' 48 bold
    """
    fontid = clampConvert(fontid, int, (0, 8))
    params = [fontid]
    client.request(textFont.actionID, params, batchExec=True)


@actionID(49)
@testParam([randstring])
def textWidth(text: str) -> int:
    """calculates how many pixels would be occupied by a string

    Args:
        text (str): string to be drawn

    Returns:
        int: how many pixel the string has in width
    """
    text = stringCheck(text)
    params = [text]
    width = client.request(textWidth.actionID, params)
    return int(width)


@actionID(50)
@testParam([randint])
def setTextLeading(leading: int):
    """sets the distance between letters of texts

    Args:
        leading (int): distance in pixels
    """
    leading = clampConvert(leading, int)
    params = [leading]
    client.request(setTextLeading.actionID, params, batchExec=True)


@actionID(51)
def beginShape():
    """begins a polygon definition
    """
    client.request(beginShape.actionID, batchExec=True)


@actionID(52)
@testParam([randbool])
def endShape(closed: bool):
    """ends a polygon

    Args:
        closed (bool): if closed is true the polygon will create a further line between the start and endpoint
    """
    if not isinstance(closed, bool):
        raise ValueError("closed should be a bool")
    params = [closed]
    client.request(endShape.actionID, params, batchExec=True)


@actionID(53)
@testParam([randint, randint])
def addVertex(x: int, y: int):
    """adds a point to the started polygon

    Args:
        x (int): x coordinate of the point to add
        y (int): y coordinate of the point to add
    """
    pos = pointCheck([x, y], 2, int)
    params = [pos[0], pos[1]]
    client.request(addVertex.actionID, params, batchExec=True)


@actionID(54)
@testParam([randint, randint])
def addBezierVertex(x: int, y: int):
    """adds a bezier point to the started polygon

    Args:
        x (int): x coordinate of the bezier point to add
        y (int): y coordinate of the bezier point to add
    """
    pos = pointCheck([x, y], 2, int)
    params = [pos[0], pos[1]]
    client.request(addBezierVertex.actionID, params, batchExec=True)


@actionID(55)
@testParam([randangle])
def rotate(rad: float):
    """rotates the current screen

    Args:
        rad (float): amount of rotation in radians 0..2PI
    """
    rad = clampConvert(rad, float, (0, 2 * 3.14159))
    params = [rad]
    client.request(rotate.actionID, params, batchExec=True)


@actionID(56)
@testParam([randfloat])
def scale(scalar: float):
    """scales the current screen

    Args:
        scalar (float): scalar
    """
    scalar = clampConvert(scalar, float)
    params = [scalar]
    client.request(scale.actionID, params, batchExec=True)


@actionID(57)
@testParam([randint, randint])
def translate(x: int, y: int):
    """moves the origin to the provided point

    Args:
        x (int): x coordinate of new origin
        y (int): y coordinate of new origin

    """
    pos = pointCheck([x, y], 2, int)
    params = [pos[0], pos[1]]
    client.request(translate.actionID, params, batchExec=True)


@actionID(58)
@testParam([randint, randint, randint, randint])
def clipRectangle(x: int, y: int, width: int, height: int):
    pos = pointCheck([x, y], 2, int)
    width = clampConvert(width, int)
    height = clampConvert(height, int)
    params = [pos[0], pos[1], width, height]
    client.request(clipRectangle.actionID, params, batchExec=True)


@actionID(59)
def noClipping():
    """reset any previous clipping
    """
    client.request(noClipping.actionID, batchExec=True)


@actionID(60)
def clear():
    """clears all pixels of the screen
    """
    client.request(clear.actionID, batchExec=True)


@actionID(61)
def pop():
    """pops the previous style
    """
    client.request(pop.actionID, batchExec=True)


@actionID(62)
def push():
    """pushes the current style
    """
    client.request(push.actionID, batchExec=True)


@actionID(63)
@testParam([randint, randint])
def tone(frequency: int, duration: int):
    """play tone

    Args:
        frequency (int): in this frequency
        duration (int): for this many ms
    """
    frequency = clampConvert(frequency, int, (0, None))
    duration = clampConvert(duration, int)
    params = [frequency, duration]
    client.request(tone.actionID, params, batchExec=True)


@actionID(64)
def noTone():
    """disables the speaker
    """
    client.request(noTone.actionID, batchExec=True)


@actionID(65)
@hardwareNotSupported(["galaxy", "science", "science+", "connect"])
def beginSong():
    """begin recording a song
    """
    client.request(beginSong.actionID, batchExec=True)


@actionID(66)
@testParam([randnote, randdur])
@hardwareNotSupported(["galaxy", "science", "science+", "connect"])
def note(note, durFactor):
    """Record a not for a duration

    Args:
        note (int, str): Provide a frequency (Hz) or a string of a note
            0 Hz = 'rest'
            131 Hz = 'c'
            139 Hz = 'c#'
            147 Hz = 'd'
            156 Hz = 'd#'
            165 Hz = 'e'
            175 Hz = 'f'
            185 Hz = 'f#'
            196 Hz = 'g'
            208 Hz = 'g#'
            220 Hz = 'a'
            233 Hz = 'a#'
            247 Hz = 'b'
        durFactor (number, str): duration of the note as a number or as string
            4.0 = 1/1 = w
            2.0 = 1/2 = h
            1.0 = 1/4 = q
            0.5 = 1/8 = e
            0.25 = 1/16 = s
            0.125 = 1/32 = t
    """
    if isinstance(note, int):
        hz = note
    elif isinstance(note, str):
        note = note.lower()
        match note:
            case 'rest':
                hz = 0
            case 'c':
                hz = 131
            case 'c#':
                hz = 139
            case 'd':
                hz = 147
            case 'd#':
                hz = 156
            case 'e':
                hz = 165
            case 'f':
                hz = 175
            case 'f#':
                hz = 185
            case 'g':
                hz = 196
            case 'g#':
                hz = 208
            case 'a':
                hz = 220
            case 'a#':
                hz = 233
            case 'b':
                hz = 247
            case _:
                raise ValueError(f"Unknown note: {note}")
    else:
        raise ValueError(f"{note} is not a valid representation of a note")
    if isinstance(durFactor, int) or isinstance(durFactor, float):
        dur = float(durFactor)
    elif isinstance(durFactor, str):
        match durFactor:
            case 'w':
                dur = 4.0
            case 'h':
                dur = 2.0
            case 'q':
                dur = 1.0
            case 'e':
                dur = 0.5
            case 's':
                dur = 0.25
            case t:
                dur = 0.125
    else:
        raise ValueError(
            f"{durFactor} is not a valid representation of a duration")

    params = [hz, dur]
    client.request(note.actionID, params, batchExec=True)


@actionID(67)
@hardwareNotSupported(["galaxy", "science", "science+", "connect"])
def noteAdvanced():
    raise NotImplemented("noteAdvanced")


@actionID(68)
@hardwareNotSupported(["galaxy", "science", "science+", "connect"])
def endSong():
    """Ends the recording of the song
    """


@actionID(69)
@testParam([randbool])
@hardwareNotSupported(["galaxy", "science", "science+", "connect"])
def playSong(autorepeat: bool):
    """plays the recorded song

    Args:
        autorepeat (bool): should the song be repeated
    """
    if not isinstance(autorepeat, bool):
        raise ValueError("autorepeat should be a boolean")
    params = [autorepeat]
    client.request(playSong.actionID, params, batchExec=True)


@actionID(70)
@hardwareNotSupported(["galaxy", "science", "science+", "connect"])
def pauseSong():
    """pause the current song
    """
    client.request(pauseSong.actionID, batchExec=True)


@actionID(71)
@hardwareNotSupported(["galaxy", "science", "science+", "connect"])
def resumeSong():
    """resume the current song
    """

    client.request(resumeSong.actionID, batchExec=True)


@actionID(72)
@hardwareNotSupported(["galaxy", "science", "science+", "connect"])
def stopSong():
    """stop the current song
    """

    client.request(stopSong.actionID, batchExec=True)


@actionID(73)
@testParam([randsound])
def soundEffect(sound):
    """play the provided sound effect

    Args:
        soundid (str, int): sound effect string or id
            'startup' = 0
            'blub' = 1
            'crash' = 2
            'level' = 3
            'lose' = 4
    """
    if isinstance(sound, int):
        soundid = sound
    elif isinstance(sound, str):
        match sound:
            case 'startup':
                soundid = 0
            case 'blub':
                soundid = 1
            case 'crash':
                soundid = 2
            case 'level':
                soundid = 3
            case 'lose':
                soundid = 4
    else:
        raise ValueError(f"sound format {sound} is invalid")
    params = [soundid]
    client.request(soundEffect.actionID, params, batchExec=True)


@actionID(74)
@testParam([randsound])
def setWaveForm(waveform):
    """Set the waveform to the provided kind

    Args:
        waveform (int, str): provide an int or a string for the waveforms
            'square' = 0
            'sawtooth' = 1
            'triangle' = 2
            'sine' = 3
            'random' = 4
    """
    if isinstance(waveform, int):
        wave = clampConvert(waveform, int, (0, 4))
    elif isinstance(waveform, str):
        match waveform:
            case 'square':
                wave = 0
            case 'sawtooth':
                wave = 1
            case 'triangle':
                wave = 2
            case 'sine':
                wave = 3
            case 'random':
                wave = 4
    else:
        raise ValueError(f"wave format {wave} is invalid")
    params = [wave]
    client.request(waveform.actionID, params, batchExec=True)


@actionID(75)
@testParam([randsound])
@hardwareNotSupported(["galaxy", "science", "science+", "connect"])
def setOctave(octave):
    """ Set the Octave

    Args:
        octave (int): Octave to set
            c3 = 0 
            c4 = 1
            c5 = 2
            c6 = 3
            c7 = 4
            c8 = 5
    """
    if isinstance(octave, int):
        octav = clampConvert(octave, int, (0, 5))
    elif isinstance(octave, str):
        match octave:
            case 'c3':
                octav = 0
            case 'c4':
                octav = 1
            case 'c5':
                octav = 2
            case 'c6':
                octav = 3
            case 'c7':
                octav = 4
            case 'c8':
                octav = 5
    else:
        raise ValueError(f"wave format {octave} is invalid")
    params = [octav]
    client.request(setOctave.actionID, params, batchExec=True)


@actionID(76)
@testParam([randint])
@hardwareNotSupported(["galaxy", "science", "science+", "connect"])
def setBPM(bpm: int):
    """Set BPM

    Args:
        bpm (int): BPM as an int
    """
    bpm = clampConvert(bpm, int)
    params = [bpm]
    client.request(setBPM.actionID, params, batchExec=True)


@actionID(78)
def drawOrigin():
    """print a coordinate system for 3D drawings to the screen
    """
    client.request(drawOrigin.actionID, batchExec=True)


@actionID(79)
@testParam([randfloat])
def drawCube(size: float):
    """draw a 3D cube

    Args:
        size (float): size of the side of the cube
    """
    size = clampConvert(size, float)
    params = [size]
    client.request(drawCube.actionID, params, batchExec=True)


@actionID(80)
@testParam([randfloat])
def drawSphere(size: float):
    """draw a sphere

    Args:
        size (float): radius of the sphere
    """
    size = clampConvert(size, float)
    params = [size]
    client.request(drawSphere.actionID, params, batchExec=True)


@actionID(81)
@testParam([randfloat, randfloat, randfloat])
def drawCuboid(width: float, depth: float, height: float):
    """draw a cuboid

    Args:
        width (float): width of the cuboid
        depth (float): depht of the cuboid
        height (float): height of the cuboid
    """
    width = clampConvert(width, float)
    depth = clampConvert(depth, float)
    height = clampConvert(height, float)
    params = [width, depth, height]
    client.request(drawCuboid.actionID, params, batchExec=True)


@actionID(82)
@testParam([randfloat, randfloat])
def drawCylinder(radius: float, height: float):
    """draw a cylinder

    Args:
        radius (float): radius of the cylinder
        height (float): height of the cylinder
    """
    radius = clampConvert(radius, float)
    height = clampConvert(height, float)
    params = [radius, height]
    client.request(drawCylinder.actionID, params, batchExec=True)


@actionID(83)
def drawTriangularPrism(side: float, height: float):
    """draw a triangular prism

    Args:
        side (float): side of the prism
        height (float): height of the prism
    """
    side = clampConvert(side, float)
    height = clampConvert(height, float)
    params = [side, height]
    client.request(drawTriangularPrism.actionID, params, batchExec=True)


@actionID(84)
@testParam([randfloatvec])
def translate3D(x: float, y: float, z: float):
    """translate the origin

    Args:
        x (float): x translation amount
        y (float): y translation amount
        z (float): z translation amount
    """
    vector = pointCheck([x, y, z], 3, float)
    params = [vector[0], vector[1], vector[2]]
    client.request(translate3D.actionID, params, batchExec=True)


def translateX(x: float):
    """translate the origin in the x-direction

    Args:
        x (float): amount of x translation
    """
    x = clampConvert(x, float)
    translate3D(x, 0.0, 0.0)


def translateY(y: float):
    """translate the origin in the y-direction

    Args:
        y (float): amount of y translation
    """
    y = clampConvert(y, float)
    translate3D(0.0, y, 0.0)


def translateZ(z: float):
    """translate the origin in the z-direction

    Args:
        z (float): amount of z translation
    """
    z = clampConvert(z, float)
    translate3D(0.0, 0.0, z)


@actionID(85)
@testParam([randfloatvec])
def rotate3D(x: float, y: float, z: float):
    """rotate the origin

    Args:
        x (float): x rotation amount
        y (float): y rotation amount
        z (float): z rotation amount
    """
    vector = pointCheck([x, y, z], 3, float)
    params = [vector[0], vector[1], vector[2]]
    client.request(rotate3D.actionID, params, batchExec=True)


def rotateX(x: float):
    """rotate the origin around x axis

    Args:
        x (float): amount of x rotation
    """
    x = clampConvert(x, float)
    rotate3D(x, 0.0, 0.0)


def rotateY(y: float):
    """rotate the origin around y axis

    Args:
        y (float): amount of y rotation
    """
    y = clampConvert(y, float)
    rotate3D(0.0, y, 0.0)


def rotateZ(z: float):
    """rotate the origin around z axis

    Args:
        z (float): amount of z rotation
    """
    z = clampConvert(z, float)
    rotate3D(0.0, 0.0, z)


@actionID(86)
@testParam([randfloatvec])
def scale3D(x: float, y: float, z: float):
    """scale around the origin

    Args:
        x (float): x scaling factor
        y (float): y scaling factor
        z (float): z scaling factor
    """
    vector = pointCheck([x, y, z], 3, float)
    params = [vector[0], vector[1], vector[2]]
    client.request(scale3D.actionID, params, batchExec=True)


def scaleX(x: float):
    """scale along the x axis

    Args:
        x (float): scalar
    """
    x = clampConvert(x, float)
    scale3D(x, 0.0, 0.0)


def scaleY(y: float):
    """scale along the y axis

    Args:
        y (float): scalar
    """
    y = clampConvert(y, float)
    scale3D(0.0, y, 0.0)


def scaleZ(z: float):
    """scale along the z axis

    Args:
        z (float): scalar
    """
    z = clampConvert(z, float)
    scale3D(0.0, 0.0, z)


@actionID(87)
@testParam([randfloatvec])
def translateCamera3D(x: float, y: float, z: float):
    """translate the camera

    Args:
        x (float): x translation amount
        y (float): y translation amount
        z (float): z translation amount
    """
    vector = pointCheck([x, y, z], 3, float)
    params = [vector[0], vector[1], vector[2]]
    client.request(translateCamera3D.actionID, params, batchExec=True)


def translateCameraX(x: float):
    """translate the camera in the x direction

    Args:
        x (float): translation amount
    """
    x = clampConvert(x, float)
    translateCamera3D(x, 0.0, 0.0)


def translateCameraY(y: float):
    """translate the camera in the y direction

    Args:
        y (float): translation amount
    """
    y = clampConvert(y, float)
    translateCamera3D(0.0, y, 0.0)


def translateCameraZ(z: float):
    """translate the camera in the z direction

    Args:
        z (float): translation amount
    """
    z = clampConvert(z, float)
    translateCamera3D(0.0, 0.0, z)


@actionID(88)
@testParam([randfloatvec])
def rotateCamera3D(x: float, y: float, z: float):
    """rotate the camera

    Args:
        x (float): x rotation amount
        y (float): y rotation amount
        z (float): z rotation amount
    """
    vector = pointCheck([x, y, z], 3, float)
    params = [vector[0], vector[1], vector[2]]
    client.request(rotateCamera3D.actionID, params, batchExec=True)


def rotateCameraX(x: float):
    """rotate around the x axis

    Args:
        x (float): rotation amount
    """
    x = clampConvert(x, float)
    rotateCamera3D(x, 0.0, 0.0)


def rotateCameraY(y: float):
    """rotate around the y axis

    Args:
        y (float): rotation amount
    """
    y = clampConvert(y, float)
    rotateCamera3D(0.0, y, 0.0)


def rotateCameraZ(z: float):
    """rotate around the z axis

    Args:
        z (float): rotation amount
    """
    z = clampConvert(z, float)
    rotateCamera3D(0.0, 0.0, z)


@actionID(89)
def drawShape(vertices: list[float], triangles: list[int]):
    raise NotSupported("drawShape")


@actionID(90)
def beginShape3D():
    """begin a 3D shape
    """
    client.request(beginShape3D.actionID, batchExec=True)


@actionID(91)
def endShape3D():
    """end a 3D shape
    """
    client.request(endShape.actionID, batchExec=True)


@actionID(92)
@testParam([randfloatvec])
def addVertex3D(x: float, y: float, z: float):
    """add a vertex to the 3D shape

    Args:
        x (float): x coordinate of vertex
        y (float): y coordinate of vertex
        z (float): z coordinate of vertex
    """
    vector = pointCheck([x, y, z], 3, float)
    params = [vector[0], vector[1], vector[2]]
    client.request(addVertex.actionID, params, batchExec=True)


@actionID(93)
def render():
    """render 3D shapes
    """
    client.request(render.actionID, batchExec=True)


@actionID(94)
@testParam([randmode])
def translationMode(mode):
    """Set a translation mode

    Args:
        mode (str, int): mode to switch to, can provide either int or string
            'local' = 0
            'global' = 1

    """
    if isinstance(mode, int):
        m = clampConvert(mode, int, (0, 1))
    elif isinstance(mode, str):
        match mode:
            case 'local':
                m = 0
            case 'global':
                m = 1
    else:
        raise ValueError(f"mode format {mode} is invalid")
    params = [m]
    client.request(translationMode.actionID, params, batchExec=True)


@actionID(95)
@testParam([randmode])
def rotationMode(mode):
    """Set a roatation mode

    Args:
        mode (str, int): mode to switch to, can provide either int or string
            'local' = 0
            'global' = 1

    """
    if isinstance(mode, int):
        m = clampConvert(mode, int, (0, 1))
    elif isinstance(mode, str):
        match mode:
            case 'local':
                m = 0
            case 'global':
                m = 1
    else:
        raise ValueError(f"mode format {mode} is invalid")
    params = [m]
    client.request(rotationMode.actionID, params, batchExec=True)


@actionID(96)
def getWorldRotation3D():
    raise NotSupported("getWorldRotation3D")


@actionID(97)
def setWorldRotation3D(rotation):
    raise NotSupported("setWorldRotation3D")


@actionID(98)
@testParam([randangle, randfloatvec])
def rotateAroundAxis(angle: float, axis_x: float, axis_y: float, axis_z: float):
    """rotate the current shapes around axis

    Args:
        angle (float): rotation angle
        axis_x (float): x component of rotation axis
        axis_y (float): y component of rotation axis
        axis_z (float): z component of rotation axis

    """
    angle = clampConvert(angle, float, (0, 2 * 3.141))
    axis = clampConvertList([axis_x, axis_y, axis_z], float)
    params = [angle, axis[0], axis[1], axis[2]]
    client.request(rotateAroundAxis.actionID, params, batchExec=True)


@actionID(99)
def update():
    """update the screen
    """
    client.request(update.actionID, batchExec=True)


@actionID(100)
def returnToMenu() -> bool:
    """goes back into the oxocard start menu.

    Returns:
        bool: returns if the user has really left the program
    """
    client.request(returnToMenu.actionID, batchExec=False)


@actionID(101)
def restart():
    """restarts the Oxocard
    """
    client.request(restart.actionID, batchExec=False)


@actionID(102)
def setAutostart():
    """if activated, after rebooting the oxocard goes direclty into the program
    """
    client.request(setAutostart.actionID, batchExec=False)


@actionID(103)
def turnOff():
    """turns off the oxocard
    """
    client.request(turnOff.actionID, batchExec=False)


@actionID(104)
@testParam([randsleep])
def sleep(seconds: int):
    """lets the oxocard sleep for the given time and restarts afterwards

    Args:
        seconds (int): sleep time in seconds
    """
    seconds = clampConvert(seconds, int)
    client.request(sleep.actionID, batchExec=True)


@actionID(105)
@testParam([randscale])
def backlight(dim: float):
    """dims the brightness of the screen according to the number given

    Args:
        dim (float): dim scale, 
            0.0 = darkest 
            1.0 = brightest
    """
    dim = clampConvert(dim, float, (0.0, 1.0))
    client.request(backlight.actionID, batchExec=True)


@actionID(106)
@testParam([randbyte])
def delay(ms: int):
    """delays the execution.

    Args:
        ms (int): duration of the delay.
    """
    ms = clampConvert(ms, int, (0, 10_000))
    client.request(delay.actionID, [ms], batchExec=True)


@actionID(107)
@testParam([randbyte, randbyte, randbyte])
def fill(r: int, g: int, b: int):
    """fills the next drawn objects with color

    Args:
        r (int): red component (0-255)
        g (int): green component (0-255)
        b (int): blue component (0-255)
    """
    rgb = rgbCheck([r, g, b])
    client.request(fill.actionID, rgb, batchExec=True)


@actionID(108)
@testParam([randbyte, randbyte, randbyte])
def fillHSV(h: int, s: int, v: int):
    """fills the next drawn objects with color

    Args:
        h (int): hue component (0-255)
        s (int): saturation component (0-255)
        v (int): value component (0-255)
    """
    rgb = rgbCheck([h, s, v])
    client.request(fillHSV.actionID, rgb, batchExec=True)


@actionID(109)
def getAcceleration() -> list[float]:
    """gets the current acceleration of the Oxocard.

    Returns:
        vec ([x, y, z]): acceleration vector of all directions
    """
    vec = eval(client.request(getAcceleration.actionID))
    return vec


@actionID(111)
@hardwareNotSupported(["galaxy", "artwork", "science", "science+"])
def initGPIO(pinNr: int, mode: int):
    client.request(initGPIO.actionID, [pinNr, mode])


@actionID(112)
@hardwareNotSupported(["galaxy", "artwork", "science", "science+"])
def writeGPIO(pinNr: int, state: bool):
    pinNr = clampConvert(pinNr, int, [0, 255])
    if not isinstance(state, bool):
        raise ValueError("state should be a boolean")
    client.request(writeGPIO.actionID, [pinNr, state])


@actionID(113)
@hardwareNotSupported(["galaxy", "artwork", "science", "science+"])
def readGPIO(pinNr: int) -> bool:
    pinNr = clampConvert(pinNr, int, [0, 255])
    return client.request(readGPIO.actionID, [pinNr])


@actionID(114)
@hardwareNotSupported(["galaxy", "artwork", "science", "science+"])
def readADC(pinNr: int, nSamples: int) -> int:
    pinNr = clampConvert(pinNr, int, [0, 255])
    nSamples = clampConvert(nSamples, int, [0, 2 ^ 16-1])
    return client.request(readADC.actionID, [pinNr, nSamples])


@actionID(115)
def writeDAC(pinNr: int, value: int):
    pinNr = clampConvert(pinNr, int, [0, 255])
    value = clampConvert(value, int, [0, 255])
    client.request(writeDAC.actionID, [pinNr, value])


@actionID(116)
def writePWM(pinNr: int, dutyCycleValue: int):
    pinNr = clampConvert(pinNr, int, [0, 255])
    dutyCycleValue = clampConvert(dutyCycleValue, int, [0, 4096])
    client.request(writePWM.actionID, [pinNr, dutyCycleValue])


@actionID(117)
def setPWMFrequency(freq: int):
    # Assuming frequency can be clamped if needed
    client.request(setPWMFrequency.actionID, [freq])


@actionID(118)
def setPWMDutyCycleResolution(res: int):
    res = clampConvert(res, int, [1, 20])
    client.request(setPWMDutyCycleResolution.actionID, [res])


@actionID(119)
def checkI2CAddress(slaveAddr: int) -> bool:
    slaveAddr = clampConvert(slaveAddr, int, [0, 255])
    return client.request(checkI2CAddress.actionID, [slaveAddr])


@actionID(120)
def writeI2CByte(slaveAddr: int, byteAddr: int, data: int):
    slaveAddr = clampConvert(slaveAddr, int, [0, 127])
    byteAddr = clampConvert(byteAddr, int, [0, 255])
    data = clampConvert(data, int, [0, 255])
    client.request(writeI2CByte.actionID, [slaveAddr, byteAddr, data])


@actionID(121)
def writeI2CInt(slaveAddr: int, byteAddr: int, data: int):
    slaveAddr = clampConvert(slaveAddr, int, [0, 127])
    byteAddr = clampConvert(byteAddr, int, [0, 255])
    client.request(writeI2CInt.actionID, [slaveAddr, byteAddr, data])


@actionID(122)
def writeI2CLong(slaveAddr: int, byteAddr: int, data: int):
    slaveAddr = clampConvert(slaveAddr, int, [0, 127])
    byteAddr = clampConvert(byteAddr, int, [0, 255])
    client.request(writeI2CLong.actionID, [slaveAddr, byteAddr, data])


@actionID(123)
def writeI2C(slaveAddr: int, byteAddr: int, size: int, data: list):
    slaveAddr = clampConvert(slaveAddr, int, [0, 127])
    byteAddr = clampConvert(byteAddr, int, [0, 255])
    size = clampConvert(size, int, [0, 256])  # Assuming size should be limited
    data = [clampConvert(val) for val in data]
    client.request(writeI2C.actionID, [slaveAddr, byteAddr, size, data])


@actionID(124)
def readI2CByte(slaveAddr: int, byteAddr: int) -> int:
    slaveAddr = clampConvert(slaveAddr, int, [0, 127])
    byteAddr = clampConvert(byteAddr, int, [0, 255])
    return client.request(readI2CByte.actionID, [slaveAddr, byteAddr])


@actionID(125)
def readI2CInt(slaveAddr: int, byteAddr: int) -> int:
    slaveAddr = clampConvert(slaveAddr, int, [0, 127])
    byteAddr = clampConvert(byteAddr, int, [0, 255])
    return client.request(readI2CInt.actionID, [slaveAddr, byteAddr])


@actionID(126)
def readI2CLong(slaveAddr: int, byteAddr: int) -> int:
    slaveAddr = clampConvert(slaveAddr, int, [0, 127])
    byteAddr = clampConvert(byteAddr, int, [0, 255])
    return client.request(readI2CLong.actionID, [slaveAddr, byteAddr])


@actionID(127)
def readI2C(slaveAddr: int, byteAddr: int, size: int):
    slaveAddr = clampConvert(slaveAddr, int, [0, 127])
    byteAddr = clampConvert(byteAddr, int, [0, 255])
    size = clampConvert(size, int, [0, 256])
    return client.request(readI2C.actionID, [slaveAddr, byteAddr, size])


@actionID(128)
def getI2CByte() -> int:
    return client.request(getI2CByte.actionID)


@actionID(129)
def getI2CInt() -> int:
    return client.request(getI2CInt.actionID)


@actionID(130)
def getI2CLong() -> int:
    return client.request(getI2CLong.actionID)


@actionID(131)
def setI2CReadBufferIndex(index: int):
    # Assuming the buffer index should be clamped
    index = clampConvert(index, int, [0, 255])
    client.request(setI2CReadBufferIndex.actionID, [index])


@actionID(132)
def setI2CByteAddrSize(size: int):
    size = clampConvert(size, int, [1, 8])  # Assuming valid size range
    client.request(setI2CByteAddrSize.actionID, [size])


@actionID(133)
def getI2CByteAddrSize() -> int:
    return client.request(getI2CByteAddrSize.actionID)


@actionID(134)
def setI2CBigEndian():
    client.request(setI2CBigEndian.actionID)


@actionID(135)
def setI2CLittleEndian():
    client.request(setI2CLittleEndian.actionID)


@actionID(136)
def initDigitalLeds(pinNr: int, ledsCount: int, ledType: int):
    pinNr = clampConvert(pinNr, int, [0, 255])
    ledsCount = clampConvert(ledsCount, int, [0, 255])
    ledType = clampConvert(ledType, int, [0, 255])
    client.request(initDigitalLeds.actionID, [
                   pinNr, ledsCount, ledType], batchExec=True)


@actionID(137)
def setDigitalLedMode(mode: int):
    mode = clampConvert(mode, int, [0, 255])  # Assuming mode is clamped
    client.request(setDigitalLedMode.actionID, [mode], batchExec=True)


@actionID(138)
def setDigitalLed(ledNr: int, r: int, g: int, b: int):
    ledNr = clampConvert(ledNr, int, [0, 255])
    r = clampConvert(r, int, [0, 255])
    g = clampConvert(g, int, [0, 255])
    b = clampConvert(b, int, [0, 255])
    client.request(setDigitalLed.actionID, [ledNr, r, g, b], batchExec=True)


@actionID(139)
def applyDigitalLeds():
    client.request(applyDigitalLeds.actionID, batchExec=True)


@actionID(140)
def initUART(pinNrTx: int, pinNrRx: int, baudrate: int):
    pinNrTx = clampConvert(pinNrTx, int, [0, 255])
    pinNrRx = clampConvert(pinNrRx, int, [0, 255])
    client.request(initUART.actionID, [pinNrTx, pinNrRx, baudrate])


@actionID(141)
def configUART(dataBits: int, parity: int, stopBits: int):
    dataBits = clampConvert(dataBits, int, [5, 8])  # Assuming data bits range
    parity = clampConvert(parity, int, [0, 2])  # Assuming parity options
    stopBits = clampConvert(stopBits, int, [1, 2])  # Assuming stop bits range
    client.request(configUART.actionID, [dataBits, parity, stopBits])


@actionID(142)
def getUARTDataLength() -> int:
    return client.request(getUARTDataLength.actionID)


@actionID(143)
def readUART(size: int) -> int:
    size = clampConvert(size, int, [0, 256])
    return client.request(readUART.actionID, [size])


@actionID(144)
def readLineUART() -> list:
    return client.request(readLineUART.actionID)


@actionID(145)
def writeUART(size: int, data: list):
    data = [clampConvert(val) for val in data]
    size = clampConvert(size, int, [0, 256])
    client.request(writeUART.actionID, [size, data])


@actionID(146)
def writeLineUART(data: list):
    data = [clampConvert(val) for val in data]
    client.request(writeLineUART.actionID, [data])


@actionID(147)
def initSPI(mode: int, speed: int):
    mode = clampConvert(mode, int, [0, 3])  # Assuming SPI mode range
    client.request(initSPI.actionID, [mode, speed])


@actionID(148)
def writeSPI(size: int, data: list):
    data = [clampConvert(val) for val in data]
    size = clampConvert(size, int, [0, 256])
    client.request(writeSPI.actionID, [size, data])


@actionID(149)
def readSPI(size: int):
    size = clampConvert(size, int, [0, 256])
    return client.request(readSPI.actionID, [size])


@actionID(150)
def transferSPI(size: int, txData: list):
    txData = [clampConvert(val) for val in txData]
    size = clampConvert(size, int, [0, 256])
    return client.request(transferSPI.actionID, [size, txData])


@actionID(151)
def getSPIByte() -> int:
    return client.request(getSPIByte.actionID)


@actionID(152)
def getSPIInt() -> int:
    return client.request(getSPIInt.actionID)


@actionID(153)
def getSPILong() -> int:
    return client.request(getSPILong.actionID)


@actionID(154)
def setSPIReadBufferIndex(index: int):
    index = clampConvert(index, int, [0, 255])
    client.request(setSPIReadBufferIndex.actionID, [index])


@actionID(155)
def initPulseCounter(pinNr: int):
    pinNr = clampConvert(pinNr, int, [0, 255])
    client.request(initPulseCounter.actionID, [pinNr])


@actionID(156)
def readPulseCounter(pinNr: int):
    pinNr = clampConvert(pinNr, int, [0, 255])
    return client.request(readPulseCounter.actionID, [pinNr])


@actionID(157)
def resetPulseCounter(pinNr: int):
    pinNr = clampConvert(pinNr, int, [0, 255])
    client.request(resetPulseCounter.actionID, [pinNr])


def getAccelerationXY() -> list[int]:
    """gets the current acceleration of the Oxocard without the Z axis

    Returns:
        vec ([x, y]): acceleration vector
    """
    vec = getAcceleration()
    return vec[:2]


def reset():
    resetCardType()
    client.flush()

# # Test suite
# _actions = [eval(name) for name in dir() if callable(eval(name)) and hasattr(eval(name), 'actionID')]

# def testCommand(action, sampleSize:int = 10):
#     """tests the performance of a single command

#     Args:
#         action (int): actionID of the command to be tested
#         params (list[any], optional): parameters of the function for the test. Defaults to []
#         sampleSize (int, optional): number of calls back and forth to test. Defaults to 10.

#     Returns:
#         _type_: returns a dictionary containing different timing information.
#     """
#     execDur = 0
#     fillDur = 0
#     readDur = 0
#     pythDur = 0
#     for _ in range(sampleSize):
#         params = []
#         if hasattr(action, 'paramGenerator'):
#             generator = action.paramGenerator
#             for elem in generator:
#                 sol = elem()

#                 if isinstance(sol, list):
#                     for subsol in sol:
#                         params.append(subsol)
#                 else:
#                     params.append(sol)
#         result = testAction(action.actionID, params)
#         execDur += result['execDuration']
#         fillDur += result['fillDuration']
#         readDur += result['readDuration']
#         pythDur += result['pythonDuration']

#     return {"avgExecDuration": execDur / sampleSize,
#             "avgFillDuration" : fillDur / sampleSize,
#             "avgReadDuration" : readDur / sampleSize,
#             "avgPythonDuration": pythDur / sampleSize}

# def testSuite():
#     """tests all functions in the oxocard module
#     """
#     connect()
#     n = len(_actions)
#     count = 0
#     for action in _actions:
#         print(f"testing function: {action.__name__} with id: {action.actionID}")
#         try:
#             results = testCommand(action, 10)
#             count += 1
#         except Exception as e:
#             print(e)
#             continue
#         print(f"total time: {results['avgPythonDuration']}\ntime related to parsing: {results['avgReadDuration'] + results['avgFillDuration']}\nexecution time on Oxocard: {results['avgExecDuration']}")

#     print(f"Tests completed, {count}/{n} functions worked = {(count/n) * 100 }% implemented")

# # Deprecated as the reliability issues were fixed with resends
# def _reliabilityTest(size=1000):
#     error = 0
#     for i in range(size):
#         if i % 100 == 0:
#             print(f"{(i/size)*100}% done")
#         try:
#             _ = greet()
#         except:
#             error += 1
#     print(f"{(error/size)*100}% failure rate")

# def _latencyTest(size=100):
#     """testing the latency of different types of commands for comparison

#     Args:
#         size (int, optional): size of the test.
#     """
#     connect()

#     commands =  [43, 9, 99],
#     for action in commands:
#         res = testCommand(action, size)
#         print(res)
