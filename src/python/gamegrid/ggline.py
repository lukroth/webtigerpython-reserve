import math
from typing import List, Optional, Tuple, Union

import pygame
from pygame import Rect

from . import ggcircle
from .ggtypechecking import gg_isinstance as isinstance
from .ggtypechecking import register_type
from .ggvector import GGVector

"""
Class representing a line segment. Start and endpoint are given by a GGVector.
"""


@register_type
class GGLine:
    def __init__(self, *args):
        """
        Creates a new GGLine from given parameters.
        Overloaded constructor that accepts:
        1. A GGLine object
        2. Two GGVector objects (start and end)
        3. An array of two GGVector objects
        """
        if len(args) == 1:
            if isinstance(args[0], GGLine):
                # Creates a new GGLine from given GGLine
                line = args[0]
                self.startVector = line.getStartVector()
                self.endVector = line.getEndVector()
            elif isinstance(args[0], list) and len(args[0]) == 2:
                # Creates a new GGLine from given start and end point vertexes
                vertexes = args[0]
                self.startVector = vertexes[0].clone()
                self.endVector = vertexes[1].clone()
        elif len(args) == 2:
            # Creates a new GGLine from given start and end point
            startVector, endVector = args
            self.startVector = startVector.clone()
            self.endVector = endVector.clone()

    def getStartVector(self) -> GGVector:
        """
        Returns the start vector.
        @return a clone of the start point
        """
        return self.startVector.clone()

    def getEndVector(self) -> GGVector:
        """
        Returns the end vector.
        @return a clone of the end point
        """
        return self.endVector.clone()

    def getStartPoint(self) -> pygame.Rect:
        """
        Returns the start point (GGVector components casted to int).
        @return the start point
        """
        return pygame.Rect(int(self.startVector.x), int(self.startVector.y), 0, 0)

    def getEndPoint(self) -> pygame.Rect:
        """
        Returns the end point (GGVector components casted to int).
        @return the end point
        """
        return pygame.Rect(int(self.endVector.x), int(self.endVector.y), 0, 0)

    def getVertexes(self) -> List[GGVector]:
        """
        Returns the vertexes of the line (startVector, endVector).
        @return a clone of the vertexes
        """
        tmp = [None] * 2
        tmp[0] = self.startVector.clone()
        tmp[1] = self.endVector.clone()
        return tmp

    def translate(self, v: GGVector) -> None:
        """
        Performs a translation by the given vector.
        @param v the translation vector
        """
        self.startVector = self.startVector.add(v)
        self.endVector = self.endVector.add(v)

    def clone(self) -> 'GGLine':
        """
        Returns a new GGLine with same start and end vector.
        @return a clone of the original line
        """
        return GGLine(self)

    def __str__(self) -> str:
        """
        Returns a string that enumerates start and end vector.
        @return a string representation of the line
        """
        return f"line segment from {self.startVector} to {self.endVector}"

    def isIntersecting(self, *args) -> bool:
        """
        Overloaded method that checks for intersection with:
        1. Another GGLine
        2. A GGVector with error parameter
        3. A GGCircle
        4. An image with position and rotation

        @return true if intersecting, false otherwise
        """
        if len(args) == 1 and isinstance(args[0], GGLine):
            # Returns true if the current line segment intersects with the given line segment
            line = args[0]
            start = line.getStartVector()
            end = line.getEndVector()

            xmin1 = min(self.startVector.x, self.endVector.x)
            xmax1 = max(self.startVector.x, self.endVector.x)
            xmin2 = min(start.x, end.x)
            xmax2 = max(start.x, end.x)

            if xmin1 > xmax2 or xmin2 > xmax1:
                return False

            # Assume the line equations a1*x + b1*y = c1, a2*x + b2*y = c2
            a1 = self.endVector.y - self.startVector.y
            b1 = self.startVector.x - self.endVector.x
            c1 = a1 * self.startVector.x + b1 * self.startVector.y

            a2 = end.y - start.y
            b2 = start.x - end.x
            c2 = a2 * start.x + b2 * start.y

            # Intersection
            det = a1 * b2 - a2 * b1
            if det == 0:  # parallel
                if a1 * start.x + b1 * start.y == c1:  # colinear
                    if xmin1 >= xmin2 and xmin1 <= xmax2:
                        return True
                    if xmax1 >= xmin2 and xmax1 <= xmax2:
                        return True
                    if xmin2 >= xmin1 and xmin2 <= xmax1:
                        return True
                    if xmin2 >= xmin1 and xmin2 <= xmax1:
                        return True
                else:
                    return False
            else:  # not parallel
                x = (b2 * c1 - b1 * c2) / det
                y = (a1 * c2 - a2 * c1) / det
                if x >= xmin1 and x <= xmax1 and x >= xmin2 and x <= xmax2:
                    return True
            return False

        elif len(args) == 2 and isinstance(args[0], GGVector):
            # Returns true if the given point is part of the line segment
            v, error = args
            # Assume the line equations a*x + b*y = c
            a = self.endVector.y - self.startVector.y
            b = self.startVector.x - self.endVector.x
            c = a * self.startVector.x + b * self.startVector.y
            if abs((a * v.x + b * v.y - c)) < error:  # Point is on line, is it on line segment?
                xmin = min(self.startVector.x, self.endVector.x)
                xmax = max(self.startVector.x, self.endVector.x)
                if v.x >= xmin and v.x <= xmax:
                    return True
            return False

        elif len(args) == 1 and isinstance(args[0], ggcircle.GGCircle):
            # Returns true if the current line intersects with the given circle
            circle = args[0]
            # Translate start point to CS origin and end point is on x-axis
            end = self.endVector.sub(self.startVector)
            direction = end.getDirection()
            end.rotate(-direction)

            center = circle.getCenter().sub(self.startVector)
            center.rotate(-direction)

            if center.x > 0 and center.x < end.x:  # Circle along the line
                if abs(center.y) <= circle.getRadius():
                    return True
                else:
                    return False

            if center.x <= 0:  # Circle near start of segment (CS zero)
                if center.magnitude2() <= circle.radius * circle.radius:
                    return True
                else:
                    return False

            if center.x >= end.x:  # Circle near end of segment
                if center.sub(end).magnitude2() <= circle.radius * circle.radius:
                    return True
                else:
                    return False
            return False

        elif len(args) == 4:
            # Returns true if at least one point of the line segment intersects with non-transparent pixels
            imageCenter, imageDirection, image, isRotatable = args
            lineVector = self.endVector.sub(self.startVector)
            lineLength = int(lineVector.magnitude() + 0.5)
            lineVector = lineVector.mult(
                1.0 / lineLength) if lineLength > 0 else lineVector  # Unit vector
            for i in range(lineLength + 1):
                v = self.startVector.add(lineVector.mult(i))
                if v.isIntersecting(imageCenter, imageDirection, image, isRotatable):
                    return True
            return False

    @staticmethod
    def getDividingPoint(pt1: pygame.Rect, pt2: pygame.Rect, ratio: float) -> pygame.Rect:
        """
        Returns the point on the line through the point pt1 and the point
        pt2 that is in distance ratio times the length from pt1 to pt2 from
        pt1. For ratio < 0 the point is in the opposite direction.
        @param pt1 the start point of the line section
        @param pt2 the end point of the line section
        @param ratio the distance ratio (any negative or positive double value)
        @return the dividing point (rounded to int)
        """
        v1 = GGVector(pt1.x, pt1.y)
        v2 = GGVector(pt2.x, pt2.y)
        dv = v2.sub(v1)
        v = v1.add(dv.mult(ratio))
        return pygame.Rect(int(v.x + 0.5), int(v.y + 0.5), 0, 0)
