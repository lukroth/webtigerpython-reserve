from .ggbackground import GGBackground
import pygame
# Using Point from ggpoint for both awt.Point and Point2D.Double
from .ggpoint import Point
from .ggtypechecking import register_type, gg_isinstance as isinstance

"""
Class derived from GGBackground with a user-definable double 
coordinate system. All passed coordinates in the drawing methods
are user coordinates. Default coordinate system xmin = 0, xmax = 1,
ymin = 0, ymax = 1.
"""


@register_type
class GGPanel(GGBackground):
    def __init__(self, gameGrid):
        super().__init__(gameGrid)
        self.isRefreshEnabled = True
        self.gameGrid = gameGrid
        self.xCurrent = 0
        self.yCurrent = 0
        self.window(0, 1, 0, 1)

    """
    Transforms horizontal user coordinates to pixel coordinates.
    @param x the user x-coordinate
    @return the pixel x-coordinate
    """

    def toPixelX(self, x):
        xpix = int(self.mHorz * x + self.nHorz)
        return xpix

    """
    Transforms vertical user coordinates to pixel coordinates.
    @param y the user y-coordinate
    @return the pixel y-coordinate
    """

    def toPixelY(self, y):
        ypix = int(self.mVert * y + self.nVert)
        return ypix

    def toPixelDx(self, dx):
        return int(self.mHorz * dx)

    def toPixelDy(self, dy):
        return int(self.mVert * dy)

    """
    Transforms horizontal user coordinates to pixel coordinates.
    @param pt the user x-y-coordinates
    @return the pixel x-y-coordinate
    """

    def toPixelPoint(self, pt):
        return Point(self.toPixelX(pt.x), self.toPixelY(pt.y))

    """
    Transforms horizontal pixel coordinates to user coordinates.
    @param xPix the pixel x-coordinate
    @return the user x-coordinate
    """

    def toUserX(self, xPix):
        return (xPix - self.nHorz) / self.mHorz

    """
    Transforms vertical pixel coordinates to user coordinates.
    @param yPix the pixel x-coordinate
    @return the user y-coordinate
    """

    def toUserY(self, yPix):
        return (yPix - self.nVert) / self.mVert

    """
    Transforms pixel coordinates to user coordinates.
    @param ptPix the pixel x-y-coordinates
    @return the user x-y-coordinates
    """

    def toUserPoint(self, ptPix):
        return Point(self.toUserX(ptPix.x), self.toUserY(ptPix.y))

    """
    Sets the user coordinate system (x from left to right, y from bottom to top).
    @param xmin x-axis value at left
    @param xmax x-axis value at right
    @param ymin y-axis value at bottom
    @param ymax y-axis value at top
    """

    def window(self, xmin, xmax, ymin, ymax):
        self.xmin = xmin
        self.xmax = xmax
        self.ymin = ymin
        self.ymax = ymax
        self.mHorz = (self.gameGrid.getNbHorzPix() - 1) / (xmax - xmin)
        self.nHorz = -self.mHorz * xmin
        self.mVert = (self.gameGrid.getNbVertPix() - 1) / (ymin - ymax)
        self.nVert = -self.mVert * ymax

    """
    Draws a line from (x1, y1) to (x2, y2)
    @param x1 the x-coordinate of the first vertex.
    @param y1 the y-coordinate of the first vertex.
    @param x2 the x-coordinate of the second vertex.
    @param y2 the y-coordinate of the second vertex.
    """

    def line(self, x1, y1, x2=None, y2=None):
        # Handle overloading based on parameter types
        if isinstance(x1, Point) and isinstance(y1, Point) and x2 is None and y2 is None:
            pt1, pt2 = x1, y1
            self.drawLine(self.toPixelX(pt1.x), self.toPixelY(pt1.y),
                          self.toPixelX(pt2.x), self.toPixelY(pt2.y))
        else:
            self.drawLine(self.toPixelX(x1), self.toPixelY(y1),
                          self.toPixelX(x2), self.toPixelY(y2))
        self.refreshInternal()

    """
    Draws the given image into the background buffer.
    @param x x-coordinate of upper left vertex
    @param y y-coordinate of upper left vertex
    """

    def image(self, bi, x=0, y=0):
        if x == 0 and y == 0 and not isinstance(bi, (int, float)):
            # This is the single parameter version
            self.drawImage(bi, self.toPixelX(0), self.toPixelY(0))
        else:
            self.drawImage(bi, self.toPixelX(x), self.toPixelY(y))
        self.refreshInternal()

    """
    Sets the current graph position to the given coordinates 
    (without drawing anything).
    @param x the x-coordinate of the graph position
    @param y the y-coordinate of the graph position
    """

    def move(self, x, y=None):
        if isinstance(x, Point) and y is None:
            pt = x
            self.xCurrent = pt.x
            self.yCurrent = pt.y
        else:
            self.xCurrent = x
            self.yCurrent = y

    """
    Draws a line from current graph position to the given coordinates 
    and sets the graph position to these coordinates.
    @param x the x-coordinate of the end point
    @param y the y-coordinate of the end point
    """

    def draw(self, x, y=None):
        if isinstance(x, Point) and y is None:
            pt = x
            self.line(self.xCurrent, self.yCurrent, pt.x, pt.y)
            self.move(pt.x, pt.y)
        else:
            self.line(self.xCurrent, self.yCurrent, x, y)
            self.move(x, y)
        self.refreshInternal()

    """
    Draws a circle with given center coordinates and given radius in user x-coordinates.
    The graph position is unchanged.
    @param centerX the x-coordinate of the center
    @param centerY the y-coordinate of the center
    @param radius the radius in x-coordinate units
    @param fill if true, the shape is filled
    """

    def circle(self, centerX, centerY=None, radius=None, fill=None):
        # Handle different overloads
        if isinstance(centerX, Point) and isinstance(centerY, (int, float)) and isinstance(radius, bool):
            # circle(Point center, double radius, boolean fill)
            center, radius, fill = centerX, centerY, radius
            self.circle(center.x, center.y, radius, fill)
        elif isinstance(centerX, (int, float)) and isinstance(centerY, bool) and radius is None:
            # circle(double radius, boolean fill)
            radius, fill = centerX, centerY
            self.circle(self.xCurrent, self.yCurrent, radius, fill)
        else:
            # circle(double centerX, double centerY, double radius, boolean fill)
            if fill:
                self.fillCircle(Point(self.toPixelX(centerX), self.toPixelY(centerY)),
                                self.toPixelDx(radius))
            else:
                self.drawCircle(Point(self.toPixelX(centerX), self.toPixelY(centerY)),
                                self.toPixelDx(radius))
        self.refreshInternal()

    """
    Draws/fills a rectangle with given opposite vertexes.
    and given width and height.
    The graph position is unchanged.
    @param x1 x-coordinate of the first vertex
    @param y1 y-coordinate of the first vertex
    @param x2 x-coordinate of the opposite vertex
    @param y2 y-coordinate of the opposite vertex
    @param fill if true, the shape is filled
    """

    def rectangle(self, x1, y1=None, x2=None, y2=None, fill=None):
        # Handle different overloads
        if isinstance(x1, Point) and isinstance(y1, Point) and isinstance(x2, bool):
            # rectangle(Point pt1, Point pt2, boolean fill)
            pt1, pt2, fill = x1, y1, x2
            self.rectangle(pt1.x, pt1.y, pt2.x, pt2.y, fill)
        elif isinstance(x1, (int, float)) and isinstance(y1, (int, float)) and isinstance(x2, bool):
            # rectangle(double width, double height, boolean fill)
            width, height, fill = x1, y1, x2
            self.rectangle(self.xCurrent - width / 2, self.yCurrent - height / 2,
                           self.xCurrent + width / 2, self.yCurrent + height / 2, fill)
        else:
            # rectangle(double x1, double y1, double x2, double y2, boolean fill)
            if fill:
                self.fillRectangle(
                    Point(self.toPixelX(x1), self.toPixelY(y1)),
                    Point(self.toPixelX(x2), self.toPixelY(y2)))
            else:
                self.drawRectangle(
                    Point(self.toPixelX(x1), self.toPixelY(y1)),
                    Point(self.toPixelX(x2), self.toPixelY(y2)))
        self.refreshInternal()

    """
    Draws an arc with given center coordinates, radius in user x-coordinates,
    start angle and angle extent.
    The graph position is unchanged.
    @param centerX the x-coordinate of the center
    @param centerY the y-coordinate of the center
    @param radius the radius in x-coordinate units
    @param startAngle the start angle in degrees
    (zero at east, positive counter-clockwise)
    @param extentAngle the angle extent in degrees
    @param fill if true, the shape is filled
    """

    def arc(self, centerX, centerY=None, radius=None, startAngle=None, extentAngle=None, fill=None):
        # Handle different overloads
        if isinstance(centerX, Point) and isinstance(centerY, (int, float)):
            # arc(Point center, double radius, double startAngle, double extentAngle, boolean fill)
            center, radius = centerX, centerY
            startAngle, extentAngle, fill = radius, startAngle, extentAngle
            self.arc(center.x, center.y, radius, startAngle, extentAngle, fill)
        elif isinstance(centerX, (int, float)) and isinstance(centerY, (int, float)) and isinstance(radius, (int, float)) and extentAngle is None:
            # arc(double radius, double startAngle, double extentAngle, boolean fill)
            radius, startAngle, extentAngle, fill = centerX, centerY, radius, startAngle
            self.arc(self.xCurrent, self.yCurrent, radius,
                     startAngle, extentAngle, fill)
        else:
            # arc(double centerX, double centerY, double radius, double startAngle, double extentAngle, boolean fill)
            if fill:
                self.fillArc(Point(self.toPixelX(centerX), self.toPixelY(centerY)),
                             self.toPixelDx(radius), startAngle, extentAngle)
            else:
                self.drawArc(Point(self.toPixelX(centerX), self.toPixelY(centerY)),
                             self.toPixelDx(radius), startAngle, extentAngle)
        self.refreshInternal()

    """
    Draws a polygon with given vertexes.
    (Both arrays must be of equal size.)
    The graph position is unchanged.
    @param x an array of the x-coordinates of the vertexes
    @param y an array of the y-coordinates of the vertexes
    @param fill if true, the shape is filled
    """

    def polygon(self, x, y=None, fill=None):
        # Handle different overloads
        if isinstance(x, list) and all(isinstance(v, Point) for v in x):
            # polygon(Point[] vertexes, boolean fill)
            vertexes, fill = x, y
            corners = [Point(self.toPixelX(vertex.x), self.toPixelY(
                vertex.y)) for vertex in vertexes]
            if fill:
                self.fillPolygon(corners)
            else:
                self.drawPolygon(corners)
        else:
            # polygon(double[] x, double[] y, boolean fill)
            vertexes = [Point(self.toPixelX(x[i]), self.toPixelY(y[i]))
                        for i in range(len(x))]
            if fill:
                self.fillPolygon(vertexes)
            else:
                self.drawPolygon(vertexes)
        self.refreshInternal()

    """
    Draws a triangle with given vertexes.
    The graph position is unchanged.
    @param x1 the x-coordinate of the first vertex
    @param y1 the y-coordinate of the first vertex
    @param x2 the x-coordinate of the second vertex
    @param y2 the y-coordinate of the second vertex
    @param x3 the x-coordinate of the third vertex
    @param y3 the y-coordinate of the third vertex
    @param fill if true, the shape is filled
    """

    def triangle(self, x1, y1=None, x2=None, y2=None, x3=None, y3=None, fill=None):
        # Handle different overloads
        if isinstance(x1, Point) and isinstance(y1, Point) and isinstance(x2, Point):
            # triangle(Point pt1, Point pt2, Point pt3, boolean fill)
            pt1, pt2, pt3, fill = x1, y1, x2, y2
            self.triangle(pt1.x, pt1.y, pt2.x, pt2.y, pt3.x, pt3.y, fill)
        else:
            # triangle(double x1, double y1, double x2, double y2, double x3, double y3, boolean fill)
            corner = [None] * 4
            corner[0] = self.toPixelPoint(Point(x1, y1))
            corner[1] = self.toPixelPoint(Point(x2, y2))
            corner[2] = self.toPixelPoint(Point(x3, y3))
            corner[3] = self.toPixelPoint(Point(x1, y1))
            if fill:
                self.fillPolygon(corner)
            else:
                self.drawPolygon(corner)
        self.refreshInternal()

    """
    Draws a figure defined by the given GeneralPath.
    The graph position is unchanged.
    @param gp the GeneralPath that defines the shape
    @param fill if true, the shape is filled
    """

    def generalPath(self, gp, fill):
        if fill:
            self.fillGeneralPath(gp)
        else:
            self.drawGeneralPath(gp)

    """
    Draws a single point at given coordinates.
    @param x the x-coordinate of the point
    @param y the y-coordinate of the point
    """

    def point(self, x=None, y=None):
        # Handle different overloads
        if x is None and y is None:
            # point()
            self.point(self.xCurrent, self.yCurrent)
        elif isinstance(x, Point) and y is None:
            # point(Point pt)
            pt = x
            self.point(pt.x, pt.y)
        else:
            # point(double x, double y)
            self.drawPoint(Point(self.toPixelX(x), self.toPixelY(y)))
            self.refreshInternal()
            self.xCurrent = x
            self.yCurrent = y

    """
    Displays the given text at the given user coordinates using the 
    current font.
    @param text the text to display
    @param x the x-coordinate of the start point of the text baseline
    @param y the y-coordinate of the start point of the text baseline
    """

    def drawText(self, text, x, y=None):
        if isinstance(x, Point) and y is None:
            # drawText(String text, Point pt)
            pt = x
            self.drawText(text, self.toPixelPoint(pt))
        else:
            # drawText(String text, double x, double y)
            self.drawText(text, Point(self.toPixelX(x), self.toPixelY(y)))

    """
    Clears the frame buffer by painting it with the current background color.
    Draws an available background image and the grid lines into the frame buffer.
    Sets the current graph position to (0, 0). Renders the frame buffer to
    the screen unless setRefreshEnabled(false) was called.
    """

    def clean(self):
        super().clear()
        self.refreshInternal()
        self.xCurrent = self.yCurrent = 0

    """
    Same as clear(), but remains the current graph position unchanged.
    """

    def erase(self):
        super().clear()
        self.refreshInternal()

    """
    Returns the left value of the x-coordinate axis.
    @return xmin
    """

    def getXmin(self):
        return self.xmin

    """
    Returns the right value of the x-coordinate axis.
    @return xmax
    """

    def getXmax(self):
        return self.xmax

    """
    Returns the bottom value of the y-coordinate axis.
    @return xmin
    """

    def getYmin(self):
        return self.ymin

    """
    Returns the top value of the y-coordinate axis.
    @return xmin
    """

    def getYmax(self):
        return self.ymax

    """
    Sets the current paint color.
    @param color the new paint color
    """

    def color(self, color):
        self.setPaintColor(color)

    """
    Enables/disables automatic refresh in all graphics methods of GGPanel.
    @param enabled if true, refresh is enabled (default); otherwise 
    no refresh is done
    """

    def setRefreshEnabled(self, enabled):
        self.isRefreshEnabled = enabled

    def refreshInternal(self):
        if self.isRefreshEnabled:
            self.gameGrid.refresh()
