
from rootRobot.rootrobotlike import rootrobotlike_singleton, _make_global_functions

class rootRobot(rootrobotlike_singleton):
    def __init__(self):
        super().__init__(
            event_type="rootRobot",
            pen_down_initially=False,
        )

_make_global_functions(rootRobot, globals())
