# GGVector.py

"""
This software is part of the JGameGrid package.
It is Open Source Free Software, so you may
- run the code for any purpose
- study how the code works and adapt it to your needs
- integrate all or parts of the code in your own programs
- redistribute copies of the code
- improve the code and release your improvements to the public
However the use of the code is entirely your responsibility.

Author: Aegidius Pluess, www.aplu.ch
"""

import math
import pygame
from typing import Union, Tuple
from .ggtypechecking import register_type

"""
Class representing a two-dimensional vector with double coordinates (x, y).
The following situation is assumed:

     (0, 0) o------------------>x-axis
            | .  / direction
            |  .
            |   .vector
            |    .
            |     .
            |      *
            |      
            v
          y-axis

The direction of the vector is defined as the angle (0..2*pi) of the
vector direction clockwise with reference to the x-coordinate direction.
"""


@register_type
class GGVector:
    """
    The public x-coordinate.
    """
    x: float

    """
    The public y-coordinate.
    """
    y: float

    def __init__(self, x=None, y=None) -> None:
        """
        Constructs a vector from given coordinates.
        Multiple constructors are overloaded:
        - GGVector() creates a zero vector (0, 0)
        - GGVector(Point) creates a vector from a Point
        - GGVector(int, int) creates a vector from integer coordinates
        - GGVector(float, float) creates a vector from float coordinates
        """
        if x is None and y is None:
            # Default constructor
            self.x = 0
            self.y = 0
        elif y is not None:
            # Constructor with two coordinates
            self.x = x
            self.y = y
        # type(x) == pygame.Rect or (hasattr(x, 'x') and hasattr(x, 'y')):
        else:
            # Equivalent to Point in Java
            self.x = float(x.x)
            self.y = float(x.y)

    def magnitude(self) -> float:
        """
        Returns the magnitude (length) of the vector.
        @return the magnitude
        """
        return math.sqrt(self.x * self.x + self.y * self.y)

    def magnitude2(self) -> float:
        """
        Returns the square of the magnitude, without squareroot calculation.
        This is useful when performance is an issue.
        @return the square of the magnitude
        """
        return self.x * self.x + self.y * self.y

    def normalize(self) -> None:
        """
        Modifies the vector to unit magnitude.
        """
        magnitude = self.magnitude()
        self.x = self.x / magnitude
        self.y = self.y / magnitude

    def getNormalized(self) -> 'GGVector':
        """
        Returns a new vector with magnitude 1 in the direction of the given vector.
        @return a unit vector with same direction
        """
        magnitude = self.magnitude()
        return GGVector(self.x / magnitude, self.y / magnitude)

    def getDirection(self) -> float:
        """
        Returns the direction of the vector (range 0..2*pi)
        @return the direction of the vector (in radian, zero to east, clockwise)
        """
        theta = math.atan2(self.y, self.x)
        if theta >= 0:
            return theta
        else:
            return 2 * math.pi + theta

    def rotate(self, angle: float) -> None:
        """
        Rotates the vector by the specified angle.
        @param angle the rotation angle (in radian, clockwise)
        """
        xnew = math.cos(angle) * self.x - math.sin(angle) * self.y
        ynew = math.sin(angle) * self.x + math.cos(angle) * self.y
        self.x = xnew
        self.y = ynew

    def dot(self, v: 'GGVector') -> float:
        """
        Returns the scalar product (dot product) of the current vector with the given vector.
        @param v the vector to take for the dot product
        @return the dot product
        """
        return self.x * v.x + self.y * v.y

    def distanceTo(self, v: 'GGVector') -> float:
        """
        Returns the distance between the current vector and the given vector.
        @param v the vector to take for the distance measurement
        @return the distance (magnitude of the vector difference)
        """
        return math.sqrt(math.pow(v.x - self.x, 2) + math.pow(v.y - self.y, 2))

    def point(self) -> pygame.Rect:
        """
        Returns the coordinates as a pygame.Rect by casting coordinates to integers.
        @return the point with rounded vector coordinates
        """
        return pygame.Rect(int(self.x), int(self.y), 0, 0)

    def pointD(self) -> Tuple[float, float]:
        """
        Returns the coordinates as a tuple of doubles.
        @return the (x,y) tuple with the vector coordinates
        """
        return (self.x, self.y)

    def add(self, v: 'GGVector') -> 'GGVector':
        """
        Returns a new vector that is the vector sum of the current vector and the given vector.
        Be aware that the current vector is not modified.
        @param v the vector to be added to the current vector
        @return the sum of the two vectors
        """
        return GGVector(self.x + v.x, self.y + v.y)

    def invert(self) -> 'GGVector':
        """
        Returns a new vector with inverted coordinates.
        Be aware that the current vector is not modified.
        @return the inverted vector
        """
        return GGVector(-self.x, -self.y)

    def sub(self, v: 'GGVector') -> 'GGVector':
        """
        Returns a new vector that is the vector difference of the current vector and the given vector.
        Be aware that the current vector is not modified.
        @param v the vector to be subtracted from the current vector
        @return the difference of the two vectors
        """
        return GGVector(self.x - v.x, self.y - v.y)

    def mult(self, b: Union[int, float]) -> 'GGVector':
        """
        Returns a new vector that is the product by a scalar of the current vector and the given factor.
        Be aware that the current vector is not modified.
        @param b the scale factor
        @return the vector that is scaled with the given factor
        """
        return GGVector(self.x * b, self.y * b)

    def clone(self) -> 'GGVector':
        """
        Returns a new vector with the same coordinates as the current vector.
        @return a clone of the current vector
        """
        return GGVector(self.x, self.y)

    def __str__(self) -> str:
        """
        Returns a string with the x-y-coordinates in the format (x, y).
        @return a string representation of the vector
        """
        return f"({self.x}, {self.y})"

    def isIntersecting(self, imageCenter: 'GGVector', imageDirection: float,
                       image: pygame.Surface, isRotatable: bool, pt=None) -> bool:
        """
        Returns true, if the current vector (casted to int values) points to a
        non-transparent pixel of the given image.
        @param imageCenter the vector to the center of the image
        @param imageDirection the direction of the image (angle of edge ulx --> uly
                             with respect to the positive x-direction (0..2*pi))
        @param image the pygame.Surface to check against
        @param isRotatable if true, the imageDirection is considered; otherwise
                         imageDirection = 0 is assumed
        @param pt optional point that gets filled with relative collision coordinates
        @return true, if the vector points to non-transparent pixels of the image
        """
        if pt is None:
            pt = pygame.Rect(0, 0, 0, 0)

        # Transform to coordinate system CS in image center
        v = self.clone()
        v = v.sub(imageCenter)

        # If distance outside circumcircle-> no collision
        width = image.get_width()
        height = image.get_height()
        a = width / 2.0
        b = height / 2.0
        if v.magnitude2() > (a * a + b * b):
            return False

        # CS axis parallel
        if isRotatable:
            v.rotate(-math.radians(imageDirection))
        # CS in upper left vertex
        ul = GGVector(-a, -b)
        v = v.sub(ul)

        # Use integer coordinates
        i = int(v.x)
        k = int(v.y)
        # Check if point is on a non-transparent pixel
        if i >= 0 and i < width and k >= 0 and k < height:  # point inside image
            color = image.get_at((i, k))
            alpha = color.a
            if alpha > 0:  # non-transparent
                pt.x = -width // 2 + i
                pt.y = -height // 2 + k
                return True
        return False

    def isEqual(self, v: 'GGVector') -> bool:
        """
        Returns true, if the current vector is identical to the given vector.
        @param v the vector to compare
        @return true, if both vectors are identical
        """
        if self.x == v.x and self.y == v.y:
            return True
        return False
