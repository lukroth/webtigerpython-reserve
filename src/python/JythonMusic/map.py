from typing import Sequence, Optional


class Map:
    @staticmethod
    def mapValue(value: float, minValue: float, maxValue: float, minResult: float, maxResult: float) -> float | int:
        # linearly maps value from [minValue, maxValue] to range [minResult, maxResult]
        # for both minResult, maxResult ints -> result is floored to int, else a float is returned

        v = float(value)
        minv = float(minValue)
        maxv = float(maxValue)
        minr = float(minResult)
        maxr = float(maxResult)

        if maxv == minv:
            raise ValueError("input range cannot be zero")

        # proportion in input range
        prop = (v - minv) / (maxv - minv)
        mapped = prop * (maxr - minr) + minr

        # if both ends of output range were ints, floor to int
        if isinstance(minResult, int) and isinstance(maxResult, int):
            return int(mapped)
        return mapped

    @staticmethod
    def mapScale(value: float, minValue: float, maxValue: float, minResult: float, maxResult: float,
                 scale: Optional[Sequence[int]] = None, key: int = 0) -> float | int:
        # quantizes to closest pitch category (between 0 and 11) of scale. key shifts the root
        # without optional scale argument, it's identical to mapValue()

        mapped = float(Map.mapValue(value, minValue,
                       maxValue, minResult, maxResult))
        if scale is None:
            # is equivalent to mapValue
            return mapped

        # build transposed pitch‐class set
        pitch_class_set = sorted(((pitch_class + key) % 12)
                                 for pitch_class in scale)

        # find integer octave & remainder
        base = int(mapped) - (int(mapped) % 12)
        rem = mapped % 12

        # find  nearest_pitch_class from pitch_class_set
        nearest_pitch_class = min(
            pitch_class_set, key=lambda pitch_class: abs(pitch_class - rem))
        result = base + nearest_pitch_class

        # clamp to the target range
        low = int(minResult) if isinstance(
            minResult, int) else float(minResult)
        high = int(maxResult) if isinstance(
            maxResult, int) else float(maxResult)
        if result < low:
            return low
        if result > high:
            return high
        return result


# for consistency with JythonMusic's method calling
def mapValue(
    value: float,
    minValue: float,
    maxValue: float,
    minResult: float,
    maxResult: float
) -> float | int:
    return Map.mapValue(value, minValue, maxValue, minResult, maxResult)


def mapScale(
    value: float,
    minValue: float,
    maxValue: float,
    minResult: float,
    maxResult: float,
    scale: Optional[Sequence[int]] = None,
    key: int = 0
) -> float | int:
    return Map.mapScale(value, minValue, maxValue, minResult, maxResult, scale, key)
