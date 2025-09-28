from enum import Enum
from .ggtypechecking import register_type, gg_isinstance as isinstance
from .ggrectangle import GGRectangle
from .ggcircle import GGCircle


@register_type
class InteractionType(Enum):
    NONE = 0
    RECTANGLE = 1
    CIRCLE = 2
    IMAGE = 3


@register_type
class GGInteractionArea:
    def __init__(self, rectangle=None, circle=None, interactionType=None):
        """
        Constructor for GGInteractionArea

        Can be called either with:
        - rectangle, circle, interactionType parameters
        - another GGInteractionArea instance (for copy construction)
        """
        if isinstance(rectangle, GGInteractionArea):
            # Copy constructor
            area = rectangle
            self.rectangle: GGRectangle | None = area.rectangle  # type: ignore
            self.circle: GGCircle | None = area.circle  # type: ignore
            self.interactionType: InteractionType = area.interactionType  # type: ignore
        else:
            # Normal constructor
            self.rectangle: GGRectangle = rectangle  # type: ignore
            self.circle: GGCircle = circle  # type: ignore
            self.interactionType: InteractionType = interactionType  # type: ignore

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

    def getInteractionType(self):
        """
        Returns the interactionType.
        @return the type of the interaction detection
        """
        return self.interactionType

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

    def setInteractionType(self, interactionType: InteractionType):
        """
        Sets the type of interaction.
        @param interactionType the interaction type
        """
        self.interactionType = interactionType

    def clone(self):
        """
        Creates a clone of this interaction area
        """
        return GGInteractionArea(self)
