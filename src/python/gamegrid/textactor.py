from typing import Any, Optional, Tuple, Union

import pygame
from java.awt import Color, Font

from .actor import Actor


class TextActor(Actor):
    """
    Class that implements an actor to display text dynamically. This may be a
    better choice than displaying text as a sprite image, when the text changes
    at run-time in many different ways.
    """

    class TextInfo:
        def __init__(self):
            self.textWidth = 0
            self.textHeight = 0

    textInfo: Optional[TextInfo] = None  # static class variable

    def __init__(self, *args):
        """
        Multiple constructor signatures:
        1. TextActor(bool isRotatable, str text, Color textColor, Color bgColor, Font font)
        2. TextActor(str text, Color textColor, Color bgColor, Font font)
        3. TextActor(str text)
        """
        isRotatable: bool
        text: str
        textColor: Color
        bgColor: Color
        font: Font
        if len(args) == 5:
            # TextActor(bool isRotatable, str text, Color textColor, Color bgColor, Font font)
            isRotatable, text, textColor, bgColor, font = args
        elif len(args) == 4:
            # TextActor(str text, Color textColor, Color bgColor, Font font)
            isRotatable = False
            text, textColor, bgColor, font = args
        elif len(args) == 1:
            # TextActor(String text)
            isRotatable = False
            text = args[0]
            textColor = Color(0, 0, 0, 255)  # Color.black equivalent
            # transparent white ARGB = (255, 255,255, 0)
            bgColor = Color(255, 255, 255, 0)
            # Initialize pygame if needed for font creation
            if not pygame.get_init():
                pygame.init()
            font = Font(size=12)
        else:
            raise ValueError(
                "Invalid number of arguments for TextActor constructor")

        image = self.createTextImage(text, textColor, bgColor, font)
        super().__init__(isRotatable, image)

        assert TextActor.textInfo is not None
        self.textWidth = TextActor.textInfo.textWidth
        self.textHeight = TextActor.textInfo.textHeight

    @staticmethod
    def createTextImage(text: str, textColor: Color, bgColor: Color, font: Font):
        """
        Creates a text image with the specified properties.
        Equivalent to the Java createTextImage method.
        """
        TextActor.textInfo = TextActor.TextInfo()

        # Initialize pygame if not already done
        if not pygame.get_init():
            pygame.init()

        pygame_font = font.toPygameFont()

        # Calculate text dimensions (equivalent to getting FontMetrics)
        if text is None or len(text) == 0:
            textWidth = 1  # Match Java behavior
            textHeight = pygame_font.get_height()
            width = 2 * textWidth
            height = textHeight + 2
            textLayout = None
        else:
            # Get text dimensions using pygame font metrics
            text_surface = pygame_font.render(
                text, True, (0, 0, 0))  # dummy render for size
            textWidth = text_surface.get_width()
            textHeight = pygame_font.get_height()
            width = 2 * textWidth
            height = textHeight + 2
            textLayout = text_surface

        # Create surface with per-pixel alpha (equivalent to BufferedImage with TRANSLUCENT)
        surface = pygame.Surface((width, height), pygame.SRCALPHA)

        bg_tuple = bgColor.to_rgba()
        text_tuple = textColor.to_rgba()

        surface.fill((bg_tuple[0], bg_tuple[1], bg_tuple[2], 0))

        if textLayout is not None:
            right_rect = pygame.Rect(textWidth, 0, textWidth, height)
            surface.fill(bg_tuple, right_rect)
            text_surface = pygame_font.render(text, True, text_tuple)
            y_pos = 0
            surface.blit(text_surface, (textWidth, y_pos))

            TextActor.textInfo.textWidth = textWidth
        else:
            TextActor.textInfo.textWidth = 0

        TextActor.textInfo.textHeight = textHeight
        return surface

    def getTextWidth(self):
        """
        Returns the total width of the text.
        Maybe used to align the text by calling setLocationOffset().
        @return the text width in pixels
        @see Actor#setLocationOffset(Point pt)
        """
        return self.textWidth

    def getTextHeight(self):
        """
        Returns the height of the text.
        Maybe used to align the text by calling setLocationOffset().
        @return the text height in pixels
        @see Actor#setLocationOffset(Point pt)
        """
        return self.textHeight
