from runner.runner import defaultrunner
import struct
import math
import gturtle

message_id = 0

ratio = 0.7


def _checkSum(msg: bytearray) -> int:
    crc = 0x00
    for d in range(19):
        c = msg[d]
        for i in [0x80, 0x40, 0x20, 0x10, 0x08, 0x04, 0x02, 0x01]:
            bit = crc & 0x80
            if c & i:
                bit ^= 0x80
            crc <<= 1
            if bit:
                crc ^= 0x07
            crc &= 0xFF
    return crc


def forward(distance):
    global message_id, position_x, position_y, angle
    msg = bytearray(20)
    msg[0] = 0x01
    msg[1] = 0x08
    msg[2] = message_id & 0xFF
    message_id += 1
    struct.pack_into(">i", msg, 3, int(distance))
    msg[19] = _checkSum(msg)

    expectedResponse = bytearray(20)
    expectedResponse[0] = msg[0]
    expectedResponse[1] = msg[1]
    expectedResponse[2] = msg[2]
    expectedResponse[19] = _checkSum(expectedResponse)

    turtle = [["moveTurtle", distance * ratio, 0]]
    defaultrunner.callback("rootRobot", type="exchange",
                           message=msg, expectedResponse=expectedResponse, turtle=turtle)


def backward(distance):
    forward(-distance)


def right(angle_degrees):
    global message_id, angle
    msg = bytearray(20)
    msg[0] = 0x01
    msg[1] = 0x0C
    msg[2] = message_id & 0xFF
    message_id += 1
    struct.pack_into(">i", msg, 3, angle_degrees * 10)
    msg[19] = _checkSum(msg)

    expectedResponse = bytearray(20)
    expectedResponse[0] = msg[0]
    expectedResponse[1] = msg[1]
    expectedResponse[2] = msg[2]
    expectedResponse[19] = _checkSum(expectedResponse)

    rad = (angle_degrees/360) * math.pi * 2
    turtle = [["rotateTurtle", rad, 0]]
    defaultrunner.callback("rootRobot", type="exchange",
                           message=msg, expectedResponse=expectedResponse, turtle=turtle)


def left(angle_degrees):
    right(-angle_degrees)


def circle(r, x):
    global message_id

    angle = int(x * 10)

    msg = bytearray(20)
    msg[0] = 0x01
    msg[1] = 0x1B
    msg[2] = message_id & 0xFF
    message_id += 1
    struct.pack_into(">i", msg, 3, angle)
    struct.pack_into(">i", msg, 7, r)

    msg[19] = _checkSum(msg)

    expectedResponse = bytearray(20)
    expectedResponse[0] = msg[0]
    expectedResponse[1] = msg[1]
    expectedResponse[2] = msg[2]
    expectedResponse[19] = _checkSum(expectedResponse)

    rad = x * (math.pi / 180)
    turtle = [["circle", [-int(r * ratio), rad, None], 0]]
    defaultrunner.callback("rootRobot", type="exchange",
                           message=msg, expectedResponse=expectedResponse, turtle=turtle)


def rightArc(r, x):
    circle(r, x)


def leftArc(r, x):
    circle(r, x)


def _toolUp():
    global message_id
    msg = bytearray(20)
    msg[0] = 0x02
    msg[1] = 0x00
    msg[2] = message_id & 0xFF
    message_id += 1
    msg[3] = 0x00
    msg[19] = _checkSum(msg)
    turtle = [["pen", False, 0]]
    defaultrunner.callback("rootRobot", type="exchange",
                           message=msg, expectedResponse=msg, turtle=turtle)


penUp = _toolUp


def _toolDown(tool):
    global message_id
    if tool == "pen":
        toolNumber = 0x01
    elif tool == "eraser":
        toolNumber = 0x02
    msg = bytearray(20)
    msg[0] = 0x02
    msg[1] = 0x00
    msg[2] = message_id & 0xFF
    message_id += 1
    msg[3] = toolNumber
    msg[19] = _checkSum(msg)
    turtle = [["pen", True, 0]]
    defaultrunner.callback("rootRobot", type="exchange",
                           message=msg, expectedResponse=msg, turtle=turtle)


def penErase():
    gturtle.setPenColor("white")
    _toolDown("eraser")


def penDown():
    gturtle.setPenColor("black")
    _toolDown("pen")


def getPos():
    x, y = gturtle.getPos()
    return round(x / ratio, 1), round(y / ratio, 1)


def heading():
    return gturtle.heading()


def setPos(x, y):

    posX, posY = gturtle.getPos()
    position_x, position_y = posX / ratio, posY / ratio
    angle = heading()
    dx = x - position_x
    dy = y - position_y

    target_angle = (90 - math.degrees(math.atan2(dy, dx))) % 360
    angle_diff = (target_angle - angle) % 360
    if (angle_diff > 180):
        left(int(360 - angle_diff))
    else:
        right(int(angle_diff))
    distance = math.hypot(dx, dy)
    forward(round(distance, 1))


def resetPos():
    gturtle.makeTurtle('rootRobot')
    gturtle.penUp()
    gturtle.speed(1)
    gturtle.setPenWidth(3)
