# GGBackground.py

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
from java.awt import Color, Font
from pygame import gfxdraw

from .ggtypechecking import gg_isinstance as isinstance
from .ggtypechecking import register_type
from .ggassets import resolve_asset_path
from .location import Location

"""
Class for drawing into the GameGrid background using Java Graphics2D methods.
The size of the drawing area is determined by the number and size of the cells
when constructing the GameGrid: In pixel units, e.g. distance between adjacent pixel,
the width of the background is nbHorzCells * cellSize horizontally and
the height is nbVertCells * cellSize vertically. Thus the background contains
width + 1 pixels horizontally and height + 1 pixels vertically,
and the pixel coordinates are 0 <= i <= width (inclusive), 0 <= k <= height
(inclusive) respectively.

Example: Constructing new GameGrid(600, 400, 1) will give a background with 601x401
pixels. x-pixel coordinates are in the range 0 <= x <= 600, y-pixel coordinates
in the range 0 <=y <= 400. The center is exactly at coordinate (300, 200).

Defaults:
- paint color: white
- line width: 1 pixel
- background color: black
- font: SansSerif, Font.PLAIN, 24 pixel

GGBackground uses an won offscreen buffer that may contain a background image,
the grid lines and any background graphics. The current content of the buffer
may be saved and restored in an extra buffer using save() and restore().

All drawing methods draw into the buffer that is automatically rendered
to the screen in every simulation cycle when the actor's act() methods are called.
If act() is not active, an explicit call to GameGrid.refresh() may be necessary to
render the buffer. Because actor sprite images are drawn in the foreground,
use text as sprite image to display it in the foreground.
"""


@register_type
class GGBackground:
    def __init__(self, gameGrid):
        self.gameGrid = gameGrid

        # Create background buffer
        self.bi = pygame.Surface(
            (gameGrid.getNbHorzPix(), gameGrid.getNbVertPix()), pygame.SRCALPHA)
        self.g2D = self.bi
        self.g2D.fill(gameGrid.getBgColor())
        self.bgImage = None
        self.saveBuffer = None
        self.saveG2D = None
        self.lineWidth = 1
        self.paintColor = Color(255, 255, 255)  # white
        self.font = Font()

        if gameGrid.getBgImagePath() is not None and gameGrid.getBgImagePath() != "":
            self.setBackgroundImage(gameGrid.getBgImagePath())
            self.g2D.blit(
                self.bgImage, (gameGrid.getBgImagePosX(), gameGrid.getBgImagePosY()))

        if gameGrid.getGridColor() is not None:
            self.drawGridLines(gameGrid.getGridColor())

        self.setPaintColor(self.paintColor)

    def getBackgroundImage(self):
        """
        Returns the BufferedImage of the current background.
        The size is nbHorzPix x nbVertPix.
        @return the background image
        """
        return self.bi

    def save(self):
        """
        Saves the current background to an extra buffer.
        """
        if self.saveBuffer is None:
            self.saveBuffer = pygame.Surface(
                (self.gameGrid.getNbHorzPix(), self.gameGrid.getNbVertPix()), pygame.SRCALPHA)
            self.saveG2D = self.saveBuffer

        self.saveBuffer.blit(self.bi, (0, 0))

    def restore(self):
        """
        Restores a previously saved background. Returns immediately if no save operation
        was done yet.
        """
        if self.saveBuffer is None:
            return

        self.g2D.blit(self.saveBuffer, (0, 0))

    def drawImage(self, *args):
        """
        Overloaded method to draw images:
        - drawImage(imagePath, x, y)
        - drawImage(bi, x, y)
        - drawImage(bi)
        """
        if len(args) == 3 and isinstance(args[0], str):
            imagePath, x, y = args
            bi = self.gameGrid.GGBitmap.getImage(imagePath)
            if bi is None:
                return
            self.g2D.blit(bi, (x, y))
        elif len(args) == 3:
            bi, x, y = args
            if bi is None:
                return
            self.g2D.blit(bi, (x, y))
        elif len(args) == 1:
            bi = args[0]
            self.drawImage(bi, 0, 0)

    def clear(self, *args):
        """
        Overloaded method:
        - clear(color): Clears with specified color
        - clear(): Clears with current background color
        """
        if len(args) == 1:
            color = args[0]
            self.gameGrid.setBgColor((color[0], color[1], color[2]))
        else:
            # Reset stroke
            self.setLineWidth(1)
            self.g2D.fill(self.gameGrid.getBgColor())

            if self.bgImage is not None:
                self.g2D.blit(
                    self.bgImage, (self.gameGrid.getBgImagePosX(), self.gameGrid.getBgImagePosY()))

            if self.gameGrid.getGridColor() is not None:
                self.drawGridLines(self.gameGrid.getGridColor())

            self.setPaintColor(self.paintColor)
            self.setLineWidth(self.lineWidth)

    def drawGridLines(self, color):
        """
        Draws the grid lines using the given color. The current paint color is unchanged.
        @param color the color of the grid lines
        """
        cellSize = self.gameGrid.getCellSize()
        oldColor = self.paintColor
        self.setPaintColor(color)

        for i in range(self.gameGrid.getNbHorzCells() + 1):
            self.drawLine(i * cellSize, 0, i * cellSize,
                          self.gameGrid.getPgHeight())

        for k in range(self.gameGrid.getNbVertCells() + 1):
            self.drawLine(0, k * cellSize,
                          self.gameGrid.getPgWidth(), k * cellSize)

        self.setPaintColor(oldColor)

    def setBackgroundImage(self, imagePath):
        """
        Sets the background image from the given path
        """
        sourceImage = pygame.image.load(resolve_asset_path(imagePath))
        if sourceImage is None:
            self.gameGrid.fail("Failed to load background image from path\n" + imagePath
                               + "\nApplication will terminate.")

        # Create a compatible image - in pygame this is simpler
        self.bgImage = sourceImage.copy()

    def getLineWidth(self):
        """
        Returns the current line width in pixels.
        @return the line width
        """
        return self.lineWidth

    def setLineWidth(self, width):
        """
        Sets the current line width in pixels.
        @param width the new line width
        """
        self.lineWidth = width

    def getPaintColor(self):
        """
        Returns the current paint color.
        @return the paint color
        """
        return self.paintColor

    def setPaintColor(self, *args):
        """
        Sets the given new paint color (for drawing and filling).
        @param color the new line color
        """
        if len(args) == 1:
            color = args[0]
            self.paintColor = Color(color[0], color[1], color[2])
        elif len(args) == 3:
            r, g, b = args
            self.paintColor = Color(r, g, b)

    def getBgColor(self):
        """
        Returns the current background color.
        @return the background color
        """
        return self.gameGrid.getBgColor()

    def setBgColor(self, *args):
        """
        Sets the given new background color.
        The background is redrawn by calling clear().
        @param color the new background color
        """
        if len(args) == 1:
            color = args[0]
            self.gameGrid.setBgColor(Color(color[0], color[1], color[2]))
        elif len(args) == 3:
            r, g, b = args
            self.gameGrid.setBgColor(Color(r, g, b))

    def drawLine(self, *args):
        """
        Overloaded method:
        - drawLine(x1, y1, x2, y2)
        - drawLine(pt1, pt2)
        """
        if len(args) == 4:
            x1, y1, x2, y2 = args
            if self.lineWidth == 1:
                pygame.draw.line(self.g2D, self.paintColor, (x1, y1), (x2, y2))
            else:
                pygame.draw.line(self.g2D, self.paintColor,
                                 (x1, y1), (x2, y2), self.lineWidth)
        elif len(args) == 2:
            pt1, pt2 = args
            self.drawLine(pt1[0], pt1[1], pt2[0], pt2[1])

    def _drawCircle(self, xCenter, yCenter, radius, fill):
        """
        Internal helper to draw/fill circles
        """
        if fill:
            pygame.draw.circle(self.g2D, self.paintColor,
                               (xCenter, yCenter), radius)
            # Draw outline with same color - for consistency with Java version
            pygame.draw.circle(self.g2D, self.paintColor,
                               (xCenter, yCenter), radius, self.lineWidth)
        else:
            pygame.draw.circle(self.g2D, self.paintColor,
                               (xCenter, yCenter), radius, self.lineWidth)

    def drawCircle(self, center, radius):
        """
        Draws a circle with given center and given radius.
        @param center the center of the circle
        @param radius the radius of the circle
        """
        self._drawCircle(center[0], center[1], radius, False)

    def fillCircle(self, center, radius):
        """
        Draws a filled circle with given center and given radius.
        @param center the center of the circle
        @param radius the radius of the circle
        """
        self._drawCircle(center[0], center[1], radius, True)

    def _drawRectangle(self, x1, y1, x2, y2, fill):
        """
        Internal helper to draw/fill rectangles
        """
        minX = min(x1, x2)
        maxX = max(x1, x2)
        minY = min(y1, y2)
        maxY = max(y1, y2)

        width = maxX - minX
        height = maxY - minY

        if fill:
            pygame.draw.rect(self.g2D, self.paintColor,
                             (minX, minY, width, height))
            # Draw outline with same color - for consistency with Java version
            pygame.draw.rect(self.g2D, self.paintColor,
                             (minX, minY, width, height), self.lineWidth)
        else:
            pygame.draw.rect(self.g2D, self.paintColor,
                             (minX, minY, width, height), self.lineWidth)

    def drawRectangle(self, pt1, pt2):
        """
        Draws a rectangle with given opposite corners.
        @param pt1 upper left vertex of the rectangle
        @param pt2 lower right vertex of the rectangle
        """
        self._drawRectangle(pt1[0], pt1[1], pt2[0], pt2[1], False)

    def fillRectangle(self, pt1, pt2):
        """
        Draws a filled rectangle with given opposite corners.
        (The filling includes the complete outline of the rectangle.)
        @param pt1 upper left vertex of the rectangle
        @param pt2 lower right vertex of the rectangle
        """
        self._drawRectangle(pt1[0], pt1[1], pt2[0], pt2[1], True)

    def _drawArc(self, xCenter, yCenter, radius, startAngle, extentAngle, fill):
        """
        Internal helper to draw/fill arcs
        """
        # Convert angles from degrees to radians and adjust for Pygame's coordinate system
        startRad = math.radians(-startAngle)
        endRad = math.radians(-(startAngle + extentAngle))

        rect = pygame.Rect(xCenter - radius, yCenter -
                           radius, 2 * radius, 2 * radius)

        if fill:
            # For filled arc, we need to create a polygon with points along the arc
            # and the center point
            points = [(xCenter, yCenter)]
            # More points for larger arcs
            num_points = max(10, int(abs(extentAngle) / 5))

            for i in range(num_points + 1):
                angle = startRad - (i / num_points) * (startRad - endRad)
                x = xCenter + radius * math.cos(angle)
                y = yCenter - radius * math.sin(angle)
                points.append((x, y))

            pygame.draw.polygon(self.g2D, self.paintColor, points)
            # Draw outline - not exactly like Java but similar effect
            pygame.draw.arc(self.g2D, self.paintColor, rect,
                            endRad, startRad, self.lineWidth)
        else:
            pygame.draw.arc(self.g2D, self.paintColor, rect,
                            endRad, startRad, self.lineWidth)

    def drawArc(self, pt, radius, startAngle, extentAngle):
        """
        Draws an arc with given center, radius, start angle and angle extent.
        @param pt the center of the arc
        @param radius the radius of the arc
        @param startAngle the start angle in degrees (zero to east, positive counterclockwise)
        @param extentAngle the angle extent of the arc in degrees
        """
        self._drawArc(pt[0], pt[1], radius, startAngle, extentAngle, False)

    def fillArc(self, pt, radius, startAngle, extentAngle):
        """
        Fills an arc with given center, radius, start angle and angle extent.
        @param pt the center of the arc
        @param radius the radius of the arc
        @param startAngle the start angle in degrees (zero to east, positive counterclockwise)
        @param extentAngle the angle extent of the arc in degrees
        """
        self._drawArc(pt[0], pt[1], radius, startAngle, extentAngle, True)

    def _drawPolygon(self, vertexes, fill):
        """
        Internal helper to draw/fill polygons
        """
        points = [(v[0], v[1]) for v in vertexes]

        if fill:
            pygame.draw.polygon(self.g2D, self.paintColor, points)
            # Draw outline with same color - for consistency with Java version
            pygame.draw.polygon(self.g2D, self.paintColor,
                                points, self.lineWidth)
        else:
            pygame.draw.polygon(self.g2D, self.paintColor,
                                points, self.lineWidth)

    def drawPolygon(self, vertexes):
        """
        Draws a polygon with given vertexes.
        @param vertexes the vertexes of the polygon
        """
        self._drawPolygon(vertexes, False)

    def fillPolygon(self, vertexes):
        """
        Draws a filled polygon with given vertexes.
        @param vertexes the vertexes of the polygon
        """
        self._drawPolygon(vertexes, True)

    def _drawGeneralPath(self, gp, fill):
        """
        Draw a general path (approximation in pygame)
        """
        # In pygame, we need to approximate GeneralPath with polygons/lines
        # This is simplified - a complete implementation would be more complex
        # TODO: Provide a more complete implementation if needed
        if hasattr(gp, 'points'):
            if fill:
                pygame.draw.polygon(self.g2D, self.paintColor, gp.points)
                pygame.draw.polygon(self.g2D, self.paintColor,
                                    gp.points, self.lineWidth)
            else:
                pygame.draw.polygon(self.g2D, self.paintColor,
                                    gp.points, self.lineWidth)

    def drawGeneralPath(self, gp):
        """
        Draws a figure defined by the given GeneralPath.
        @param gp the GeneralPath that defines the shape
        """
        self._drawGeneralPath(gp, False)

    def fillGeneralPath(self, gp):
        """
        Fills a figure defined by the given GeneralPath.
        @param gp the GeneralPath that defines the shape
        """
        self._drawGeneralPath(gp, True)

    def drawPoint(self, pt):
        """
        Draws a single point. If the lineWidth is greater than 1,
        more than one pixel may be involved.
        @param pt the point to draw
        """
        if self.lineWidth > 1:
            pygame.draw.circle(self.g2D, self.paintColor,
                               (pt[0], pt[1]), self.lineWidth // 2)
        else:
            self.g2D.set_at((pt[0], pt[1]), self.paintColor)

    def fillCell(self, location, fillColor, boundary=True):
        """
        Fills a cell with given color.
        The paint color remains unchanged.
        @param location the cell's location (cell indices).
        @param fillColor the filling color of the cell
        @param boundary if true the boundary lines are considered to be part of the cell;
        otherwise the boundary lines are left intact
        """
        cellSize = self.gameGrid.getCellSize()
        ulx = location.x * cellSize
        uly = location.y * cellSize

        oldColor = self.paintColor
        self.setPaintColor(fillColor)

        if boundary:
            pygame.draw.rect(self.g2D, fillColor,
                             (ulx, uly, cellSize + 1, cellSize + 1))
        else:
            pygame.draw.rect(self.g2D, fillColor,
                             (ulx + 1, uly + 1, cellSize - 1, cellSize - 1))

        self.setPaintColor(oldColor)

    def getColor(self, *args):
        """
        Overloaded method:
        - getColor(pt): Returns color at given point
        - getColor(location): Returns color at cell center
        """
        if len(args) == 1:
            if isinstance(args[0], Location):
                # Location object
                location = args[0]
                if not self.gameGrid.isInGrid(location):
                    return (0, 0, 0)  # Black
                pt = self.gameGrid.toPoint(location)
                return self.getColor(pt)
            else:
                # Point
                pt = args[0]
                if not self.gameGrid.isInGrid(self.gameGrid.toLocation(pt)):
                    return (0, 0, 0)  # Black
                pg_color = self.g2D.get_at((pt[0], pt[1]))
                return Color(pg_color.r, pg_color.g, pg_color.b, pg_color.a)

    def setFont(self, font: Font):
        """
        Sets the current font for displaying text with drawText()
        @param font the font to be used
        """
        self.font = font

    def drawText(self, text, pt):
        """
        Displays the given text at the given position using the current font.
        @param text the text to display
        @param pt the start point of the text baseline
        """
        text_surface = self.font.toPygameFont().render(text, True, self.paintColor)
        self.g2D.blit(text_surface, (pt[0], pt[1] - text_surface.get_height()))

    @staticmethod
    def getAvailableFontFamilies():
        """
        Returns the available font families for the current platform.
        @return a string that describes the available font families
        """
        return pygame.font.get_fonts()

    def getContext(self):
        """
        Returns the graphics device context of the background.
        @return the Graphics2D of the background
        """
        return self.g2D

    def setPaintMode(self):
        """
        Sets the paint mode of the graphics context to overwrite
        with current color.
        """
        # In pygame, this is the default mode - no special handling needed
        pass

    def setXORMode(self, c):
        """
        Sets the paint mode to alternate between the current color and the given color.
        This specifies that logical pixel operations are performed in the XOR mode,
        which alternates pixels between the current color and a specified XOR color.
        """
        # TODO: Implement XOR mode if needed
        # Pygame doesn't have a direct equivalent of XOR mode
        pass

    def dispose(self):
        """
        Clean up resources
        """
        # In pygame, we don't need to explicitly dispose surfaces
        self.bi = None
        self.g2D = None
        self.saveBuffer = None
        self.saveG2D = None
