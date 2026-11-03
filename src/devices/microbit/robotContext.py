class RobotContext:
    @staticmethod
    def setStartPosition(x, y):
        print('RobotContext.setStartPosition(' + str(x) + ',' + str(y) + ')')

    @staticmethod
    def setStartDirection(w):
        print('RobotContext.setStartDirection(' + str(w) + ')')

    @staticmethod
    def enableTrace(on=True):
        print('RobotContext.enableTrace(' + str(on) + ')')

    @staticmethod
    def enableRotCenter(on=True):
        print('RobotContext.enableRotCenter(' + str(on) + ')')

    @staticmethod
    def useBackground(sprite):
        print('RobotContext.useBackground(' + str(sprite) + ')')

    @staticmethod
    def useObstacle(sprite, x=None, y=None):
        args = str(sprite)
        if x is not None and y is not None:
            args = args + ',' + str(x) + ',' + str(y)
        print('RobotContext.useObstacle(' + args + ')')

    @staticmethod
    def useTarget(sprite, mesh, x, y):
        pts = []
        for p in mesh:
            pts.append('[' + str(p[0]) + ',' + str(p[1]) + ']')
        meshStr = '[' + ','.join(pts) + ']'
        print('RobotContext.useTarget(' + str(sprite) + ';' + meshStr + ';' + str(x) + ';' + str(y) + ')')


def setBeamAreaColor(color):
    print('setBeamAreaColor(' + str(color) + ')')


def setProximityCircleColor(color):
    print('setProximityCircleColor(' + str(color) + ')')


def setMeshTriangleColor(color):
    print('setMeshTriangleColor(' + str(color) + ')')


def eraseBeamArea():
    print('eraseBeamArea()')
