import inspect


class NotImplementedError(NotImplementedError):
    def __init__(self):
        func_name = inspect.stack()[1].function
        message = f"{func_name} is not currently implemented in WebTigerPython. If this functionality is critical to your needs, please submit a bug report to the development team."
        super().__init__(message)
