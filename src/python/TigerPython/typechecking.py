def isInteger(value):
    """
    Check if the value is an integer.
    """
    return isinstance(value, int)


def isFloat(value):
    """
    Check if the value is a float.
    """
    return isinstance(value, float)


def isString(value):
    """
    Check if the value is a string.
    """
    return isinstance(value, str)


def isBoolean(value):
    """
    Check if the value is a boolean.
    """
    return isinstance(value, bool)


def isList(value):
    """
    Check if the value is a list.
    """
    return isinstance(value, list)


def isDictionary(value):
    """
    Check if the value is a dictionary.
    """
    return isinstance(value, dict)


def addTPTypeChecks(add=True):
    if add:
        __builtins__['isInteger'] = isInteger
        __builtins__['isFloat'] = isFloat
        __builtins__['isString'] = isString
        __builtins__['isBoolean'] = isBoolean
        __builtins__['isList'] = isList
        __builtins__['isDictionary'] = isDictionary
    else:
        __builtins__.pop("isInteger", None)
        __builtins__.pop("isFloat", None)
        __builtins__.pop("isString", None)
        __builtins__.pop("isBoolean", None)
        __builtins__.pop("isList", None)
        __builtins__.pop("isDictionary", None)
