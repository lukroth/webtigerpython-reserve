import pygame
import math
from typing import Tuple, Union

# Assuming these are equivalent Python files that will be translated later
from .ggvector import GGVector
# from .ggrectangle import GGRectangle
from . import ggrectangle  # avoid circular import
from .ggtypechecking import register_type, gg_isinstance as isinstance


@register_type
class GGCircle:
    """
    Class representing a circle in the x-y-plane with a center vector and
    a radius (all doubles).
    """

    def __init__(self, center_or_radius=None, radius=None):
        """
        Constructs a circle with given center and radius.
        Supports multiple constructor patterns:
        - GGCircle(center: GGVector, radius: float)
        - GGCircle(radius: float)
        - GGCircle()
        - GGCircle(circle: GGCircle)
        """
        if center_or_radius is None:
            # Constructs a circle at (0, 0) with radius = 0
            self.center = GGVector(0, 0)
            self.radius = 0
        elif isinstance(center_or_radius, GGCircle):
            # Constructs a new circle with the same center and radius as the given circle
            circle = center_or_radius
            self.center = circle.center.clone()
            self.radius = circle.radius
        elif isinstance(center_or_radius, GGVector):
            # Constructs a circle with given center and radius
            self.center = center_or_radius.clone()
            self.radius = radius
        else:
            # Constructs a circle at (0, 0) with given radius
            self.center = GGVector(0, 0)
            self.radius = center_or_radius

    def getRadius(self) -> float:
        """
        Returns the radius of the circle.
        @return the radius of the circle
        """
        return self.radius

    def getCenter(self) -> GGVector:
        """
        Returns a copy of the center of the circle.
        @return a clone of the center of the circle
        """
        return self.center.clone()

    def clone(self) -> 'GGCircle':
        """
        Returns a new circle with the same center and radius as the current circle.
        """
        return GGCircle(self)

    def translate(self, v: GGVector) -> None:
        """
        Performs a translation by the given vector.
        @param v the translation vector
        """
        self.center = self.center.add(v)

    def isIntersecting(self, figure, imageDirection=None, image=None, isRotatable=None) -> bool:
        """
        Returns true if the current circle intersects with the given figure.
        Supports multiple method signatures:
        - isIntersecting(circle: GGCircle) -> bool
        - isIntersecting(rect: GGRectangle) -> bool
        - isIntersecting(rect: pygame.Rect) -> bool
        - isIntersecting(vector: GGVector) -> bool
        - isIntersecting(imageCenter: GGVector, imageDirection: float, 
                         image: pygame.Surface, isRotatable: bool) -> bool
        """
        if isinstance(figure, GGCircle):
            # Check intersection with another circle
            circle = figure
            dSquare = (self.radius + circle.radius) * \
                (self.radius + circle.radius)
            return (self.center.sub(circle.center).magnitude2() <= dSquare)

        elif isinstance(figure, ggrectangle.GGRectangle):
            # Check intersection with a GGRectangle
            rect = figure
            return self._isIntersectingRectangle(rect, self.center, self.radius, True)

        elif isinstance(figure, pygame.Rect):
            # Check intersection with a pygame.Rect
            # Convert pygame.Rect to GGRectangle
            rect = ggrectangle.GGRectangle(figure)
            return self._isIntersectingRectangle(rect, self.center, self.radius, False)

        elif isinstance(figure, GGVector):
            # Check if a point is inside the circle
            vector = figure
            if imageDirection is not None and image is not None and isRotatable is not None:
                # This is the 4-argument isIntersecting method
                return self._isIntersectingImage(figure, imageDirection, image, isRotatable)
            else:
                # This is the 1-argument isIntersecting with a vector
                return self._isIntersectingVector(vector)

        return False

    def _isIntersectingVector(self, vector: GGVector, pt=None) -> bool:
        """
        Returns true if the given points is part of the circle area.
        @param vector the vector to be checked for intersection
        @param pt (optional) a point to store intersection coordinates
        @return true, if the vector (end point) lays inside or on the border of the circle; otherwise false
        """
        if pt is None:
            pt = pygame.math.Vector2(0, 0)

        v = self.center.sub(vector)
        if v.magnitude2() <= self.radius * self.radius:
            pt.x = -int(v.x)
            pt.y = -int(v.y)
            return True
        return False

    def _isIntersectingRectangle(self, rectangle: 'ggrectangle.GGRectangle', center: GGVector,
                                 r: float, isRotated: bool) -> bool:
        """
        Helper method to check intersection with rectangles.
        """
        # Transform to coordinate system CS with zero in center of rectangle
        # and axis parallel to the edges
        v = rectangle.getCenter()
        theta = rectangle.getDirection()

        # Transform circle
        c = center.add(v.invert())
        if isRotated:
            c.rotate(-theta)

        # Transform rectangle
        rect = rectangle.clone()
        rect.translate(v.invert())
        if isRotated:
            rect.rotate(-theta)

        # --------- The following is done in the coordinate system CS --------
        # Check if the circle is far away
        circumradius = rect.getCircumradius()
        if c.magnitude() > circumradius + r:
            return False

        re = rect.getAWTRectangle()  # Possible, because rect is axis parallel
        a = re.width / 2
        b = re.height / 2

        # Check if center is in rectangle
        if c.x >= -a and c.x <= a and c.y >= -b and c.y <= b:
            return True

        # in strips left, right, top, bottom
        if c.y >= -b and c.y <= b:  # left or right
            if c.x >= a and c.x <= a + r:  # right
                return True
            if c.x >= -(a + r) and c.x <= -a:  # left
                return True

        if c.x >= -a and c.x <= a:  # top or bottom
            if c.y >= b and c.y <= b + r:  # top
                return True
            if c.y >= -(b + r) and c.y <= -b:  # bottom
                return True

        # in sectors
        if c.x >= a and c.x <= a + r:  # upper right or lower right
            if c.y >= b and c.y <= b + r:  # upper right
                ur = GGVector(re.x + re.width, re.y)
                d = c.sub(ur).magnitude2()
                if d <= r * r:
                    return True
            if c.y >= -(b + r) and c.y <= -b:  # lower right
                lr = GGVector(re.x + re.width, re.y + re.height)
                d = c.sub(lr).magnitude2()
                if d <= r * r:
                    return True

        if c.x >= -(a + r) and c.x <= -a:  # upper left or lower left
            if c.y >= b and c.y <= b + r:  # upper left
                ul = GGVector(re.x, re.y)
                d = c.sub(ul).magnitude2()
                if d <= r * r:
                    return True
            if c.y >= -(b + r) and c.y <= -b:  # lower left
                ll = GGVector(re.x, re.y + re.height)
                d = c.sub(ll).magnitude2()
                if d <= r * r:
                    return True
        return False

    def _isIntersectingImage(self, imageCenter: GGVector, imageDirection: float,
                             image: pygame.Surface, isRotatable: bool) -> bool:
        """
        Returns true, if area of the current circle intersects the
        non-transparent area of the given image.
        @param imageCenter the vector to the center of the image
        @param imageDirection the direction of the image (angle of edge ulx --> uly
        with respect to the positive x-direction (0..2*pi))
        @param image the pygame surface
        @param isRotatable if true, the imageDirection is considered; otherwise
        imageDirection = 0 is assumed
        """
        # If no intersection with circumcircle-> no collision
        width = image.get_width()
        height = image.get_height()
        a = width / 2.0
        b = height / 2.0
        circumcircle = GGCircle(imageCenter, math.sqrt(a * a + b * b))
        if not self.isIntersecting(circumcircle):
            return False

        # Transform to coordinate system CS in image center and axis parallel
        vCenter = self.center.clone()
        vCenter = vCenter.sub(imageCenter)
        if isRotatable:
            vCenter.rotate(-imageDirection)
        # CS in upper left vertex
        ul = GGVector(-a, -b)
        vCenter = vCenter.sub(ul)

        # Consider each pixel of the image: if non-transparent and within circle
        # we have a collision
        for i in range(width):
            for k in range(height):
                color = image.get_at((i, k))
                alpha = color.a
                if alpha != 0:  # non-transparent
                    pix = GGVector(i, k)
                    if pix.sub(vCenter).magnitude2() <= self.radius * self.radius:
                        return True
        return False

    def __str__(self) -> str:
        """
        Returns a string that enumerates center and radius.
        @return a string representation of the circle
        """
        return f"Center: {self.center} Radius: {self.radius}"

    def isEqual(self, circle: 'GGCircle') -> bool:
        """
        Returns true, if the current circle is identical to the given circle.
        @param circle the circle to compare
        @return true, if both circles are identical
        """
        if circle.getRadius() == self.radius and circle.getCenter().isEqual(self.center):
            return True
        return False
