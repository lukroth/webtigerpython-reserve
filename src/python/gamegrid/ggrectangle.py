# GGRectangle.py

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
from typing import List, Tuple, Union

# Assuming these are defined in other Python files that will be translated
from .ggvector import GGVector
from . import ggline
from . import ggcircle
from .ggtypechecking import register_type, gg_isinstance as isinstance


@register_type
class GGRectangle:
    """
    Class representing a rotatable rectangle. The following terms for
    a rectangle with direction = 0 are used:
    <code><pre>
    (ulx, uly)            (urx, ury)
    vertex[0]             vertex[1]
    o--------------------->o    ==========>> direction    ---------->x
    ^      edges[0]        |                              |
    |                      |                              |
    |  e                e  |                              |
    |  d                d  |                              |
    |  g                g  |                              v
    |  e                e  | height                       y
    |  s                s  |
    | [3}              [1] |
    |                      |
    |      edges[2]        v
    o<---------------------o
    vertex[3]   width     vertex[2]
    (llx, lly)            (lrx, lry)
    </pre></code>
    The direction of the rectangle is defined as the angle (0..2*pi) of the
    vector direction of edges[0] clockwise with reference to the x-coordinate direction.
    When defining the rectangle instance by the 4 vertexes, it is assumed that the shape is
    a rectangle.
    """

    def __init__(self, *args):
        """
        Creates a new GGRectangle based on the provided arguments.

        Possible signatures:
        - GGRectangle(rect: GGRectangle)
        - GGRectangle(vertexes: List[GGVector])
        - GGRectangle(x0, y0, x1, y1, x2, y2, x3, y3)
        - GGRectangle(pt0, pt1, pt2, pt3) where ptn is a Point2D.Double
        - GGRectangle(center: GGVector, direction: float, width: float, height: float)
        - GGRectangle(rect: pygame.Rect)
        """
        self.vertexes = [GGVector() for _ in range(4)]
        self.edges = [GGVector() for _ in range(4)]

        # GGRectangle(rect: GGRectangle)
        if len(args) == 1 and isinstance(args[0], GGRectangle):
            rect = args[0]
            vertexes = rect.getVertexes()
            for i in range(4):
                self.vertexes[i] = vertexes[i].clone()
            edges = rect.getEdges()
            for i in range(4):
                self.edges[i] = edges[i].clone()

        # GGRectangle(vertexes: List[GGVector])
        elif len(args) == 1 and isinstance(args[0], list) and len(args[0]) == 4:
            vertexes = args[0]
            for i in range(4):
                self.vertexes[i] = vertexes[i].clone()
            self.buildEdges()

        # GGRectangle(x0, y0, x1, y1, x2, y2, x3, y3)
        elif len(args) == 8:
            x0, y0, x1, y1, x2, y2, x3, y3 = args
            self.vertexes[0].x = x0
            self.vertexes[0].y = y0
            self.vertexes[1].x = x1
            self.vertexes[1].y = y1
            self.vertexes[2].x = x2
            self.vertexes[2].y = y2
            self.vertexes[3].x = x3
            self.vertexes[3].y = y3
            self.buildEdges()

        # GGRectangle(pt0, pt1, pt2, pt3) where ptn is a Point2D.Double
        elif len(args) == 4 and all(hasattr(pt, 'x') and hasattr(pt, 'y') for pt in args):
            pt0, pt1, pt2, pt3 = args
            self.vertexes[0].x = pt0.x
            self.vertexes[0].y = pt0.y
            self.vertexes[1].x = pt1.x
            self.vertexes[1].y = pt1.y
            self.vertexes[2].x = pt2.x
            self.vertexes[2].y = pt2.y
            self.vertexes[3].x = pt3.x
            self.vertexes[3].y = pt3.y
            self.buildEdges()

        # GGRectangle(center: GGVector, direction: float, width: float, height: float)
        elif len(args) == 4 and isinstance(args[0], GGVector):
            center, direction, width, height = args
            e1 = GGVector(math.cos(direction), math.sin(direction))
            e2 = GGVector(math.cos(math.pi / 2 + direction),
                          math.sin(math.pi / 2 + direction))
            self.vertexes[0] = center.add(
                e1.mult(-width / 2).add(e2.mult(-height / 2)))
            self.vertexes[1] = center.add(
                e1.mult(width / 2).add(e2.mult(-height / 2)))
            self.vertexes[2] = center.add(
                e1.mult(width / 2).add(e2.mult(height / 2)))
            self.vertexes[3] = center.add(
                e1.mult(-width / 2).add(e2.mult(height / 2)))
            self.buildEdges()

        # GGRectangle(rect: pygame.Rect)
        elif len(args) == 1 and hasattr(args[0], 'x') and hasattr(args[0], 'y') and hasattr(args[0], 'width') and hasattr(args[0], 'height'):
            rect = args[0]
            self.vertexes[0] = GGVector(rect.x, rect.y)
            self.vertexes[1] = GGVector(rect.x + rect.width, rect.y)
            self.vertexes[2] = GGVector(
                rect.x + rect.width, rect.y + rect.height)
            self.vertexes[3] = GGVector(rect.x, rect.y + rect.height)
            self.buildEdges()

        else:
            raise TypeError("Invalid arguments for GGRectangle constructor")

    def buildEdges(self):
        """Calculate the edges based on the vertexes."""
        for i in range(3):
            self.edges[i] = self.vertexes[i + 1].sub(self.vertexes[i])
        self.edges[3] = self.vertexes[0].sub(self.vertexes[3])

    def rotate(self, *args):
        """
        Rotates the rectangle.

        Possible signatures:
        - rotate(angle: float) - Rotates with rotation center at (0, 0)
        - rotate(rotationCenter: GGVector, angle: float) - Rotates with given rotation center
        """
        if len(args) == 1:
            # Rotates with rotation center at (0, 0)
            angle = args[0]
            for i in range(4):
                self.vertexes[i].rotate(angle)
            self.buildEdges()
        elif len(args) == 2 and isinstance(args[0], GGVector):
            # Rotates with given rotation center
            rotationCenter, angle = args
            center = self.getCenter()
            self.translate(center.invert())
            for i in range(4):
                self.vertexes[i].rotate(angle)
            self.translate(center)
            self.buildEdges()
        else:
            raise TypeError("Invalid arguments for rotate method")

    def translate(self, v: GGVector):
        """
        Translates by the given vector.

        Args:
            v: the translation vector
        """
        for i in range(4):
            self.vertexes[i].x += v.x
            self.vertexes[i].y += v.y
        self.buildEdges()

    def getVertexes(self) -> List[GGVector]:
        """
        Returns a GGVector array with 4 GGVectors whose values are copies of
        the original vertexes.

        Returns:
            a list of 4 GGVector objects
        """
        tmp = [None] * 4
        for i in range(4):
            tmp[i] = self.vertexes[i].clone()
        return tmp

    def getEdges(self) -> List[GGVector]:
        """
        Returns a GGVector array with 4 GGVectors whose values are copies of
        the original edges.

        Returns:
            a list of 4 GGVector objects
        """
        tmp = [None] * 4
        for i in range(4):
            tmp[i] = self.edges[i].clone()
        return tmp

    def getCenter(self) -> GGVector:
        """
        Returns a vector that points to the center of the rectangle.

        Returns:
            a GGVector that points to the center
        """
        return (self.vertexes[2].add(self.vertexes[0])).mult(0.5)

    def getWidth(self) -> float:
        """
        Returns the width of the rectangle.

        Returns:
            the width (length of edges[0])
        """
        return self.edges[0].magnitude()

    def getHeight(self) -> float:
        """
        Returns the height of the rectangle.

        Returns:
            the height (length of edges[1])
        """
        return self.edges[1].magnitude()

    def getDirection(self) -> float:
        """
        Direction of edges[0], zero to west, clockwise 0..2*pi

        Returns:
            the direction (arc 0.. 2*pi)
        """
        return self.edges[0].getDirection()

    def getCircumradius(self) -> float:
        """
        Returns the circumradius of the rectangle.

        Returns:
            the circumradius, e.g. the radius of the circle through the vertexes
        """
        diagonal = self.vertexes[0].sub(self.vertexes[2])
        return 0.5 * diagonal.magnitude()

    def clone(self) -> 'GGRectangle':
        """
        Returns a new rectangle with same vertices and edges as the original.

        Returns:
            a clone of the original rectangle
        """
        return GGRectangle(self)

    def __str__(self) -> str:
        """
        Returns a string that enumerates vertexes, edges, center, width, height and direction.

        Returns:
            a string representation of the rectangle
        """
        sb = []
        sb.append("Vertexes: ")
        for i in range(4):
            sb.append(f"{self.getVertexes()[i]} ")
        sb.append("\nEdges: ")
        for i in range(4):
            sb.append(f"{self.getEdges()[i]} ")
        center = self.getCenter()
        sb.append(f"\nCenter: {center}")
        width = self.getWidth()
        sb.append(f"\nWidth: {width}")
        height = self.getHeight()
        sb.append(f"\nHeight: {height}")
        direction = self.getDirection()
        sb.append(f"\nDirection: {direction}")
        return "".join(sb)

    def isIntersecting(self, other, isRotatable=None) -> bool:
        """
        Returns true if the current rectangle intersects with the given object.

        Overloaded method that checks for intersection with different geometric objects:
        - GGRectangle: Check if two rectangles intersect
        - GGLine: Check if a line intersects with the rectangle
        - GGCircle: Check if a circle intersects with the rectangle
        - GGVector: Check if a point is within the rectangle

        Args:
            other: The geometric object to check for intersection
            isRotatable: For GGVector, if false, the axis-parallel rectangle is assumed; 
                         if true, the rectangle may be rotated

        Returns:
            True if there is an intersection, False otherwise
        """
        # For GGVector with isRotatable parameter
        if isinstance(other, GGVector) and isRotatable is not None:
            return self._isIntersectingVector(other, isRotatable)
        # For GGRectangle
        elif isinstance(other, GGRectangle):
            return self._isIntersectingRectangle(other)
        # For GGLine
        elif isinstance(other, ggline.GGLine):
            return self._isIntersectingLine(other)
        # For GGCircle
        elif isinstance(other, ggcircle.GGCircle):
            return other.isIntersecting(self)
        # For GGVector without isRotatable parameter (default: True)
        elif isinstance(other, GGVector):
            return self._isIntersectingVector(other, True)
        else:
            raise TypeError(f"Cannot check intersection with {type(other)}")

    def _isIntersectingRectangle(self, rect: 'GGRectangle') -> bool:
        """
        Returns true if the current rectangle intersects with the given rectangle.

        Implements the Separating Axis Theorem (SAT).

        Args:
            rect: the rectangle to be checked for intersection with the current rectangle

        Returns:
            true, if the two rectangles intersect; otherwise false
        """
        # 4 axis for the projections:
        # they must be parallel to the polygons edges, for two rectangles this
        # gives 8 axis, but two are parallel, so only one of them is needed.
        # We select two perpendicular edges for each rectangle
        axis = [None] * 4
        axis[0] = self.edges[0]
        axis[1] = self.edges[1]
        axis[2] = rect.getEdges()[0]
        axis[3] = rect.getEdges()[1]

        # Algorithm (Separating Axis Theorem, SAT)
        # On each axis:
        # Consider the projection points of all 4 vertexes of the first rectangle.
        # They span a first region on this axis. Consider the second region
        # for the second rectangle. Check if these two regions overlaps.
        #
        # As soon as you find an axis, where the regions do not overlap, the rectangles
        # do not intersect, e.g if the regions overlap on every axis, the rectangles
        # intersects

        for i in range(4):
            magnitudeSquare = axis[i].x * axis[i].x + axis[i].y * axis[i].y

            projections = [None] * 4
            positions = [0.0] * 4
            for k in range(4):
                # For current rectangle, projection vector for 4 vertexes on axis
                projections[k] = axis[i].mult(
                    (self.vertexes[k].dot(axis[i])) / magnitudeSquare)
                # Trick: This is a measure where the projection points are
                positions[k] = projections[k].dot(axis[i])

            # Determine the min and max for rectangle 1
            min1 = positions[0]
            max1 = positions[0]
            for k in range(1, 4):
                if positions[k] > max1:
                    max1 = positions[k]
                if positions[k] < min1:
                    min1 = positions[k]

            # Same for given rectangle
            for k in range(4):
                projections[k] = axis[i].mult(
                    (rect.getVertexes()[k].dot(axis[i])) / magnitudeSquare)
                positions[k] = projections[k].dot(axis[i])

            # Determine the min and max for rectangle 2
            min2 = positions[0]
            max2 = positions[0]
            for k in range(1, 4):
                if positions[k] > max2:
                    max2 = positions[k]
                if positions[k] < min2:
                    min2 = positions[k]

            # Check for overlap of projections
            # all 4 axis must have an overlap to have an intersection
            if min2 > max1 or min1 > max2:  # true if no overlap
                return False

        return True

    def _isIntersectingLine(self, line: ggline.GGLine) -> bool:
        """
        Returns true if the current rectangle intersects with the given line segment.

        Args:
            line: the line segment to be checked for intersection with the current rectangle

        Returns:
            true, if the line and the rectangle intersect; otherwise false
        """
        # See comments for SAT in _isIntersectingRectangle
        axis = [None] * 4
        axis[0] = self.edges[0]
        axis[1] = self.edges[1]
        axis[2] = line.getEndVector().sub(line.getStartVector())
        axis[3] = GGVector(-axis[2].y, axis[2].x)  # Perpendicular to line

        for i in range(4):
            magnitudeSquare = axis[i].x * axis[i].x + axis[i].y * axis[i].y

            projections = [None] * 4
            positions = [0.0] * 4
            for k in range(4):
                projections[k] = axis[i].mult(
                    (self.vertexes[k].dot(axis[i])) / magnitudeSquare)
                positions[k] = projections[k].dot(axis[i])

            # Determine the min and max for rectangle
            min1 = positions[0]
            max1 = positions[0]
            for k in range(1, 4):
                if positions[k] > max1:
                    max1 = positions[k]
                if positions[k] < min1:
                    min1 = positions[k]

            # Same for given line
            for k in range(2):
                projections[k] = axis[i].mult(
                    (line.getVertexes()[k].dot(axis[i])) / magnitudeSquare)
                positions[k] = projections[k].dot(axis[i])

            min2 = positions[0]
            max2 = positions[0]
            if positions[1] > max2:
                max2 = positions[1]
            if positions[1] < min2:
                min2 = positions[1]

            # Check for overlap of projections
            if min2 > max1 or min1 > max2:
                return False

        return True

    def _isIntersectingVector(self, vector: GGVector, isRotatable: bool, pix=None) -> bool:
        """
        Returns true if the given point is part of the rectangle area.

        Args:
            vector: the vector to be checked for intersection
            isRotatable: if false, the axis-parallel rectangle is assumed; if true,
                         the rectangle may be rotated
            pix: optional point to store intersection coordinates

        Returns:
            true, if the vector (end point) lays inside or on the border of the rectangle; otherwise false
        """
        # For Python implementation, create a Point if none is provided
        if pix is None:
            class Point:
                def __init__(self):
                    self.x = 0
                    self.y = 0
            pix = Point()

        # Transform to coordinate system CS with zero in center of rectangle
        # and axis parallel to the edges
        v = self.getCenter()
        theta = self.getDirection()

        # Transform given vector
        vTrans = vector.add(v.invert())
        if isRotatable:
            vTrans.rotate(-theta)

        # Transform rectangle
        rectTrans = self.clone()
        rectTrans.translate(v.invert())
        if isRotatable:
            rectTrans.rotate(-theta)

        a = rectTrans.getWidth() / 2
        b = rectTrans.getHeight() / 2
        if (vTrans.x >= -a and vTrans.x <= a and
                vTrans.y >= -b and vTrans.y <= b):
            pix.x = int(vTrans.x)
            pix.y = int(vTrans.y)
            return True

        return False

    def isEqual(self, rect: 'GGRectangle') -> bool:
        """
        Returns true, if the current rectangle is identical to the given rectangle.

        Args:
            rect: the rectangle to compare

        Returns:
            true, if both rectangles are identical
        """
        vertexes = rect.getVertexes()
        for i in range(4):
            if not vertexes[i].isEqual(self.vertexes[i]):
                return False
        return True

    def getAWTRectangle(self):
        """
        Makes only sense, if the GGRectangle has direction 0, 90, 180, 270 degrees
        Returns a pygame.Rect representing the bounding box of this rectangle
        """
        # This is used internally and is kept for compatibility
        import pygame

        minx = int(min(
            min(self.vertexes[0].x, self.vertexes[1].x),
            min(self.vertexes[2].x, self.vertexes[3].x)))
        miny = int(min(
            min(self.vertexes[0].y, self.vertexes[1].y),
            min(self.vertexes[2].y, self.vertexes[3].y)))
        maxx = int(max(
            max(self.vertexes[0].x, self.vertexes[1].x),
            max(self.vertexes[2].x, self.vertexes[3].x)))
        maxy = int(max(
            max(self.vertexes[0].y, self.vertexes[1].y),
            max(self.vertexes[2].y, self.vertexes[3].y)))

        return pygame.Rect(minx, miny, maxx-minx, maxy-miny)
