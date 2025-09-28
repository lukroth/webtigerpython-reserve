from enum import Enum
from .ggrectangle import GGRectangle
from .ggcircle import GGCircle
from .ggline import GGLine
from .ggvector import GGVector
from .ggtypechecking import register_type, gg_isinstance as isinstance


@register_type
class CollisionType(Enum):
    NONE = 0
    RECTANGLE = 1
    CIRCLE = 2
    LINE = 3
    SPOT = 4
    IMAGE = 5


@register_type
class GGCollisionArea:
    def __init__(self, rectangle=None, circle=None, line=None, spot=None, collisionType=None):
        """
        Constructor that can be called in two ways:
        1. With individual components
        2. With another GGCollisionArea instance (copy constructor)
        """
        if isinstance(rectangle, GGCollisionArea):
            # Copy constructor
            area: GGCollisionArea = rectangle  # type: ignore
            self.rectangle = area.rectangle
            self.circle = area.circle
            self.line = area.line
            self.spot = area.spot
            self.collisionType = area.collisionType
        else:
            # Component constructor
            self.rectangle = rectangle
            self.circle = circle
            self.line = line
            self.spot = spot
            self.collisionType = collisionType if collisionType is not None else CollisionType.NONE

    def getRectangle(self):
        """
        Returns a copy of the rectangle.
        @return a clone of the rectangle
        """
        if self.rectangle is not None:
            return self.rectangle.clone()
        return None

    def getCircle(self):
        """
        Returns a copy of the circle.
        @return a clone of the circle
        """
        if self.circle is not None:
            return self.circle.clone()
        return None

    def getLine(self):
        """
        Returns a copy of the line.
        @return a clone of the line
        """
        if self.line is not None:
            return self.line.clone()
        return None

    def getSpot(self):
        """
        Returns a copy of the spot.
        @return a clone of the spot
        """
        if self.spot is not None:
            return self.spot.clone()
        return None

    def getCollisionType(self):
        """
        Returns the collisionType.
        @return the type of the collision detection
        """
        return self.collisionType

    def setRectangle(self, rectangle):
        """
        Sets the rectangle to the given rectangle (reference copy).
        @param rectangle the rectangle reference to copy
        """
        self.rectangle = rectangle

    def setCircle(self, circle):
        """
        Sets the circle to the given circle (reference copy).
        @param circle the circle reference to copy
        """
        self.circle = circle

    def setLine(self, line):
        """
        Sets the line to the given line (reference copy).
        @param line the line reference to copy
        """
        self.line = line

    def setSpot(self, spot):
        """
        Sets the spot to the given spot (reference copy).
        @param spot the spot reference to copy
        """
        self.spot = spot

    def setCollisionType(self, collisionType):
        """
        Sets the type of collision
        @param collisionType the collision type
        """
        self.collisionType = collisionType

    def clone(self):
        """
        Creates a copy of this collision area
        """
        return GGCollisionArea(self)
