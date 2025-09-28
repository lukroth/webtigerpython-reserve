def clampConvert(value, dataType, clampRange=(None, None)):
    try:
        value = dataType(value)
    except:
        raise TypeError(f"Cannot convert from {type(value)} to {dataType}")
    if dataType == float:
        value = round(value, 2)
    match clampRange:
        case (None, None):
            return value
        case (None, maximum):
            return min(value, maximum)
        case (minimum, None):
            return max(minimum, value)
    return max(min(value, clampRange[1]), clampRange[0])


def rgbCheck(rgb):
    if len(rgb) != 3:
        raise ValueError(f"{len(rgb)} values were provided, exactly 3 needed")
    return clampConvertList(rgb, int, (0, 255))


def stringCheck(string):
    if not isinstance(string, str):
        raise ValueError("string should be a standard String")
    return string


def pointCheck(point, dim, dataType):
    if len(point) != dim:
        raise ValueError(
            f"Provide points of dimension {dim} not dimension {len(point)}")
    return clampConvertList(point, dataType)


def clampConvertList(arr, dataType, clampRange=(None, None)):
    return list(map(lambda x: clampConvert(x, dataType, clampRange), arr))


def pointCheck(point, dim, dataType):
    if len(point) != dim:
        raise ValueError(
            f"Provide points of dimension {dim} not dimension {len(point)}")
    return clampConvertList(point, dataType)


def clampConvertList(arr, dataType, clampRange=(None, None)):
    return list(map(lambda x: clampConvert(x, dataType, clampRange), arr))
