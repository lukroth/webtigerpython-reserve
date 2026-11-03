from typing import Any, Callable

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

class rootrobotlike_singleton:
    def __init__(self, event_type, pen_down_initially):
        self.event_type = event_type
        self.pen_down_initially = pen_down_initially

    def forward(self, distance):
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
        defaultrunner.callback(self.event_type, type="exchange",
                            message=msg, expectedResponse=expectedResponse, turtle=turtle)

    def backward(self, distance):
        self.forward(-distance)


    def right(self, angle_degrees):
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
        defaultrunner.callback(self.event_type, type="exchange",
                            message=msg, expectedResponse=expectedResponse, turtle=turtle)


    def left(self, angle_degrees):
        self.right(-angle_degrees)

    def circle(self, r, x):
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
        defaultrunner.callback(self.event_type, type="exchange",
                            message=msg, expectedResponse=expectedResponse, turtle=turtle)

    def rightArc(self, r, x):
        self.circle(r, x)


    def leftArc(self, r, x):
        self.circle(r, x)


    def _toolUp(self):
        global message_id
        msg = bytearray(20)
        msg[0] = 0x02
        msg[1] = 0x00
        msg[2] = message_id & 0xFF
        message_id += 1
        msg[3] = 0x00
        msg[19] = _checkSum(msg)
        turtle = [["pen", False, 0]]
        defaultrunner.callback(self.event_type, type="exchange",
                            message=msg, expectedResponse=msg, turtle=turtle)


    penUp = _toolUp

    def _toolDown(self, tool):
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
        defaultrunner.callback(self.event_type, type="exchange",
                            message=msg, expectedResponse=msg, turtle=turtle)


    def penErase(self):
        gturtle.setPenColor("white")
        self._toolDown("eraser")


    def penDown(self):
        gturtle.setPenColor("black")
        self._toolDown("pen")

    def getPos(self):
        x, y = gturtle.getPos()
        return round(x / ratio, 1), round(y / ratio, 1)


    def heading(self):
        return gturtle.heading()


    def setPos(self, x, y):
        posX, posY = gturtle.getPos()
        position_x, position_y = posX / ratio, posY / ratio
        angle = self.heading()
        dx = x - position_x
        dy = y - position_y

        target_angle = (90 - math.degrees(math.atan2(dy, dx))) % 360
        angle_diff = (target_angle - angle) % 360
        if (angle_diff > 180):
            self.left(int(360 - angle_diff))
        else:
            self.right(int(angle_diff))
        distance = math.hypot(dx, dy)
        self.forward(round(distance, 1))


    def resetPos(self):
        gturtle.makeTurtle(self.event_type)
        if self.pen_down_initially:
            gturtle.penDown()
        else:
            gturtle.penUp()
        gturtle.speed(1)
        gturtle.setPenWidth(3)


def _make_global_functions(cls: Callable[[], rootrobotlike_singleton], globals: dict[str, Any]):
    instance = cls()
    for attr_name in dir(instance):
        if attr_name.startswith("_"):
            continue
        attr = getattr(instance, attr_name)
        if callable(attr):
            globals[attr_name] = attr