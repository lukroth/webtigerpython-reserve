
from rootRobot.rootrobotlike import rootrobotlike_singleton, _make_global_functions

class xBot(rootrobotlike_singleton):
    def __init__(self):
        super().__init__(
            event_type="xBot",
            pen_down_initially=True,
        )


_make_global_functions(xBot, globals())
